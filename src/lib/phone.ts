/** WhatsApp needs international format. Accepts "+254 712 345 678" style input; returns digits only, or null. */
export function normalizeE164(raw: string | undefined | null): string | null {
  if (!raw || !raw.trim().startsWith("+")) return null;
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}
