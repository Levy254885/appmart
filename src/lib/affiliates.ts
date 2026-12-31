const cents = (n: number) => Math.round(n * 100);

/** Commission on the merchandise value after discounts (shipping and tax excluded), rounded down to the cent. */
export function commissionAmount(base: number, percent: number): number {
  return Math.max(0, Math.floor((cents(base) * percent) / 100)) / 100;
}

/** After a refund the commission shrinks in proportion to the refunded share of the order. */
export function commissionAfterRefund(amount: number, orderTotal: number, refundedTotal: number): number {
  if (orderTotal <= 0) return 0;
  const keep = Math.max(0, 1 - refundedTotal / orderTotal);
  return Math.floor(cents(amount) * keep) / 100;
}

export const AFFILIATE_CODE_PATTERN = /^[A-Za-z0-9_-]{3,32}$/;
export const ATTRIBUTION_DAYS = 30;
export const isAttributionFresh = (atMs: number, nowMs: number, days = ATTRIBUTION_DAYS) => nowMs - atMs >= 0 && nowMs - atMs <= days * 86_400_000;
