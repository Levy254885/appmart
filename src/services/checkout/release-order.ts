import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { adjustStock, stockPatch, type StockWork } from "@/lib/orders/stock";

export type ReleaseReason = "expired" | "failed" | "payment_init_failed" | "cancelled_by_admin";

/**
 * Returns reserved stock, coupon use and flash-sale units for an UNPAID order and cancels it.
 * Idempotent: does nothing (returns false) if the order is not pending or was already released.
 */
export async function releaseOrder(orderId: string, reason: ReleaseReason, actorUid = "system"): Promise<boolean> {
  const db = adminDb();
  return db.runTransaction(async (tx) => {
    const orderRef = db.collection("orders").doc(orderId);
    const snap = await tx.get(orderRef);
    const o = snap.data();
    if (!o || !o.stockReserved || o.paymentStatus !== "pending") return false;

    const items = o.items as Array<{ productId: string; variationId?: string; qty: number; flashSaleId?: string }>;
    const productIds = Array.from(new Set(items.map((i) => i.productId)));
    const flashIds = Array.from(new Set(items.map((i) => i.flashSaleId).filter((x): x is string => Boolean(x))));
    const redRef = db.collection("referral_redemptions").doc(o.customerId);
    const [prods, flashes, redSnap] = await Promise.all([
      Promise.all(productIds.map((id) => tx.get(db.collection("products").doc(id)))),
      Promise.all(flashIds.map((id) => tx.get(db.collection("flash_sales").doc(id)))),
      o.referral?.code ? tx.get(redRef) : Promise.resolve(null),
    ]);

    const work = new Map<string, StockWork>();
    for (const p of prods) if (p.exists) work.set(p.id, { stock: Number(p.data()!.stock ?? 0), variations: (p.data()!.variations ?? []).map((v: StockWork["variations"][number]) => ({ ...v })) });
    for (const i of items) {
      const w = work.get(i.productId);
      if (w) adjustStock(w, i.variationId, i.qty);
    }
    for (const [pid, w] of work) tx.update(db.collection("products").doc(pid), { ...stockPatch(w), updatedAt: FieldValue.serverTimestamp() });
    for (const i of items) {
      tx.set(db.collection("inventory_logs").doc(), { productId: i.productId, ...(i.variationId ? { variationId: i.variationId } : {}), delta: i.qty, reason: "released", orderNumber: o.orderNumber, actorUid, createdAt: FieldValue.serverTimestamp() });
    }
    for (const f of flashes) {
      if (!f.exists) continue;
      const back = new Map<string, number>();
      for (const i of items) if (i.flashSaleId === f.id) back.set(i.productId, (back.get(i.productId) ?? 0) + i.qty);
      tx.update(f.ref, { items: (f.data()!.items as Array<{ productId: string; sold: number }>).map((x) => ({ ...x, sold: Math.max(0, x.sold - (back.get(x.productId) ?? 0)) })) });
    }
    if (redSnap?.exists && redSnap.data()?.orderId === orderId && redSnap.data()?.status === "reserved") tx.delete(redRef);
    if (o.couponCode) tx.update(db.collection("coupons").doc(o.couponCode), { usedCount: FieldValue.increment(-1) });

    tx.update(orderRef, {
      stockReserved: false, status: "cancelled", paymentStatus: reason === "expired" ? "expired" : "failed", cancelReason: reason,
      statusHistory: FieldValue.arrayUnion({ status: "cancelled", at: Timestamp.now(), note: reason }),
    });
    return true;
  });
}
