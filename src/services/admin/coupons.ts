import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { dataOf, patchOf, toIso, ts } from "@/lib/firebase/serialize";
import { ApiError } from "@/lib/utils/errors";
import type { CouponInput } from "@/lib/validation/admin";
import { audit } from "@/services/admin/audit";
import type { AdminCoupon } from "@/types/admin";

const col = () => adminDb().collection("coupons");
const fields = (i: CouponInput) => ({
  type: i.type, value: i.type === "free_shipping" ? 0 : i.value, currency: i.type === "fixed" ? i.currency : undefined,
  minSubtotal: i.minSubtotal, maxUses: i.maxUses, startsAt: ts(i.startsAt), expiresAt: ts(i.expiresAt),
  active: i.active, description: i.description,
});

export async function listCoupons(): Promise<AdminCoupon[]> {
  const snap = await col().limit(500).get();
  return snap.docs
    .map((d) => {
      const x = d.data();
      return { code: d.id, type: x.type, value: x.value ?? 0, currency: x.currency, minSubtotal: x.minSubtotal, maxUses: x.maxUses, usedCount: x.usedCount ?? 0, startsAt: toIso(x.startsAt), expiresAt: toIso(x.expiresAt), active: x.active !== false, description: x.description } as AdminCoupon;
    })
    .sort((a, b) => a.code.localeCompare(b.code));
}

/** The code is the document id, so duplicates are impossible. */
export async function createCoupon(i: CouponInput, uid: string) {
  try {
    await col().doc(i.code).create({ ...dataOf(fields(i)), usedCount: 0, createdAt: FieldValue.serverTimestamp() });
  } catch (e) {
    if ((e as { code?: number }).code === 6) throw new ApiError(409, "A coupon with this code already exists");
    throw e;
  }
  await audit({ actorUid: uid, action: "coupon.create", entity: "coupon", entityId: i.code });
  return { id: i.code };
}

export async function updateCoupon(id: string, i: CouponInput, uid: string) {
  if (i.code !== id) throw new ApiError(400, "A coupon code cannot be changed. Create a new coupon instead.");
  const ref = col().doc(id);
  if (!(await ref.get()).exists) throw new ApiError(404, "Coupon not found");
  await ref.update(patchOf(fields(i))); // usedCount is never touched here
  await audit({ actorUid: uid, action: "coupon.update", entity: "coupon", entityId: id });
}

export async function deleteCoupon(id: string, uid: string) {
  const ref = col().doc(id);
  if (!(await ref.get()).exists) throw new ApiError(404, "Coupon not found");
  await ref.delete();
  await audit({ actorUid: uid, action: "coupon.delete", entity: "coupon", entityId: id });
}
