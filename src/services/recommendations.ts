import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import type { Product } from "@/types";
import { getProductsByIds, getRail, toProduct } from "@/services/catalog";
import { withPromotions } from "@/services/promotions";

/**
 * "Recommended for you": best-selling products from the categories a customer actually bought from or saved,
 * minus what they already bought. Everyone else (and anyone with no history) gets featured / best sellers.
 */
export async function getRecommended(uid: string | undefined, limit = 12): Promise<Product[]> {
  const db = adminDb();
  const bought = new Set<string>();
  const seeds: string[] = [];
  if (uid) {
    const [orders, wish] = await Promise.all([
      db.collection("orders").where("customerId", "==", uid).orderBy("createdAt", "desc").limit(10).get(),
      db.collection("wishlists").doc(uid).get(),
    ]);
    for (const o of orders.docs) {
      if (o.data().paymentStatus !== "paid") continue;
      for (const i of (o.data().items ?? []) as Array<{ productId: string }>) { bought.add(i.productId); seeds.push(i.productId); }
    }
    for (const id of (wish.data()?.productIds ?? []) as string[]) seeds.push(id);
  }

  let picked: Product[] = [];
  if (seeds.length) {
    const seedProducts = await getProductsByIds(Array.from(new Set(seeds)).slice(0, 40));
    const freq = new Map<string, number>();
    for (const p of seedProducts) freq.set(p.categoryId, (freq.get(p.categoryId) ?? 0) + 1);
    const top = Array.from(freq).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => c);
    if (top.length) {
      const snap = await db.collection("products").where("status", "==", "published").where("categoryId", "in", top).orderBy("salesCount", "desc").limit(limit * 3).get();
      picked = (await withPromotions(snap.docs.map((d) => toProduct(d.id, d.data())))).filter((p) => !bought.has(p.id));
    }
  }
  if (picked.length < limit) {
    const have = new Set(picked.map((p) => p.id));
    const fill = [...(await getRail("trending", limit)), ...(await getRail("bestSellers", limit))].filter((p) => !have.has(p.id) && !bought.has(p.id));
    for (const p of fill) { if (!have.has(p.id)) { picked.push(p); have.add(p.id); } }
  }
  return picked.slice(0, limit);
}
