import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { dataOf, patchOf } from "@/lib/firebase/serialize";
import { ApiError } from "@/lib/utils/errors";
import type { AddressInput } from "@/lib/validation/phase6";

export interface AddressView { id: string; label?: string; name: string; phone: string; country: string; region?: string; city: string; line1: string; line2?: string; postalCode?: string; isDefault: boolean }
const MAX = 10;
const col = () => adminDb().collection("addresses");
const fields = (i: AddressInput) => ({ label: i.label, name: i.name, phone: i.phone, country: i.country, region: i.region, city: i.city, line1: i.line1, line2: i.line2, postalCode: i.postalCode, isDefault: i.isDefault });

export async function listAddresses(uid: string): Promise<AddressView[]> {
  const snap = await col().where("uid", "==", uid).get();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AddressView, "id">) })).sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}

async function clearDefaults(uid: string, except?: string) {
  const snap = await col().where("uid", "==", uid).where("isDefault", "==", true).get();
  const batch = adminDb().batch();
  snap.docs.filter((d) => d.id !== except).forEach((d) => batch.update(d.ref, { isDefault: false }));
  await batch.commit();
}

export async function createAddress(uid: string, i: AddressInput) {
  const existing = await col().where("uid", "==", uid).count().get();
  if (existing.data().count >= MAX) throw new ApiError(409, `You can save up to ${MAX} addresses.`);
  const ref = await col().add({ uid, ...dataOf(fields(i)), isDefault: i.isDefault || existing.data().count === 0 });
  if (i.isDefault) await clearDefaults(uid, ref.id);
  return { id: ref.id };
}

async function owned(uid: string, id: string) {
  const ref = col().doc(id);
  const d = await ref.get();
  if (!d.exists || d.data()!.uid !== uid) throw new ApiError(404, "Address not found");
  return ref;
}

export async function updateAddress(uid: string, id: string, i: AddressInput) {
  const ref = await owned(uid, id);
  await ref.update(patchOf(fields(i)));
  if (i.isDefault) await clearDefaults(uid, id);
}

export async function deleteAddress(uid: string, id: string) {
  await (await owned(uid, id)).delete();
}
