"use client";
import { AFFILIATE_CODE_PATTERN, isAttributionFresh } from "@/lib/affiliates";
import { isReferralCode } from "@/lib/referral";

const REF = "ref-v1";
const AFF = "aff-v1";

function read(key: string, valid: (c: string) => boolean): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null") as { code?: string; at?: number } | null;
    return v?.code && typeof v.at === "number" && valid(v.code) && isAttributionFresh(v.at, Date.now()) ? v.code : null;
  } catch { return null; }
}
export const getReferral = () => read(REF, isReferralCode);
export const getAffiliate = () => read(AFF, (c) => AFFILIATE_CODE_PATTERN.test(c));

/** Remembers ?ref= (referral) and ?aff= (affiliate) for 30 days. Codes are validated before they are stored. */
export function captureAttribution(search: string) {
  const q = new URLSearchParams(search);
  const ref = q.get("ref")?.trim().toUpperCase();
  const aff = q.get("aff")?.trim().toUpperCase();
  try {
    if (ref && isReferralCode(ref)) localStorage.setItem(REF, JSON.stringify({ code: ref, at: Date.now() }));
    if (aff && AFFILIATE_CODE_PATTERN.test(aff)) localStorage.setItem(AFF, JSON.stringify({ code: aff, at: Date.now() }));
  } catch { /* storage unavailable */ }
}
