import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { dataOf, patchOf, toIso, ts } from "@/lib/firebase/serialize";
import { ApiError } from "@/lib/utils/errors";
import type { PromotionInput } from "@/lib/validation/phase8";
import { audit } from "@/services/admin/audit";
import { clearPromotionCache } from "@/services/promotions";

const col = () => adminDb().collection("promotions");
export interface AdminPromotion { id: string; name: string; categoryIds: string[]; percent: number; startsAt?: string; endsAt?: string; active: boolean }

async function checkCategories(ids: string[]) {
  const docs = await adminDb().getAll(...ids.map((i) => adminDb().collection("categories").doc(i)));
  if (docs.some((d) => !d.exists)) throw new ApiError(400, "One of the categories does not exist");
}
const fields = (i: PromotionInput) => ({ type: "category", name: i.name, categoryIds: i.categoryIds, percent: i.percent, startsAt: ts(i.startsAt), endsAt: ts(i.endsAt), active: i.active });

export async function listPromotions(): Promise<AdminPromotion[]> {
  const snap = await col().limit(200).get();
  return snap.docs.map((d) => { const x = d.data(); return { id: d.id, name: x.name, categoryIds: x.categoryIds ?? [], percent: x.percent, startsAt: toIso(x.startsAt), endsAt: toIso(x.endsAt), active: x.active !== false }; }).sort((a, b) => a.name.localeCompare(b.name));
}
export async function createPromotion(i: PromotionInput, uid: string) {
  await checkCategories(i.categoryIds);
  const ref = await col().add({ ...dataOf(fields(i)), createdAt: FieldValue.serverTimestamp() });
  clearPromotionCache();
  await audit({ actorUid: uid, action: "promotion.create", entity: "promotion", entityId: ref.id, summary: i.name });
  return { id: ref.id };
}
export async function updatePromotion(id: string, i: PromotionInput, uid: string) {
  await checkCategories(i.categoryIds);
  const ref = col().doc(id);
  if (!(await ref.get()).exists) throw new ApiError(404, "Promotion not found");
  await ref.update(patchOf(fields(i)));
  clearPromotionCache();
  await audit({ actorUid: uid, action: "promotion.update", entity: "promotion", entityId: id, summary: i.name });
}
export async function deletePromotion(id: string, uid: string) {
  const ref = col().doc(id);
  if (!(await ref.get()).exists) throw new ApiError(404, "Promotion not found");
  await ref.delete();
  clearPromotionCache();
  await audit({ actorUid: uid, action: "promotion.delete", entity: "promotion", entityId: id });
}
