import "server-only";
import { randomBytes } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { commissionAmount } from "@/lib/affiliates";
import { adminDb } from "@/lib/firebase/admin";
import { toPaystackAmount } from "@/lib/payments/money";
import { verifyTransaction, type PaystackTransaction } from "@/lib/paystack/client";
import { releaseOrder } from "@/services/checkout/release-order";
import { auditInTx } from "@/services/admin/audit";
import { fulfilmentWrites } from "@/services/checkout/fulfilment-create";
import { notifyOrderPaid, safeNotify } from "@/services/notifications";

export type FinalizeState = "paid" | "already_paid" | "failed" | "pending" | "mismatch" | "unknown_reference";
export interface FinalizeResult { state: FinalizeState; orderId?: string; orderNumber?: string; late?: boolean }

const PAID_STATES = ["paid", "refunded", "partially_refunded"];

/** Looks the order up by reference, asks Paystack for the real transaction status, then applies it. */
export async function finalizeByReference(reference: string): Promise<FinalizeResult> {
  const found = await adminDb().collection("orders").where("paymentReference", "==", reference).limit(1).get();
  const doc = found.docs[0];
  if (!doc) return { state: "unknown_reference" };
  const txn = await verifyTransaction(reference);
  return applyTransaction(doc.id, txn);
}

export async function applyTransaction(orderId: string, t: PaystackTransaction): Promise<FinalizeResult> {
  if (t.status === "success") {
    const r = await markPaid(orderId, t);
    if (r.state === "paid" && !r.late) await safeNotify(() => notifyOrderPaid(orderId)); // email never blocks or breaks payment
    return r;
  }
  const order = (await adminDb().collection("orders").doc(orderId).get()).data();
  const orderNumber = order?.orderNumber as string | undefined;
  if (order && PAID_STATES.includes(order.paymentStatus)) return { state: "already_paid", orderId, orderNumber };
  if (t.status === "failed" || t.status === "reversed") {
    await releaseOrder(orderId, "failed");
    return { state: "failed", orderId, orderNumber };
  }
  return { state: "pending", orderId, orderNumber }; // abandoned/ongoing: the reservation simply expires
}

/**
 * The only place an order becomes paid. Runs in one transaction and is idempotent, so a webhook,
 * the browser redirect and a manual re-check can all call it safely.
 */
