import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { toPaystackAmount } from "@/lib/payments/money";
import { createRefund } from "@/lib/paystack/client";
import { commissionAfterRefund } from "@/lib/affiliates";
import { adjustStock, stockPatch, type StockWork } from "@/lib/orders/stock";
import { ApiError } from "@/lib/utils/errors";
import { audit, auditInTx } from "@/services/admin/audit";
import { notifyRefund, safeNotify } from "@/services/notifications";

const cents = (n: number) => Math.round(n * 100);

export async function refundOrder(orderId: string, input: { amount?: number; reason: string; restock: boolean }, uid: string) {
  const db = adminDb();
  const orderRef = db.collection("orders").doc(orderId);
  const o = (await orderRef.get()).data();
  if (!o) throw new ApiError(404, "Order not found");
  if (!["paid", "partially_refunded"].includes(o.paymentStatus)) throw new ApiError(400, "Only paid orders can be refunded.");
  const pending = await db.collection("refunds").where("orderId", "==", orderId).where("status", "==", "pending").limit(1).get();
  if (!pending.empty) throw new ApiError(409, "A refund for this order is already being processed.");

  const remaining = (cents(o.total) - cents(o.refundedTotal ?? 0)) / 100;
  const amount = input.amount ?? remaining;
  if (amount <= 0 || cents(amount) > cents(remaining)) throw new ApiError(400, `Refund must be between 0 and ${remaining}.`);

  const refundRef = db.collection("refunds").doc();
  await refundRef.set({ orderId, orderNumber: o.orderNumber, paymentReference: o.paymentReference, amount, currency: o.currency, reason: input.reason, restock: input.restock, status: "pending", createdBy: uid, createdAt: FieldValue.serverTimestamp() });
  await orderRef.update({ status: "refund_requested", statusBeforeRefund: o.status, statusHistory: FieldValue.arrayUnion({ status: "refund_requested", at: Timestamp.now(), note: input.reason }) });

  try {
    const res = await createRefund({ transaction: o.paymentReference, amountMinor: toPaystackAmount(amount, o.currency), note: input.reason });
    await refundRef.update({ paystackRefundId: res.id ?? null, providerStatus: res.status ?? null });
    await audit({ actorUid: uid, action: "refund.request", entity: "order", entityId: orderId, summary: `${amount} ${o.currency}` });
    if (res.status === "processed") await completeRefund(refundRef.id);
  } catch (err) {
    await failRefund(refundRef.id, err instanceof Error ? err.message : "provider error");
    throw err;
  }
  return { refundId: refundRef.id };
}

/** Idempotent: only a pending refund can complete. Restocks only for a full refund when requested. */
export async function completeRefund(refundId: string): Promise<boolean> {
  const db = adminDb();
  const done = await db.runTransaction(async (tx) => {
    const refundRef = db.collection("refunds").doc(refundId);
    const rs = await tx.get(refundRef);
    const r = rs.data();
    if (!r || r.status !== "pending") return false;
    const orderRef = db.collection("orders").doc(r.orderId);
    const o = (await tx.get(orderRef)).data();
    if (!o) return false;

    const refunded = (cents(o.refundedTotal ?? 0) + cents(r.amount)) / 100;
    const full = cents(refunded) >= cents(o.total);
    const items = o.items as Array<{ productId: string; variationId?: string; qty: number }>;
    const restock = full && r.restock && o.stockConsumed === true; // late-paid orders never consumed stock
    const ids = Array.from(new Set(items.map((i) => i.productId)));
    const prods = restock ? await Promise.all(ids.map((id) => tx.get(db.collection("products").doc(id)))) : [];
    const commRef = db.collection("affiliate_commissions").doc(r.orderId);
    const comm = o.affiliate?.id ? (await tx.get(commRef)).data() : undefined;

    if (restock) {
      const work = new Map<string, StockWork>();
      for (const p of prods) if (p.exists) work.set(p.id, { stock: Number(p.data()!.stock ?? 0), variations: (p.data()!.variations ?? []).map((v: StockWork["variations"][number]) => ({ ...v })) });
      for (const i of items) { const w = work.get(i.productId); if (w) adjustStock(w, i.variationId, i.qty); }
      for (const [pid, w] of work) tx.update(db.collection("products").doc(pid), { ...stockPatch(w), updatedAt: FieldValue.serverTimestamp() });
    }
    const status = full ? "refunded" : (o.statusBeforeRefund ?? "paid");
    tx.update(orderRef, { ...(restock ? { stockConsumed: false } : {}), refundedTotal: refunded, paymentStatus: full ? "refunded" : "partially_refunded", status, statusHistory: FieldValue.arrayUnion({ status, at: Timestamp.now(), note: `refund ${r.amount} ${r.currency} processed` }) });
    tx.update(refundRef, { status: "processed", processedAt: FieldValue.serverTimestamp() });
    if (comm && comm.status !== "reversed") {
      const next = full ? 0 : commissionAfterRefund(Number(comm.originalAmount ?? comm.amount), o.total, refunded);
      const wasPaid = comm.status === "paid";
      tx.update(commRef, { amount: next, status: full && !wasPaid ? "reversed" : comm.status, ...(wasPaid ? { clawbackDue: Math.round((Number(comm.paidAmount ?? comm.amount) - next) * 100) / 100 } : {}), updatedAt: FieldValue.serverTimestamp() });
    }
    auditInTx(tx, { actorUid: "system:paystack", action: "refund.processed", entity: "order", entityId: r.orderId, summary: `${r.amount} ${r.currency}` });
    return true;
  });
  if (done) await safeNotify(() => notifyRefund(refundId));
  return done;
}

export async function failRefund(refundId: string, error: string): Promise<boolean> {
  const db = adminDb();
  return db.runTransaction(async (tx) => {
    const refundRef = db.collection("refunds").doc(refundId);
    const r = (await tx.get(refundRef)).data();
    if (!r || r.status !== "pending") return false;
    const orderRef = db.collection("orders").doc(r.orderId);
    const o = (await tx.get(orderRef)).data();
    tx.update(refundRef, { status: "failed", error: error.slice(0, 300) });
    if (o?.status === "refund_requested") {
      const back = o.statusBeforeRefund ?? "paid";
      tx.update(orderRef, { status: back, statusHistory: FieldValue.arrayUnion({ status: back, at: Timestamp.now(), note: "refund failed" }) });
    }
    return true;
  });
}

/** Maps a Paystack refund webhook onto our pending refund record. */
export async function handleRefundWebhook(kind: "processed" | "failed", data: Record<string, unknown>) {
  const ref = String(data.transaction_reference ?? (data.transaction as { reference?: string } | undefined)?.reference ?? "");
  if (!ref) return;
  const snap = await adminDb().collection("refunds").where("paymentReference", "==", ref).where("status", "==", "pending").limit(1).get();
  const doc = snap.docs[0];
  if (!doc) return;
  if (kind === "processed") await completeRefund(doc.id);
  else await failRefund(doc.id, "Paystack reported the refund failed");
}
