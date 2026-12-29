import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import { canTransition, type OrderStatus } from "@/lib/orders/status";
import { ApiError } from "@/lib/utils/errors";
import { toCsv } from "@/lib/utils/csv";
import type { z } from "zod";
import type { orderUpdateSchema } from "@/lib/validation/checkout";
import { audit } from "@/services/admin/audit";
import { releaseOrder } from "@/services/checkout/release-order";
import { notifyOrderProgress, safeNotify } from "@/services/notifications";
import { toOrderView } from "@/services/orders";
import type { OrderView } from "@/types/orders";

export async function listOrders(f: { q?: string; status?: string; payment?: string }): Promise<OrderView[]> {
  const snap = await adminDb().collection("orders").orderBy("createdAt", "desc").limit(300).get();
  const term = (f.q ?? "").trim().toLowerCase();
  return snap.docs
    .map((d) => toOrderView(d.id, d.data()))
    .filter((o) => (!f.status || o.status === f.status) && (!f.payment || o.paymentStatus === f.payment) && (!term || `${o.orderNumber} ${o.customer.email} ${o.customer.name} ${o.paymentReference}`.toLowerCase().includes(term)));
}

export async function getOrder(id: string): Promise<OrderView | null> {
  const d = await adminDb().collection("orders").doc(id).get();
  return d.exists ? toOrderView(d.id, d.data()!) : null;
}

export async function updateOrder(id: string, input: z.output<typeof orderUpdateSchema>, uid: string) {
  const ref = adminDb().collection("orders").doc(id);
  const o = (await ref.get()).data();
  if (!o) throw new ApiError(404, "Order not found");
  const from = o.status as OrderStatus;

  if (input.status) {
    if (!canTransition(from, input.status)) throw new ApiError(400, `An order that is "${from.replace(/_/g, " ")}" cannot move to "${input.status.replace(/_/g, " ")}".`);
    if (input.status === "cancelled") {
      // Only unpaid orders can be cancelled here; paid orders must be refunded.
      if (!(await releaseOrder(id, "cancelled_by_admin", uid))) throw new ApiError(409, "This order could not be cancelled (it may already be paid).");
      await audit({ actorUid: uid, action: "order.cancel", entity: "order", entityId: id, summary: o.orderNumber });
      if (!input.tracking) return;
    }
  }
  const patch: Record<string, unknown> = {};
  if (input.status && input.status !== "cancelled") {
    patch.status = input.status;
    patch.statusHistory = FieldValue.arrayUnion({ status: input.status, at: Timestamp.now(), ...(input.note ? { note: input.note } : {}), by: uid });
  }
  if (input.tracking) {
    patch.tracking = { courier: input.tracking.courier, trackingNumber: input.tracking.trackingNumber, ...(input.tracking.estimatedDelivery ? { estimatedDelivery: Timestamp.fromDate(new Date(input.tracking.estimatedDelivery)) } : {}) };
  }
  if (Object.keys(patch).length) await ref.update(patch);
  if (input.status === "dispatched" || input.status === "shipped") await safeNotify(() => notifyOrderProgress(id, "dispatched"));
  if (input.status === "delivered") await safeNotify(() => notifyOrderProgress(id, "delivered"));
  await audit({ actorUid: uid, action: "order.update", entity: "order", entityId: id, summary: `${o.orderNumber}${input.status ? ` -> ${input.status}` : ""}${input.tracking ? " +tracking" : ""}` });
}

export function ordersCsv(orders: OrderView[]): string {
  return toCsv([
    ["Order", "Date", "Customer", "Email", "Items", "Subtotal", "Discount", "Shipping", "Total", "Currency", "Payment", "Status", "Country", "Courier", "Tracking"],
    ...orders.map((o) => [o.orderNumber, o.createdAt, o.customer.name, o.customer.email, o.items.reduce((n, i) => n + i.qty, 0), o.subtotal, o.discount, o.shippingFee, o.total, o.currency, o.paymentStatus, o.status, o.shipping?.country, o.tracking?.courier, o.tracking?.trackingNumber]),
  ]);
}

export interface PaymentRow { reference: string; orderNumber?: string; amount?: number; currency?: string; status: string; channel?: string; createdAt?: string }
export async function listPayments(): Promise<PaymentRow[]> {
  const snap = await adminDb().collection("payments").orderBy("createdAt", "desc").limit(200).get();
  return snap.docs.map((d) => { const x = d.data(); return { reference: d.id, orderNumber: x.orderNumber, amount: x.amount, currency: x.currency, status: x.status, channel: x.channel, createdAt: toIso(x.createdAt) }; });
}

export interface RefundRow { id: string; orderNumber: string; amount: number; currency: string; status: string; reason: string }
export async function listRefunds(orderId: string): Promise<RefundRow[]> {
  const snap = await adminDb().collection("refunds").where("orderId", "==", orderId).get();
  return snap.docs.map((d) => { const x = d.data(); return { id: d.id, orderNumber: x.orderNumber, amount: x.amount, currency: x.currency, status: x.status, reason: x.reason }; });
}