async function markPaid(orderId: string, t: PaystackTransaction): Promise<FinalizeResult> {
  const db = adminDb();
  return db.runTransaction(async (tx) => {
    const orderRef = db.collection("orders").doc(orderId);
    const snap = await tx.get(orderRef);
    const o = snap.data();
    if (!o) return { state: "unknown_reference" as const };
    const base = { orderId, orderNumber: o.orderNumber as string };
    if (PAID_STATES.includes(o.paymentStatus)) return { state: "already_paid" as const, ...base };

    const expectedMinor = toPaystackAmount(o.total, o.currency);
    const paymentRef = db.collection("payments").doc(t.reference);
    if (t.amount !== expectedMinor || t.currency !== o.currency || t.reference !== o.paymentReference) {
      tx.set(paymentRef, { orderId, reference: t.reference, status: "mismatch", amountMinor: t.amount, expectedMinor, currency: t.currency, expectedCurrency: o.currency, createdAt: FieldValue.serverTimestamp() }, { merge: true });
      auditInTx(tx, { actorUid: "system:paystack", action: "payment.mismatch", entity: "order", entityId: orderId, summary: `got ${t.amount} ${t.currency}, expected ${expectedMinor} ${o.currency}` });
      return { state: "mismatch" as const, ...base };
    }

    // Paid after the reservation was released (expired/cancelled): keep the money trail, flag for refund.
    const late = o.status === "cancelled" || !o.stockReserved;
    const newStatus = late ? "refund_requested" : "paid";
    // Reads must happen before any write in a transaction: product costs for the supplier orders.
    const costIds = late ? [] : Array.from(new Set((o.items as Array<{ productId: string }>).map((i) => i.productId)));
    const costSnaps = await Promise.all(costIds.map((id) => tx.get(db.collection("products").doc(id))));
    const costs = new Map(costSnaps.map((c) => [c.id, Number(c.data()?.buyingPrice ?? 0)]));
    tx.update(orderRef, {
      paymentStatus: "paid", status: newStatus, stockConsumed: !late, paidAt: Timestamp.now(), paymentChannel: t.channel ?? null,
      needsAttention: late ? "Paid after the order was cancelled or expired. Refund the customer or recreate the order." : FieldValue.delete(),
      statusHistory: FieldValue.arrayUnion({ status: newStatus, at: Timestamp.now(), note: late ? "payment received after cancellation" : "payment confirmed" }),
    });
    tx.set(paymentRef, { orderId, orderNumber: o.orderNumber, reference: t.reference, status: "success", amount: t.amount / 100, amountMinor: t.amount, currency: t.currency, channel: t.channel ?? null, paystackId: t.id, gatewayResponse: t.gateway_response ?? null, paidAt: t.paid_at ?? null, createdAt: FieldValue.serverTimestamp() }, { merge: true });
    if (!late) {
      const perProduct = new Map<string, number>();
      for (const i of o.items as Array<{ productId: string; qty: number }>) perProduct.set(i.productId, (perProduct.get(i.productId) ?? 0) + i.qty);
      for (const [pid, qty] of perProduct) tx.update(db.collection("products").doc(pid), { salesCount: FieldValue.increment(qty), orderCount: FieldValue.increment(1) });

      // Referral: the referred customer's discount was applied at checkout; now the referrer earns a one-time coupon.
      if (o.referral?.referrerUid) {
        const code = `RW-${randomBytes(5).toString("hex").toUpperCase()}`;
        tx.set(db.collection("coupons").doc(code), { type: "percent", value: o.referral.referrerPercent, maxUses: 1, usedCount: 0, active: true, ownerUid: o.referral.referrerUid, source: "referral", description: `Referral reward for ${o.orderNumber}`, expiresAt: Timestamp.fromMillis(Date.now() + Number(o.referral.rewardValidDays ?? 90) * 86_400_000), createdAt: FieldValue.serverTimestamp() });
        tx.set(db.collection("referral_rewards").doc(orderId), { referrerUid: o.referral.referrerUid, refereeUid: o.customerId, orderId, orderNumber: o.orderNumber, couponCode: code, createdAt: FieldValue.serverTimestamp() });
        tx.set(db.collection("referral_redemptions").doc(o.customerId), { status: "redeemed", orderId }, { merge: true });
      }
      // Affiliate: commission on merchandise value after discounts (shipping excluded), pending until an admin approves it.
      if (o.affiliate?.id) {
        const base = Math.round((o.subtotal - o.discount) * 100) / 100;
        const amount = commissionAmount(base, Number(o.affiliate.percent));
        tx.set(db.collection("affiliate_commissions").doc(orderId), { affiliateId: o.affiliate.id, affiliateCode: o.affiliate.code, orderId, orderNumber: o.orderNumber, base, percent: Number(o.affiliate.percent), amount, originalAmount: amount, currency: o.currency, status: "pending", createdAt: FieldValue.serverTimestamp() });
      }
      // Hand the paid order to fulfilment: one supplier order per supplier (items without one are "unassigned").
      const f = fulfilmentWrites(db, orderId, o, costs);
      tx.set(f.summary.ref, f.summary.data);
      for (const so of f.supplierOrders) tx.set(so.ref, so.data);
    }
    tx.delete(db.collection("carts").doc(o.customerId));
    auditInTx(tx, { actorUid: "system:paystack", action: late ? "payment.paid_after_cancel" : "payment.paid", entity: "order", entityId: orderId, summary: `${t.reference} ${t.amount} ${t.currency}` });
    return { state: "paid" as const, late, ...base };
  });
}
