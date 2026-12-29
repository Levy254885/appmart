import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { siteConfig } from "@/config/site";
import { sendEmail } from "@/lib/email/send";
import { orderDeliveredEmail, orderDispatchedEmail, orderPaidEmail, passwordResetEmail, refundEmail, welcomeEmail, type Email, type EmailBrand } from "@/lib/email/templates";
import { getPublicSettings } from "@/services/settings";
import { toOrderView } from "@/services/orders";
import { normalizeE164 } from "@/lib/phone";
import { getWhatsAppProvider } from "@/services/notifications/whatsapp";

async function brand(): Promise<EmailBrand> {
  const s = await getPublicSettings();
  return { name: s.business.name || siteConfig.name, url: siteConfig.url, supportEmail: s.business.supportEmail };
}

/**
 * Sends one email at most once per `key` (a retried webhook must not email twice). A failed send can be retried.
 * Every notification attempt is logged in `notifications` (no message bodies are stored).
 */
async function sendOnce(key: string, type: string, userId: string, build: () => Promise<Email & { to: string }>) {
  const ref = adminDb().collection("notifications").doc(key);
  const claimed = await adminDb().runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (s.exists && s.data()?.status !== "failed") return false;
    tx.set(ref, { userId, type, channel: "email", status: "sending", createdAt: FieldValue.serverTimestamp() });
    return true;
  });
  if (!claimed) return;
  try {
    const m = await build();
    const r = await sendEmail({ ...m, idempotencyKey: key });
    await ref.update({ status: r === "sent" ? "sent" : "skipped" });
  } catch (err) {
    await ref.update({ status: "failed", error: err instanceof Error ? err.message.slice(0, 200) : "error" }).catch(() => undefined);
    console.error("[notify]", type, err instanceof Error ? err.message : err);
  }
}

async function waOnce(key: string, type: string, userId: string, send: () => Promise<void>) {
  const ref = adminDb().collection("notifications").doc(key);
  const claimed = await adminDb().runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (s.exists && s.data()?.status !== "failed") return false;
    tx.set(ref, { userId, type, channel: "whatsapp", status: "sending", createdAt: FieldValue.serverTimestamp() });
    return true;
  });
  if (!claimed) return;
  try { await send(); await ref.update({ status: "sent" }); }
  catch (err) { await ref.update({ status: "failed", error: err instanceof Error ? err.message.slice(0, 200) : "error" }).catch(() => undefined); console.error("[notify:wa]", type, err instanceof Error ? err.message : err); }
}

/** Sent only if a provider and an approved template are configured AND the customer opted in with an international number. */
async function whatsappOrder(orderId: string, kind: "paid" | "dispatched" | "delivered") {
  const provider = getWhatsAppProvider();
  const template = process.env[`WHATSAPP_TEMPLATE_ORDER_${kind.toUpperCase()}`];
  if (!provider || !template) return;
  const o = await loadOrder(orderId);
  if (!o) return;
  const user = (await adminDb().collection("users").doc(o.customerId).get()).data();
  const phone = normalizeE164(o.customer.phone ?? user?.phone);
  if (user?.whatsappOptIn !== true || !phone) return;
  await waOnce(`wa-${kind}_${orderId}`, `wa_order_${kind}`, o.customerId, () => provider.sendTemplate(phone, template, [o.customer.name.split(" ")[0] ?? "there", o.orderNumber]));
}

/** Notifications must never break checkout or fulfilment. */
export async function safeNotify(fn: () => Promise<void>) {
  try { await fn(); } catch (err) { console.error("[notify] failed:", err instanceof Error ? err.message : err); }
}

async function loadOrder(orderId: string) {
  const d = await adminDb().collection("orders").doc(orderId).get();
  return d.exists ? toOrderView(d.id, d.data()!) : null;
}

export const notifyWelcome = (uid: string, name: string, email: string) =>
  sendOnce(`welcome_${uid}`, "welcome", uid, async () => ({ to: email, ...welcomeEmail(await brand(), name) }));

const emailOrderPaid = (orderId: string) =>
  sendOnce(`order-paid_${orderId}`, "order_paid", orderId, async () => {
    const o = await loadOrder(orderId);
    if (!o) throw new Error("order missing");
    return { to: o.customer.email, ...orderPaidEmail(await brand(), o) };
  });

/** "dispatched" covers shipped as well, so customers get one on-the-way email. */
const emailOrderProgress = (orderId: string, kind: "dispatched" | "delivered") =>
  sendOnce(`order-${kind}_${orderId}`, `order_${kind}`, orderId, async () => {
    const o = await loadOrder(orderId);
    if (!o) throw new Error("order missing");
    const b = await brand();
    return { to: o.customer.email, ...(kind === "dispatched" ? orderDispatchedEmail(b, o) : orderDeliveredEmail(b, o)) };
  });

export async function notifyOrderPaid(orderId: string) {
  await emailOrderPaid(orderId);
  await whatsappOrder(orderId, "paid").catch((e) => console.error("[notify:wa]", e));
}
export async function notifyOrderProgress(orderId: string, kind: "dispatched" | "delivered") {
  await emailOrderProgress(orderId, kind);
  await whatsappOrder(orderId, kind).catch((e) => console.error("[notify:wa]", e));
}

export const notifyRefund = (refundId: string) =>
  sendOnce(`refund_${refundId}`, "refund_processed", refundId, async () => {
    const r = (await adminDb().collection("refunds").doc(refundId).get()).data();
    const o = r ? await loadOrder(r.orderId) : null;
    if (!r || !o) throw new Error("refund or order missing");
    return { to: o.customer.email, ...refundEmail(await brand(), o, r.amount, o.paymentStatus === "refunded") };
  });

export async function buildPasswordResetEmail(link: string) {
  return passwordResetEmail(await brand(), link);
}
