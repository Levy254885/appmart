import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import type { OrderView } from "@/types/orders";

export function toOrderView(id: string, d: FirebaseFirestore.DocumentData): OrderView {
  return {
    id, orderNumber: d.orderNumber, customerId: d.customerId, customer: d.customer ?? { name: "", email: "" }, items: d.items ?? [],
    subtotal: d.subtotal ?? 0, discount: d.discount ?? 0, couponCode: d.couponCode, bundleDiscount: d.bundleDiscount ?? 0, couponDiscount: d.couponDiscount ?? Math.max(0, (d.discount ?? 0) - (d.bundleDiscount ?? 0)), bundles: d.bundlesApplied ?? [], referralCode: d.referral?.code, shippingFee: d.shippingFee ?? 0, currency: d.currency, total: d.total ?? 0,
    paymentStatus: d.paymentStatus, status: d.status, paymentReference: d.paymentReference, paymentMethod: d.paymentMethod, paymentUrl: d.paymentUrl,
    shipping: d.shipping, tracking: d.tracking ? { ...d.tracking, estimatedDelivery: toIso(d.tracking.estimatedDelivery) ?? d.tracking.estimatedDelivery } : undefined,
    history: ((d.statusHistory ?? []) as Array<{ status: string; at?: unknown; note?: string }>).map((h) => ({ status: h.status, at: toIso(h.at), note: h.note })),
    refundedTotal: d.refundedTotal ?? 0, needsAttention: d.needsAttention, createdAt: toIso(d.createdAt), paidAt: toIso(d.paidAt), expiresAt: toIso(d.expiresAt),
  };
}

// Customer-facing reads always filter by the verified uid; ids and numbers from the URL are never trusted alone.
export async function listMyOrders(uid: string): Promise<OrderView[]> {
  const snap = await adminDb().collection("orders").where("customerId", "==", uid).limit(200).get();
  return snap.docs.map((d) => toOrderView(d.id, d.data())).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).slice(0, 50);
}

export async function getMyOrder(uid: string, id: string): Promise<OrderView | null> {
  const d = await adminDb().collection("orders").doc(id).get();
  return d.exists && d.data()!.customerId === uid ? toOrderView(d.id, d.data()!) : null;
}

export async function findMyOrderByNumber(uid: string, orderNumber: string): Promise<OrderView | null> {
  if (!/^ORD-\d{4}-\d{6}$/.test(orderNumber)) return null;
  const snap = await adminDb().collection("orders").where("customerId", "==", uid).where("orderNumber", "==", orderNumber).limit(1).get();
  const d = snap.docs[0];
  return d ? toOrderView(d.id, d.data()) : null;
}
