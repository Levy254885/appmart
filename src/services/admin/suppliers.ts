import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { dataOf, patchOf } from "@/lib/firebase/serialize";
import { ApiError } from "@/lib/utils/errors";
import type { SupplierInput } from "@/lib/validation/admin";
import { audit } from "@/services/admin/audit";
import type { AdminSupplier } from "@/types/admin";

const col = () => adminDb().collection("suppliers");
const fields = (i: SupplierInput) => ({
  name: i.name, email: i.email, phone: i.phone, country: i.country, address: i.address,
  paymentTerms: i.paymentTerms, deliveryTerms: i.deliveryTerms, status: i.status,
});

export async function listSuppliers(): Promise<AdminSupplier[]> {
  const [snap, prods] = await Promise.all([
    col().orderBy("name").limit(500).get(),
    adminDb().collection("products").select("supplierId").limit(5000).get(),
  ]);
  const counts = new Map<string, number>();
  for (const p of prods.docs) {
    const s = p.get("supplierId") as string | undefined;
    if (s) counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  return snap.docs.map((d) => {
    const x = d.data();
    return { id: d.id, name: x.name, email: x.email, phone: x.phone, country: x.country, address: x.address, paymentTerms: x.paymentTerms, deliveryTerms: x.deliveryTerms, status: x.status ?? "active", productCount: counts.get(d.id) ?? 0 };
  });
}

export async function createSupplier(i: SupplierInput, uid: string) {
  const ref = await col().add({ ...dataOf(fields(i)), createdAt: FieldValue.serverTimestamp() });
  await audit({ actorUid: uid, action: "supplier.create", entity: "supplier", entityId: ref.id, summary: i.name });
  return { id: ref.id };
}

export async function updateSupplier(id: string, i: SupplierInput, uid: string) {
  const ref = col().doc(id);
  if (!(await ref.get()).exists) throw new ApiError(404, "Supplier not found");
  await ref.update(patchOf(fields(i)));
  await audit({ actorUid: uid, action: "supplier.update", entity: "supplier", entityId: id, summary: i.name });
}

export async function deleteSupplier(id: string, uid: string) {
  const ref = col().doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, "Supplier not found");
  const used = await adminDb().collection("products").where("supplierId", "==", id).limit(1).get();
  if (!used.empty) throw new ApiError(409, "Products are still assigned to this supplier. Reassign them, or mark the supplier inactive.");
  await ref.delete();
  await audit({ actorUid: uid, action: "supplier.delete", entity: "supplier", entityId: id, summary: String(snap.data()?.name ?? "") });
}
