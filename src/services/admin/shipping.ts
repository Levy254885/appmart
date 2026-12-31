import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { dataOf, patchOf } from "@/lib/firebase/serialize";
import { ApiError } from "@/lib/utils/errors";
import type { PaymentConfigInput, ShippingMethodInput } from "@/lib/validation/checkout";
import { audit } from "@/services/admin/audit";

const col = () => adminDb().collection("shipping_methods");
const fields = (i: ShippingMethodInput) => ({ name: i.name, country: i.country, regions: i.regions, fee: i.fee, currency: i.currency, minDays: i.minDays, maxDays: i.maxDays, freeOver: i.freeOver, active: i.active });

export async function createShippingMethod(i: ShippingMethodInput, uid: string) {
  const ref = await col().add({ ...dataOf(fields(i)), createdAt: FieldValue.serverTimestamp() });
  await audit({ actorUid: uid, action: "shipping.create", entity: "shipping_method", entityId: ref.id, summary: `${i.country} ${i.name}` });
  return { id: ref.id };
}
export async function updateShippingMethod(id: string, i: ShippingMethodInput, uid: string) {
  const ref = col().doc(id);
  if (!(await ref.get()).exists) throw new ApiError(404, "Shipping method not found");
  await ref.update(patchOf(fields(i)));
  await audit({ actorUid: uid, action: "shipping.update", entity: "shipping_method", entityId: id, summary: `${i.country} ${i.name}` });
}
export async function deleteShippingMethod(id: string, uid: string) {
  const ref = col().doc(id);
  if (!(await ref.get()).exists) throw new ApiError(404, "Shipping method not found");
  await ref.delete();
  await audit({ actorUid: uid, action: "shipping.delete", entity: "shipping_method", entityId: id });
}

export async function savePaymentConfig(i: PaymentConfigInput, uid: string) {
  await adminDb().collection("settings").doc("payments").set({ currencies: Array.from(new Set(i.currencies)), methods: i.methods, updatedAt: FieldValue.serverTimestamp() });
  await audit({ actorUid: uid, action: "settings.payments", entity: "settings", entityId: "payments", summary: i.currencies.join(",") });
}
