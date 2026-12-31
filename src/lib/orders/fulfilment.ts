import type { OrderStatus } from "./status.ts";

export type SupplierOrderStatus = "pending" | "confirmed" | "unavailable" | "dispatched" | "delivered";

export const SUPPLIER_TRANSITIONS: Record<SupplierOrderStatus, SupplierOrderStatus[]> = {
  pending: ["confirmed", "unavailable"],
  confirmed: ["dispatched", "unavailable"],
  unavailable: ["pending"], // re-open after finding another source
  dispatched: ["delivered"],
  delivered: [],
};
export const canSupplierTransition = (from: SupplierOrderStatus, to: SupplierOrderStatus) => SUPPLIER_TRANSITIONS[from]?.includes(to) ?? false;

const RANK: Partial<Record<OrderStatus, number>> = { paid: 1, processing: 2, awaiting_supplier: 3, awaiting_fulfilment: 4, dispatched: 5, shipped: 6, delivered: 7 };

/**
 * Customer-facing order status implied by the supplier orders. Only ever moves an order forward, and does
 * nothing while any item is unavailable (that needs a person to decide: substitute, or refund).
 */
export function deriveOrderStatus(current: OrderStatus, suppliers: SupplierOrderStatus[]): OrderStatus | null {
  const cur = RANK[current];
  if (cur === undefined || suppliers.length === 0) return null; // pending_payment, cancelled, refund states are never auto-changed
  if (suppliers.includes("unavailable") || suppliers.includes("pending")) return null;
  let next: OrderStatus;
  if (suppliers.every((s) => s === "delivered")) next = "delivered";
  else if (suppliers.every((s) => s === "dispatched" || s === "delivered")) next = "dispatched";
  else next = "awaiting_fulfilment";
  return (RANK[next] ?? 0) > cur ? next : null;
}

export interface FulfilItem { productId: string; variationId?: string; name: string; sku: string; qty: number; supplierId?: string; unitCost?: number }

/** One supplier order per supplier; items with no supplier share an "unassigned" group (key ""). */
export function groupBySupplier<T extends { supplierId?: string }>(items: T[]): Array<{ supplierId?: string; items: T[] }> {
  const map = new Map<string, T[]>();
  for (const i of items) map.set(i.supplierId ?? "", [...(map.get(i.supplierId ?? "") ?? []), i]);
  return Array.from(map, ([k, v]) => ({ supplierId: k || undefined, items: v }));
}
