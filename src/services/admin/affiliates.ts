import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { dataOf, patchOf, toIso } from "@/lib/firebase/serialize";
import { ApiError } from "@/lib/utils/errors";
import type { AffiliateInput } from "@/lib/validation/phase8";
import { audit } from "@/services/admin/audit";

const col = () => adminDb().collection("affiliates");
export interface AdminAffiliate { id: string; name: string; email?: string; code: string; commissionPercent: number; status: "active" | "inactive"; notes?: string; pending: number; approved: number; paid: number }
export interface CommissionRow { id: string; affiliateCode: string; orderId: string; orderNumber: string; base: number; percent: number; amount: number; currency: string; status: string; createdAt?: string }
const fields = (i: AffiliateInput) => ({ name: i.name, email: i.email, code: i.code, commissionPercent: i.commissionPercent, status: i.status, notes: i.notes });

export async function listAffiliates(): Promise<AdminAffiliate[]> {
  const [snap, comms] = await Promise.all([col().orderBy("name").limit(500).get(), adminDb().collection("affiliate_commissions").select("affiliateId", "status", "amount").limit(5000).get()]);
  const sums = new Map<string, { pending: number; approved: number; paid: number }>();
  for (const c of comms.docs) {
    const s = sums.get(c.get("affiliateId")) ?? { pending: 0, approved: 0, paid: 0 };
    const st = c.get("status") as "pending" | "approved" | "paid" | "reversed";
    if (st !== "reversed") s[st] += Number(c.get("amount") ?? 0);
    sums.set(c.get("affiliateId"), s);
  }
  return snap.docs.map((d) => { const x = d.data(); const s = sums.get(d.id) ?? { pending: 0, approved: 0, paid: 0 }; return { id: d.id, name: x.name, email: x.email, code: x.code, commissionPercent: x.commissionPercent, status: x.status, notes: x.notes, ...s }; });
}

export async function createAffiliate(i: AffiliateInput, uid: string) {
  try { await col().doc(i.code).create({ ...dataOf(fields(i)), createdAt: FieldValue.serverTimestamp() }); }
  catch (e) { if ((e as { code?: number }).code === 6) throw new ApiError(409, "An affiliate with this code already exists"); throw e; }
  await audit({ actorUid: uid, action: "affiliate.create", entity: "affiliate", entityId: i.code, summary: i.name });
  return { id: i.code };
}
export async function updateAffiliate(id: string, i: AffiliateInput, uid: string) {
  if (i.code !== id) throw new ApiError(400, "An affiliate code cannot be changed. Create a new affiliate instead.");
  const ref = col().doc(id);
  if (!(await ref.get()).exists) throw new ApiError(404, "Affiliate not found");
  await ref.update(patchOf(fields(i))); // commissions already earned keep their original percentage
  await audit({ actorUid: uid, action: "affiliate.update", entity: "affiliate", entityId: id });
}
export async function deleteAffiliate(id: string, uid: string) {
  const ref = col().doc(id);
  if (!(await ref.get()).exists) throw new ApiError(404, "Affiliate not found");
  const used = await adminDb().collection("affiliate_commissions").where("affiliateId", "==", id).limit(1).get();
  if (!used.empty) throw new ApiError(409, "This affiliate has commissions on record. Set them inactive instead.");
  await ref.delete();
  await audit({ actorUid: uid, action: "affiliate.delete", entity: "affiliate", entityId: id });
}

/** Used at checkout: unknown or inactive codes are simply ignored. */
export async function findActiveAffiliate(code: string): Promise<{ id: string; code: string; percent: number } | null> {
  const d = await col().doc(code.toUpperCase()).get();
  const x = d.data();
  return x && x.status === "active" ? { id: d.id, code: x.code, percent: Number(x.commissionPercent) } : null;
}

export async function listCommissions(status?: string, affiliateId?: string): Promise<CommissionRow[]> {
  const snap = await adminDb().collection("affiliate_commissions").orderBy("createdAt", "desc").limit(300).get();
  return snap.docs.map((d) => { const x = d.data(); return { id: d.id, affiliateCode: x.affiliateCode, orderId: x.orderId, orderNumber: x.orderNumber, base: x.base, percent: x.percent, amount: x.amount, currency: x.currency, status: x.status, createdAt: toIso(x.createdAt), affiliateId: x.affiliateId } as CommissionRow & { affiliateId: string }; })
    .filter((c) => (!status || c.status === status) && (!affiliateId || (c as unknown as { affiliateId: string }).affiliateId === affiliateId));
}

const NEXT: Record<string, string[]> = { pending: ["approved"], approved: ["pending", "paid"], paid: [], reversed: [] };
export async function setCommissionStatus(id: string, status: "pending" | "approved" | "paid", uid: string) {
  await adminDb().runTransaction(async (tx) => {
    const ref = adminDb().collection("affiliate_commissions").doc(id);
    const c = (await tx.get(ref)).data();
    if (!c) throw new ApiError(404, "Commission not found");
    if (!(NEXT[c.status] ?? []).includes(status)) throw new ApiError(400, `A ${c.status} commission cannot become ${status}.`);
    tx.update(ref, { status, ...(status === "paid" ? { paidAt: FieldValue.serverTimestamp(), paidAmount: c.amount } : {}), updatedAt: FieldValue.serverTimestamp() });
    tx.set(adminDb().collection("audit_logs").doc(), { actorUid: uid, action: `commission.${status}`, entity: "commission", entityId: id, createdAt: FieldValue.serverTimestamp() });
  });
}
