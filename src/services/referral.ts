import "server-only";
import { randomBytes } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import { generateReferralCode, isReferralCode } from "@/lib/referral";
import type { ReferralConfigInput } from "@/lib/validation/phase8";
import { audit } from "@/services/admin/audit";

export type ReferralConfig = ReferralConfigInput;
export const DEFAULT_REFERRAL: ReferralConfig = { enabled: false, referredPercent: 10, referrerPercent: 10, rewardValidDays: 90 };

export async function getReferralConfig(): Promise<ReferralConfig> {
  const d = (await adminDb().collection("settings").doc("referral").get()).data();
  return d ? { enabled: Boolean(d.enabled), referredPercent: Number(d.referredPercent ?? 10), referrerPercent: Number(d.referrerPercent ?? 10), rewardValidDays: Number(d.rewardValidDays ?? 90) } : DEFAULT_REFERRAL;
}
export async function saveReferralConfig(i: ReferralConfig, uid: string) {
  await adminDb().collection("settings").doc("referral").set({ ...i, updatedAt: FieldValue.serverTimestamp() });
  await audit({ actorUid: uid, action: "settings.referral", entity: "settings", entityId: "referral" });
}

/** Each customer gets one permanent code. Uniqueness is enforced by creating the lookup document. */
export async function ensureReferralCode(uid: string): Promise<string> {
  const db = adminDb();
  const userRef = db.collection("users").doc(uid);
  const existing = (await userRef.get()).data()?.referralCode as string | undefined;
  if (existing && isReferralCode(existing)) return existing;
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = generateReferralCode(randomBytes(8));
    try {
      await db.collection("referral_codes").doc(code).create({ uid, createdAt: FieldValue.serverTimestamp() });
      await userRef.set({ referralCode: code }, { merge: true });
      return code;
    } catch (e) {
      if ((e as { code?: number }).code !== 6) throw e; // 6 = already exists: try another code
    }
  }
  throw new Error("Could not allocate a referral code");
}

export type Eligibility = { ok: true; referrerUid: string; percent: number; referrerPercent: number; rewardValidDays: number } | { ok: false; reason: string };

/** Referral discount: first paid order only, never your own code, one redemption per customer. */
export async function checkReferral(code: string, uid: string | undefined): Promise<Eligibility> {
  if (!uid) return { ok: false, reason: "Sign in to use a referral code." };
  const cfg = await getReferralConfig();
  if (!cfg.enabled || !isReferralCode(code)) return { ok: false, reason: "That code is not valid." };
  const db = adminDb();
  const owner = (await db.collection("referral_codes").doc(code).get()).data();
  if (!owner) return { ok: false, reason: "That code is not valid." };
  if (owner.uid === uid) return { ok: false, reason: "You cannot use your own referral code." };
  const [red, paid] = await Promise.all([
    db.collection("referral_redemptions").doc(uid).get(),
    db.collection("orders").where("customerId", "==", uid).where("paymentStatus", "==", "paid").limit(1).get(),
  ]);
  if (red.exists || !paid.empty) return { ok: false, reason: "Referral codes are for your first order only." };
  return { ok: true, referrerUid: owner.uid, percent: cfg.referredPercent, referrerPercent: cfg.referrerPercent, rewardValidDays: cfg.rewardValidDays };
}

export interface RewardView { code: string; percent: number; used: boolean; expiresAt?: string; active: boolean }
export async function listMyRewards(uid: string): Promise<RewardView[]> {
  const snap = await adminDb().collection("coupons").where("ownerUid", "==", uid).where("source", "==", "referral").get();
  return snap.docs.map((d) => { const x = d.data(); return { code: d.id, percent: x.value, used: (x.usedCount ?? 0) >= (x.maxUses ?? 1), expiresAt: toIso(x.expiresAt), active: x.active !== false }; });
}
