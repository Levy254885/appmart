import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import { bestPromotion, promoPrice, type PromoRule } from "@/lib/pricing/promotions";
import type { Product } from "@/types";

export const toPromoRule = (id: string, x: FirebaseFirestore.DocumentData): PromoRule => ({
  id, percent: Number(x.percent ?? 0), categoryIds: Array.isArray(x.categoryIds) ? x.categoryIds : [], startsAt: toIso(x.startsAt), endsAt: toIso(x.endsAt), active: x.active !== false,
});

let memo: { at: number; promos: PromoRule[] } | null = null;
export const clearPromotionCache = () => { memo = null; };

/** Active category promotions, cached for 30 seconds per server instance to avoid a read on every product list. */
export async function activePromotions(): Promise<PromoRule[]> {
  if (memo && Date.now() - memo.at < 30_000) return memo.promos;
  try {
    const snap = await adminDb().collection("promotions").where("active", "==", true).limit(100).get();
    const promos = snap.docs.map((d) => toPromoRule(d.id, d.data()));
    memo = { at: Date.now(), promos };
    return promos;
  } catch (err) {
    console.error("[promotions]", err instanceof Error ? err.message : err);
    return [];
  }
}

/** Applies the best category promotion to what customers see, so lists, filters and sorting match the cart. */
export async function withPromotions<T extends Product>(products: T[]): Promise<T[]> {
  const promos = await activePromotions();
  if (promos.length === 0 || products.length === 0) return products;
  const now = new Date();
  return products.map((p) => {
    const best = bestPromotion(promos, { categoryId: p.categoryId, subcategoryId: p.subcategoryId }, now);
    if (!best) return p;
    const unit = promoPrice(p.sellingPrice, best.percent);
    if (unit >= p.sellingPrice) return p;
    return {
      ...p,
      sellingPrice: unit,
      compareAtPrice: Math.max(p.compareAtPrice ?? 0, p.sellingPrice),
      variations: p.variations?.map((v) => (v.price !== undefined ? { ...v, price: promoPrice(v.price, best.percent) } : v)),
    };
  });
}
