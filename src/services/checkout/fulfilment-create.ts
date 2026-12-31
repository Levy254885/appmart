import "server-only";
import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import { groupBySupplier, type FulfilItem } from "@/lib/orders/fulfilment";
import { deepClean } from "@/lib/firebase/serialize";

/** Writes (not yet executed) for the fulfilment summary and one supplier order per supplier group. */
export function fulfilmentWrites(db: Firestore, orderId: string, o: FirebaseFirestore.DocumentData, costs: Map<string, number>) {
  const items: FulfilItem[] = (o.items as Array<{ productId: string; variationId?: string; name: string; sku: string; qty: number; supplierId?: string }>).map((i) => ({
    productId: i.productId, variationId: i.variationId, name: i.name, sku: i.sku, qty: i.qty, supplierId: i.supplierId, unitCost: costs.get(i.productId),
  }));
  const groups = groupBySupplier(items);
  const base = { orderId, orderNumber: o.orderNumber, customerId: o.customerId };
  return {
    summary: { ref: db.collection("fulfilments").doc(orderId), data: { ...base, status: "awaiting_supplier", supplierOrderCount: groups.length, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() } },
    supplierOrders: groups.map((g) => ({
      ref: db.collection("supplier_orders").doc(),
      data: deepClean({ ...base, supplierId: g.supplierId, items: g.items, status: "pending", createdAt: FieldValue.serverTimestamp(), events: [{ type: "created", at: Timestamp.now(), by: "system" }] }),
    })),
  };
}
