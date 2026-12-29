import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import type { BundleRule } from "@/lib/pricing/bundles";
import { memo } from "@/lib/utils/memo";
import { toProduct } from "@/services/catalog";
import { withPromotions } from "@/services/promotions";

export const toBundleRule = (id: string, x: FirebaseFirestore.DocumentData): BundleRule => ({
  id, name: String(x.name ?? ""), items: Array.isArray(x.items) ? x.items : [], price: Number(x.price ?? 0), active: x.active !== false, startsAt: toIso(x.startsAt), endsAt: toIso(x.endsAt),
});

let ruleCache: { at: number; bundles: BundleRule[] } | null = null;
export const clearBundleCache = () => { ruleCache = null; };

export async function activeBundles(): Promise<BundleRule[]> {
  if (ruleCache && Date.now() - ruleCache.at < 30_000) return ruleCache.bundles;
  try {
    const snap = await adminDb().collection("bundles").where("active", "==", true).limit(100).get();
    const bundles = snap.docs.map((d) => toBundleRule(d.id, d.data()));
    ruleCache = { at: Date.now(), bundles };
    return bundles;
  } catch (err) {
    console.error("[bundles]", err instanceof Error ? err.message : err);
    return [];
  }
}

export interface BundleDisplay {
  id: string; name: string; price: number; regularPrice: number; currency: string;
  items: Array<{ productId: string; variationId?: string; qty: number; name: string; slug: string; image?: string; attributes?: Record<string, string> }>;
}

/** Customer-facing bundles. Hidden when any component is unpublished, out of stock or priced in another currency. */
export async function listBundleDisplays(onlyProductId?: string): Promise<BundleDisplay[]> {
  try { return await memo(`bundle-displays:${onlyProductId ?? "all"}`, 60_000, () => computeBundleDisplays(onlyProductId)); }
  catch (err) { console.error("[bundles]", err instanceof Error ? err.message : err); return []; }
}

async function computeBundleDisplays(onlyProductId?: string): Promise<BundleDisplay[]> {
  const now = new Date();
  const rules = (await activeBundles()).filter((b) => (!b.startsAt || new Date(b.startsAt) <= now) && (!b.endsAt || new Date(b.endsAt) > now) && (!onlyProductId || b.items.some((i) => i.productId === onlyProductId)));
  if (rules.length === 0) return [];
  const ids = Array.from(new Set(rules.flatMap((b) => b.items.map((i) => i.productId))));
  const docs = await adminDb().getAll(...ids.map((id) => adminDb().collection("products").doc(id)));
  const products = new Map((await withPromotions(docs.filter((d) => d.exists && d.data()!.status === "published").map((d) => toProduct(d.id, d.data()!)))).map((p) => [p.id, p]));

  const out: BundleDisplay[] = [];
  for (const b of rules) {
    const comps = b.items.map((i) => ({ i, p: products.get(i.productId) }));
    if (comps.some((c) => !c.p)) continue;
    const cur = comps[0]!.p!.currency;
    if (comps.some((c) => c.p!.currency !== cur)) continue;
    let ok = true;
    let cents = 0;
    const items = comps.map(({ i, p }) => {
      const vr = p!.variations?.find((v) => v.id === i.variationId);
      if ((p!.variations?.length ?? 0) > 0 && !vr) ok = false;
      if ((vr ? vr.stock : p!.stock) < i.qty) ok = false;
      cents += Math.round((vr?.price ?? p!.sellingPrice) * 100) * i.qty;
      return { productId: i.productId, variationId: i.variationId, qty: i.qty, name: p!.name, slug: p!.slug, image: p!.images[0]?.url, attributes: vr?.attributes };
    });
    if (ok && cents > Math.round(b.price * 100)) out.push({ id: b.id, name: b.name, price: b.price, regularPrice: cents / 100, currency: cur, items });
  }
  return out;
}
