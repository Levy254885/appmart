import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import { getCategoriesWithProducts } from "@/services/catalog";

const LIMIT = 5000; // sitemap files may hold 50,000 URLs; raise this (or split sitemaps) for larger catalogues

async function publishedProducts(): Promise<Array<{ slug: string; updatedAt?: string }>> {
  try {
    const snap = await adminDb().collection("products").where("status", "==", "published").select("slug", "updatedAt").limit(LIMIT).get();
    return snap.docs.map((d) => ({ slug: String(d.get("slug")), updatedAt: toIso(d.get("updatedAt")) }));
  } catch (e) {
    console.error("[sitemap] products", e instanceof Error ? e.message : e);
    return []; // a database hiccup must never break the sitemap or the build
  }
}

export async function sitemapData() {
  const [products, categories] = await Promise.all([publishedProducts(), getCategoriesWithProducts()]);
  return { products, categories };
}
