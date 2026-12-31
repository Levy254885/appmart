import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { dataOf, patchOf, toIso, ts } from "@/lib/firebase/serialize";
import { ApiError } from "@/lib/utils/errors";
import type { BundleInput } from "@/lib/validation/phase8";
import { audit } from "@/services/admin/audit";
import { clearBundleCache } from "@/services/bundles";

const col = () => adminDb().collection("bundles");
export interface AdminBundle { id: string; name: string; items: BundleInput["items"]; price: number; currency: string; active: boolean; startsAt?: string; endsAt?: string }

/** A bundle must be a real saving on live prices, in a single currency. */
async function validate(i: BundleInput) {
  const ids = Array.from(new Set(i.items.map((x) => x.productId)));
  const docs = await adminDb().getAll(...ids.map((id) => adminDb().collection("products").doc(id)));
  const byId = new Map(docs.filter((d) => d.exists).map((d) => [d.id, d.data()!]));
  let cents = 0;
  let currency = "";
  for (const it of i.items) {
    const p = byId.get(it.productId);
    if (!p) throw new ApiError(400, `Product ${it.productId} does not exist`);
    const vars = (p.variations ?? []) as Array<{ id: string; price?: number }>;
    const vr = vars.find((v) => v.id === it.variationId);
    if (vars.length > 0 && !vr) throw new ApiError(400, `"${p.name}" has options: choose one`);
    if (vars.length === 0 && it.variationId) throw new ApiError(400, `"${p.name}" has no options`);
    if (currency && currency !== p.currency) throw new ApiError(400, "All bundle items must use the same currency");
    currency = p.currency;
    cents += Math.round(Number(vr?.price ?? p.sellingPrice) * 100) * it.qty;
  }
  if (Math.round(i.price * 100) >= cents) throw new ApiError(400, `The bundle price must be below the regular total (${cents / 100} ${currency}).`);
  return currency;
}
const fields = (i: BundleInput, currency: string) => ({ name: i.name, items: i.items.map((x) => dataOf(x)), productIds: Array.from(new Set(i.items.map((x) => x.productId))), price: i.price, currency, active: i.active, startsAt: ts(i.startsAt), endsAt: ts(i.endsAt) });

export async function listBundles(): Promise<AdminBundle[]> {
  const snap = await col().limit(200).get();
  return snap.docs.map((d) => { const x = d.data(); return { id: d.id, name: x.name, items: x.items ?? [], price: x.price, currency: x.currency, active: x.active !== false, startsAt: toIso(x.startsAt), endsAt: toIso(x.endsAt) }; }).sort((a, b) => a.name.localeCompare(b.name));
}
export async function createBundle(i: BundleInput, uid: string) {
  const currency = await validate(i);
  const ref = await col().add({ ...dataOf(fields(i, currency)), createdAt: FieldValue.serverTimestamp() });
  clearBundleCache();
  await audit({ actorUid: uid, action: "bundle.create", entity: "bundle", entityId: ref.id, summary: i.name });
  return { id: ref.id };
}
export async function updateBundle(id: string, i: BundleInput, uid: string) {
  const currency = await validate(i);
  const ref = col().doc(id);
  if (!(await ref.get()).exists) throw new ApiError(404, "Bundle not found");
  await ref.update(patchOf(fields(i, currency)));
  clearBundleCache();
  await audit({ actorUid: uid, action: "bundle.update", entity: "bundle", entityId: id, summary: i.name });
}
export async function deleteBundle(id: string, uid: string) {
  const ref = col().doc(id);
  if (!(await ref.get()).exists) throw new ApiError(404, "Bundle not found");
  await ref.delete();
  clearBundleCache();
  await audit({ actorUid: uid, action: "bundle.delete", entity: "bundle", entityId: id });
}
