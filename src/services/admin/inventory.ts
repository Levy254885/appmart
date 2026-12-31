import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import { ApiError } from "@/lib/utils/errors";
import type { StockInput } from "@/lib/validation/admin";
import { auditInTx } from "@/services/admin/audit";
import type { StockMovement, StockRow } from "@/types/admin";

/** One row per product, or per variation for products that have them. */
export async function listStockRows(): Promise<StockRow[]> {
  const snap = await adminDb().collection("products").where("status", "!=", "archived").orderBy("status").limit(1000).get();
  const rows: StockRow[] = [];
  for (const d of snap.docs) {
    const p = d.data();
    const threshold = Number(p.lowStockThreshold ?? 5);
    const vars = (p.variations ?? []) as Array<{ id: string; sku: string; stock: number; attributes: Record<string, string> }>;
    if (vars.length === 0) rows.push({ productId: d.id, label: p.name, sku: p.sku, stock: Number(p.stock ?? 0), threshold });
    else for (const v of vars) rows.push({ productId: d.id, variationId: v.id, label: `${p.name} (${Object.values(v.attributes).join(" / ")})`, sku: v.sku, stock: v.stock, threshold });
  }
  return rows.sort((a, b) => a.stock - b.stock);
}

export async function recentMovements(): Promise<StockMovement[]> {
  const snap = await adminDb().collection("inventory_logs").orderBy("createdAt", "desc").limit(25).get();
  return snap.docs.map((d) => {
    const x = d.data();
    return { id: d.id, productId: x.productId, before: x.before ?? 0, after: x.after ?? 0, reason: x.reason, actorUid: x.actorUid, createdAt: toIso(x.createdAt) };
  });
}

/** Sets stock to an absolute counted value, atomically, with an inventory log entry. */
export async function setStock(i: StockInput, uid: string): Promise<void> {
  await adminDb().runTransaction(async (tx) => {
    const ref = adminDb().collection("products").doc(i.productId);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "Product not found");
    const p = snap.data()!;
    const variations = [...((p.variations ?? []) as Array<{ id: string; stock: number }>)];
    let before: number;
    const patch: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };

    if (i.variationId) {
      const idx = variations.findIndex((v) => v.id === i.variationId);
      if (idx < 0) throw new ApiError(404, "Variation not found");
      before = variations[idx]!.stock;
      variations[idx] = { ...variations[idx]!, stock: i.newStock };
      patch.variations = variations;
      patch.stock = variations.reduce((n, v) => n + v.stock, 0);
    } else {
      if (variations.length) throw new ApiError(400, "This product has variations. Adjust a specific variation.");
      before = Number(p.stock ?? 0);
      patch.stock = i.newStock;
    }
    tx.update(ref, patch);
    tx.set(adminDb().collection("inventory_logs").doc(), {
      productId: i.productId, ...(i.variationId ? { variationId: i.variationId } : {}),
      delta: i.newStock - before, before, after: i.newStock, reason: i.reason, actorUid: uid, createdAt: FieldValue.serverTimestamp(),
    });
    auditInTx(tx, { actorUid: uid, action: "inventory.set", entity: "product", entityId: i.productId, summary: `${before} -> ${i.newStock} (${i.reason})` });
  });
}
