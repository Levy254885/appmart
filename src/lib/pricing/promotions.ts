// Pure promotion maths (shared by storefront display, cart pricing and the order transaction).
export interface PromoRule { id: string; percent: number; categoryIds: string[]; startsAt?: string; endsAt?: string; active: boolean }

/** Percentage discount rounded to the nearest cent. */
export function promoPrice(base: number, percent: number): number {
  return Math.round((Math.round(base * 100) * (100 - percent)) / 100) / 100;
}

export function promotionApplies(p: PromoRule, cat: { categoryId?: string; subcategoryId?: string }, now = new Date()): boolean {
  if (!p.active) return false;
  if (p.startsAt && new Date(p.startsAt) > now) return false;
  if (p.endsAt && new Date(p.endsAt) <= now) return false;
  return p.categoryIds.some((id) => id === cat.categoryId || id === cat.subcategoryId);
}

/** The applicable promotion with the highest percentage (promotions do not stack). */
export function bestPromotion(promos: PromoRule[], cat: { categoryId?: string; subcategoryId?: string }, now = new Date()): { id: string; percent: number } | null {
  let best: { id: string; percent: number } | null = null;
  for (const p of promos) if (promotionApplies(p, cat, now) && (!best || p.percent > best.percent)) best = { id: p.id, percent: p.percent };
  return best;
}

export type PriceSource = "base" | "flash" | "promo";
/** Customers always get the single lowest price. On a tie the promotion wins so limited flash stock is not used up. */
export function pickPrice(base: number, flashPrice?: number, promo?: { id: string; percent: number } | null): { unit: number; source: PriceSource; promoId?: string } {
  const candidates: Array<{ unit: number; source: PriceSource; promoId?: string; rank: number }> = [{ unit: base, source: "base", rank: 2 }];
  if (flashPrice !== undefined && flashPrice < base) candidates.push({ unit: flashPrice, source: "flash", rank: 1 });
  if (promo) { const u = promoPrice(base, promo.percent); if (u < base) candidates.push({ unit: u, source: "promo", promoId: promo.id, rank: 0 }); }
  candidates.sort((a, b) => Math.round(a.unit * 100) - Math.round(b.unit * 100) || a.rank - b.rank);
  const { rank: _r, ...best } = candidates[0]!;
  return best;
}
