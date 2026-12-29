import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import { ApiError } from "@/lib/utils/errors";
import type { FlashSaleInput } from "@/lib/validation/admin";
import { audit } from "@/services/admin/audit";
import type { AdminFlashSale } from "@/types/admin";

const col = () => adminDb().collection("flash_sales");

export async function listFlashSales(): Promise<AdminFlashSale[]> {
  const snap = await col().orderBy("endsAt", "desc").limit(100).get();
  return snap.docs.map((d) => {
    const x = d.data();
    return { id: d.id, title: x.title, active: Boolean(x.active), endsAt: toIso(x.endsAt) ?? "", items: x.items ?? [] };
  });
}

/** Sale prices must be real discounts on published products. */
async function validateItems(i: FlashSaleInput) {
  const refs = i.items.map((it) => adminDb().collection("products").doc(it.productId));
  const docs = await adminDb().getAll(...refs);
  docs.forEach((d, idx) => {
    const it = i.items[idx]!;
    if (!d.exists) throw new ApiError(400, `Product ${it.productId} does not exist`);
    const price = Number(d.data()!.sellingPrice);
    if (it.salePrice >= price) throw new ApiError(400, `Sale price for "${d.data()!.name}" must be below its current price (${price})`);
  });
}

export async function createFlashSale(i: FlashSaleInput, uid: string) {
  await validateItems(i);
  const ref = await col().add({
    title: i.title, active: i.active, endsAt: Timestamp.fromDate(new Date(i.endsAt)),
    items: i.items.map((it) => ({ ...it, sold: 0 })), createdAt: FieldValue.serverTimestamp(),
  });
  await audit({ actorUid: uid, action: "flash_sale.create", entity: "flash_sale", entityId: ref.id, summary: i.title });
  return { id: ref.id };
}

export async function updateFlashSale(id: string, i: FlashSaleInput, uid: string) {
  await validateItems(i);
  const ref = col().doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, "Flash sale not found");
  // `sold` is maintained by checkout; editing the sale must never reset or overwrite it.
  const sold = new Map<string, number>(((snap.data()!.items ?? []) as Array<{ productId: string; sold: number }>).map((x) => [x.productId, x.sold]));
  await ref.update({
    title: i.title, active: i.active, endsAt: Timestamp.fromDate(new Date(i.endsAt)),
    items: i.items.map((it) => ({ ...it, sold: Math.min(sold.get(it.productId) ?? 0, it.quantity) })),
  });
  await audit({ actorUid: uid, action: "flash_sale.update", entity: "flash_sale", entityId: id, summary: i.title });
}

export async function deleteFlashSale(id: string, uid: string) {
  const ref = col().doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, "Flash sale not found");
  await ref.delete();
  await audit({ actorUid: uid, action: "flash_sale.delete", entity: "flash_sale", entityId: id, summary: String(snap.data()?.title ?? "") });
}
