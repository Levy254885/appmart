const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid misreading
export const REFERRAL_PATTERN = /^REF-[A-HJ-NP-Z2-9]{8}$/;

/** Builds a referral code from 8 random bytes (injected so this stays pure and testable). */
export function generateReferralCode(bytes: ArrayLike<number>): string {
  let s = "";
  for (let i = 0; i < 8; i++) s += ALPHABET[(bytes[i] ?? 0) % ALPHABET.length];
  return `REF-${s}`;
}
export const isReferralCode = (s: string) => REFERRAL_PATTERN.test(s);
