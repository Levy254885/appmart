// Integer-cent helpers are inlined so this file stays dependency-free (shared by server and browser).
const toCents = (n: number) => Math.round(n * 100);
const fromCents = (c: number) => c / 100;

export interface CouponRule {
  type: "percent" | "fixed" | "free_shipping";
  value: number;
  currency?: string;
  minSubtotal?: number;
  maxUses?: number;
  usedCount: number;
  startsAt?: string;
  expiresAt?: string;
  active: boolean;
}

export type CouponResult = { ok: true; discount: number; freeShipping: boolean } | { ok: false; reason: string };

/** Pure coupon check. `discount` is in major units and never exceeds the subtotal. */
export function evaluateCoupon(rule: CouponRule, subtotal: number, currency: string, now = new Date()): CouponResult {
  if (!rule.active) return { ok: false, reason: "This coupon is not active." };
  if (rule.startsAt && new Date(rule.startsAt) > now) return { ok: false, reason: "This coupon is not valid yet." };
  if (rule.expiresAt && new Date(rule.expiresAt) <= now) return { ok: false, reason: "This coupon has expired." };
  if (rule.maxUses !== undefined && rule.usedCount >= rule.maxUses) return { ok: false, reason: "This coupon has been fully redeemed." };
  if (rule.minSubtotal !== undefined && subtotal < rule.minSubtotal) return { ok: false, reason: `Spend at least ${rule.minSubtotal} to use this coupon.` };

  const sub = toCents(subtotal);
  if (rule.type === "free_shipping") return { ok: true, discount: 0, freeShipping: true };
  if (rule.type === "percent") return { ok: true, discount: fromCents(Math.min(sub, Math.floor((sub * rule.value) / 100))), freeShipping: false };
  if (rule.currency && rule.currency !== currency) return { ok: false, reason: "This coupon is not valid for this currency." };
  return { ok: true, discount: fromCents(Math.min(sub, toCents(rule.value))), freeShipping: false };
}

export interface Totals { subtotal: number; discount: number; shipping: number; total: number }

export function computeTotals(lines: Array<{ unitPrice: number; qty: number }>, discount: number, shippingFee: number, freeShipping = false): Totals {
  const sub = lines.reduce((n, l) => n + toCents(l.unitPrice) * l.qty, 0);
  const disc = Math.min(sub, toCents(discount));
  const ship = freeShipping ? 0 : toCents(shippingFee);
  return { subtotal: fromCents(sub), discount: fromCents(disc), shipping: fromCents(ship), total: fromCents(sub - disc + ship) };
}
