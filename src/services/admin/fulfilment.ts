import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import { canSupplierTransition, deriveOrderStatus, type SupplierOrderStatus } from "@/lib/orders/fulfilment";
import { ApiError } from "@/lib/utils/errors";
import type { FulfilmentAction } from "@/lib/validation/phase6";
import { auditInTx } from "@/services/admin/audit";
import { notifyOrderProgress, safeNotify } from "@/services/notifications";
import type { AdminSupplierOrder, SupplierStats } from "@/types/admin";

const col = () => adminDb().collection("supplier_orders");
const TARGET: Record<string, SupplierOrderStatus> = { confirm: "confirmed", unavailable: "unavailable", reopen: "pending", dispatch: "dispatched", deliver: "delivered" };

function toRow(id: string, x: FirebaseFirestore.DocumentData, names: Map<string, string>): AdminSupplierOrder {
  return {
    id, orderId: x.orderId, orderNumber: x.orderNumber, supplierId: x.supplierId, supplierName: x.supplierId ? names.get(x.supplierId) ?? x.supplierId : undefined,
    items: x.items ?? [], status: x.status, confirmationNote: x.confirmationNote, actualCost: x.actualCost, tracking: x.tracking,
    createdAt: toIso(x.createdAt), confirmedAt: toIso(x.confirmedAt), dispatchedAt: toIso(x.dispatchedAt), deliveredAt: toIso(x.deliveredAt),
    events: ((x.events ?? []) as Array<{ type: string; at?: unknown; by: string; note?: string }>).map((e) => ({ type: e.type, at: toIso(e.at), by: e.by, note: e.note })),
  };
}

async function supplierNames() {
  const snap = await adminDb().collection("suppliers").select("name").limit(500).get();
  return new Map(snap.docs.map((d) => [d.id, String(d.get("name") ?? d.id)]));
}

