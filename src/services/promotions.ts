import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import { cached } from "@/lib/utils/cache";
import { bestPromotion, promoPrice, type PromoRule } from "@/lib/pricing/promotions";
import type { Product } from "@/types";

export const toPromoRule = (id: string, x: FirebaseFirestore.DocumentData): PromoRule => ({
  id, percent: Number(x.percent ?? 0), categoryIds: Array.isArray(x.categoryIds) ? x.categoryIds : [], startsAt: toIso(x.startsAt), endsAt: toIso(x.endsAt), active: x.active !== false,
});

export const clearPromotionCache = () => {}; // kept for callers: admin changes now refresh the shared cache via revalidateTag

/** Active category promotions (shared cache, refreshed instantly when an admin changes them). */
export async function activePromotions(): Promise<PromoRule[]> {
  try {
    return await cached(["promotions"], 30, async () => {
      const snap = await adminDb().collection("promotions").where("active", "==", true).limit(100).get();
      return snap.docs.map((d) => toPromoRule(d.id, d.data()));
    });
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