export async function listSupplierOrders(f: { orderId?: string; status?: string; supplierId?: string } = {}): Promise<AdminSupplierOrder[]> {
  const names = await supplierNames();
  const snap = f.orderId ? await col().where("orderId", "==", f.orderId).get() : await col().orderBy("createdAt", "desc").limit(300).get();
  return snap.docs
    .map((d) => toRow(d.id, d.data(), names))
    .filter((r) => (!f.status || r.status === f.status) && (!f.supplierId || r.supplierId === f.supplierId))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

const aggregate = (s: SupplierOrderStatus[]) =>
  s.includes("unavailable") ? "issue" : s.includes("pending") ? "awaiting_supplier" : s.every((x) => x === "delivered") ? "delivered" : s.every((x) => x === "dispatched" || x === "delivered") ? "dispatched" : "confirmed";

/** Applies one supplier-side action, then moves the customer-facing order status forward if the whole order allows it. */
export async function applyFulfilmentAction(id: string, input: FulfilmentAction, uid: string): Promise<{ orderStatus: string | null }> {
  const db = adminDb();
  const result = await db.runTransaction(async (tx) => {
    const ref = col().doc(id);
    const snap = await tx.get(ref);
    const so = snap.data();
    if (!so) throw new ApiError(404, "Supplier order not found");
    const orderRef = db.collection("orders").doc(so.orderId);
    const [orderSnap, siblings, supplierSnap] = await Promise.all([
      tx.get(orderRef),
      tx.get(col().where("orderId", "==", so.orderId)),
      input.action === "assign" ? tx.get(db.collection("suppliers").doc(input.supplierId)) : Promise.resolve(null),
    ]);
    const order = orderSnap.data();
    if (!order) throw new ApiError(404, "Order not found");
    const from = so.status as SupplierOrderStatus;
    const event = (type: string, note?: string) => FieldValue.arrayUnion({ type, at: Timestamp.now(), by: uid, ...(note ? { note } : {}) });
    const patch: Record<string, unknown> = {};
    const orderPatch: Record<string, unknown> = {};

    if (input.action === "assign") {
      if (!supplierSnap?.exists) throw new ApiError(400, "Supplier does not exist");
      if (from !== "pending") throw new ApiError(400, "A supplier can only be assigned while the order is still pending.");
      patch.supplierId = input.supplierId;
      patch.events = event("assigned", supplierSnap.data()?.name);
    } else {
      const to = TARGET[input.action]!;
      if (!canSupplierTransition(from, to)) throw new ApiError(400, `Cannot go from "${from}" to "${to}".`);
      if (to === "confirmed" && !so.supplierId) throw new ApiError(400, "Assign a supplier before confirming availability.");
      patch.status = to;
      if (input.action === "confirm") { patch.confirmedAt = FieldValue.serverTimestamp(); if (input.note) patch.confirmationNote = input.note; if (input.actualCost !== undefined) patch.actualCost = input.actualCost; patch.events = event("confirmed", input.note); }
      else if (input.action === "unavailable") { patch.confirmationNote = input.note; patch.events = event("unavailable", input.note); }
      else if (input.action === "reopen") { patch.events = event("reopened"); }
      else if (input.action === "dispatch") {
        patch.dispatchedAt = FieldValue.serverTimestamp();
        patch.tracking = { courier: input.courier, trackingNumber: input.trackingNumber };
        patch.events = event("dispatched", `${input.courier} ${input.trackingNumber}`);
        orderPatch.tracking = { courier: input.courier, trackingNumber: input.trackingNumber, ...(input.estimatedDelivery ? { estimatedDelivery: Timestamp.fromDate(new Date(input.estimatedDelivery)) } : {}) };
      } else { patch.deliveredAt = FieldValue.serverTimestamp(); patch.events = event("delivered"); }
    }

    const statuses = siblings.docs.map((d) => (d.id === id ? ((patch.status as SupplierOrderStatus | undefined) ?? from) : (d.data().status as SupplierOrderStatus)));
    const next = deriveOrderStatus(order.status, statuses);
    if (next) { orderPatch.status = next; orderPatch.statusHistory = FieldValue.arrayUnion({ status: next, at: Timestamp.now(), note: "supplier update", by: uid }); }
    if (statuses.includes("unavailable")) orderPatch.needsAttention = `Supplier: ${input.action === "unavailable" ? input.note : "an item is unavailable"}. Substitute, re-source or refund.`;
    else if (typeof order.needsAttention === "string" && order.needsAttention.startsWith("Supplier:")) orderPatch.needsAttention = FieldValue.delete();

    tx.update(ref, patch);
    if (Object.keys(orderPatch).length) tx.update(orderRef, orderPatch);
    tx.set(db.collection("fulfilments").doc(so.orderId), { status: aggregate(statuses), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    auditInTx(tx, { actorUid: uid, action: `fulfilment.${input.action}`, entity: "supplier_order", entityId: id, summary: so.orderNumber });
    return { orderId: so.orderId as string, orderStatus: (next as string | null) };
  });

  if (result.orderStatus === "dispatched") await safeNotify(() => notifyOrderProgress(result.orderId, "dispatched"));
  if (result.orderStatus === "delivered") await safeNotify(() => notifyOrderProgress(result.orderId, "delivered"));
  return { orderStatus: result.orderStatus };
}

const hours = (a?: unknown, b?: unknown) => {
  const x = (a as { toMillis?: () => number } | undefined)?.toMillis?.();
  const y = (b as { toMillis?: () => number } | undefined)?.toMillis?.();
  return x !== undefined && y !== undefined && y >= x ? (y - x) / 3_600_000 : null;
};
const avg = (n: Array<number | null>) => { const v = n.filter((x): x is number => x !== null); return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null; };

/** Performance from real supplier orders only. Suppliers with no orders have no stats. */
export async function supplierStats(): Promise<Map<string, SupplierStats>> {
  const snap = await col().orderBy("createdAt", "desc").limit(3000).get();
  const by = new Map<string, FirebaseFirestore.DocumentData[]>();
  for (const d of snap.docs) { const x = d.data(); if (x.supplierId) by.set(x.supplierId, [...(by.get(x.supplierId) ?? []), x]); }
  return new Map(Array.from(by, ([supplierId, rows]) => [supplierId, {
    supplierId, orders: rows.length, unavailable: rows.filter((r) => r.status === "unavailable").length,
    avgConfirmHours: avg(rows.map((r) => hours(r.createdAt, r.confirmedAt))), avgDispatchHours: avg(rows.map((r) => hours(r.confirmedAt, r.dispatchedAt))),
  }]));
}
