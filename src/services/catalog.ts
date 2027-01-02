import "server-only";
import type { DocumentData, Query } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { collectAttributeFacets, matchesAttribute, parseAttr } from "@/lib/search/attributes";
import { tokenize } from "@/lib/search/keywords";
import { cached } from "@/lib/utils/cache";
import { withPromotions } from "@/services/promotions";
import type { ListingParams, Sort } from "@/lib/validation/listing";
import type { Banner, Category, FlashSale, Product } from "@/types";

/**
 * Catalog data access. All business data comes from Firestore; nothing is hardcoded.
 * If Firestore is unreachable or not configured, reads return empty results so the
 * storefront renders its empty states instead of crashing.
 */

const WINDOW = 400; // max docs scanned per listing request (initial-release limit)
const PAGE_SIZE = 24;

function iso(v: unknown): string {
  const t = v as { toDate?: () => Date } | undefined;
  if (t && typeof t.toDate === "function") return t.toDate().toISOString();
  return typeof v === "string" ? v : new Date(0).toISOString();
}

export function toProduct(id: string, d: DocumentData): Product {
  // buyingPrice and supplierId are deliberately never copied to the public shape.
  return {
    id,
    name: d.name ?? "",
    slug: d.slug ?? id,
    description: d.description ?? "",
    shortDescription: d.shortDescription ?? "",
    categoryId: d.categoryId ?? "",
    subcategoryId: d.subcategoryId,
    sku: d.sku ?? "",
    sellingPrice: Number(d.sellingPrice ?? 0),
    compareAtPrice: d.compareAtPrice ? Number(d.compareAtPrice) : undefined,
    currency: d.currency ?? "USD",
    brand: d.brand,
    salesCount: Number(d.salesCount ?? 0),
    images: Array.isArray(d.images) ? [...d.images].sort((a, b) => a.order - b.order) : [],
    stock: Number(d.stock ?? 0),
    lowStockThreshold: Number(d.lowStockThreshold ?? 5),
    variations: d.variations,
    rating: Number(d.rating ?? 0),
    reviewCount: Number(d.reviewCount ?? 0),
    featured: Boolean(d.featured),
    bestSeller: Boolean(d.bestSeller),
    status: d.status ?? "draft",
    seoTitle: d.seoTitle,
    seoDescription: d.seoDescription,
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
  };
}

async function safe<T>(label: string, fallback: T, fn: () => Promise<T>, cache?: { key: string[]; seconds: number }): Promise<T> {
  try {
    return cache ? await cached(cache.key, cache.seconds, fn) : await fn();
  } catch (err) {
    console.error(`[catalog] ${label} failed:`, err instanceof Error ? err.message : err);
    return fallback;
  }
}

const published = () => adminDb().collection("products").where("status", "==", "published");

export const discountOf = (p: Product) =>
  p.compareAtPrice && p.compareAtPrice > p.sellingPrice
    ? (p.compareAtPrice - p.sellingPrice) / p.compareAtPrice
    : 0;

// ---------------------------------------------------------------- categories
export async function getCategories(): Promise<Category[]> {
  return safe("getCategories", [], async () => {
    const snap = await adminDb().collection("categories").orderBy("order").get();
    return snap.docs
      .filter((d) => d.data().active !== false)
      .map((d) => {
        const x = d.data();
        return { id: d.id, name: x.name, slug: x.slug, parentId: x.parentId, order: x.order ?? 0, image: x.image } as Category;
      })
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  }, { key: ["categories"], seconds: 120 });
}

/** Ids of categories and subcategories that currently hold at least one published product. */
export async function getActiveCategoryIds(): Promise<string[]> {
  return safe("getActiveCategoryIds", [], async () => {
    const snap = await adminDb().collection("products").where("status", "==", "published").select("categoryId", "subcategoryId").limit(5000).get();
    const ids = new Set<string>();
    for (const d of snap.docs) { const c = d.get("categoryId"); const s = d.get("subcategoryId"); if (c) ids.add(String(c)); if (s) ids.add(String(s)); }
    return Array.from(ids);
  }, { key: ["active-category-ids"], seconds: 60 });
}

/** Categories worth showing to shoppers: no dead ends for the hundreds of standard categories that are still empty. */
export async function getCategoriesWithProducts(): Promise<Category[]> {
  const [all, ids] = await Promise.all([getCategories(), getActiveCategoryIds()]);
  const used = new Set(ids);
  return all.filter((c) => used.has(c.id));
}

export async function getCategoryBySlug(slug: string) {
  const [all, ids] = await Promise.all([getCategories(), getActiveCategoryIds()]);
  const used = new Set(ids);
  const category = all.find((c) => c.slug === slug);
  if (!category) return null;
  return {
    category,
    parent: category.parentId ? all.find((c) => c.id === category.parentId) : undefined,
    children: all.filter((c) => c.parentId === category.id && used.has(c.id)),
  };
}

// -------------------------------------------------------------------- banners
export async function getBanners(): Promise<Banner[]> {
  return safe("getBanners", [], async () => {
    const snap = await adminDb().collection("banners").orderBy("order").get();
    const now = Date.now();
    return snap.docs
      .map((d) => ({ d, x: d.data() }))
      .filter(({ x }) => x.active !== false && x.desktop?.url && (!x.startsAt || x.startsAt.toMillis() <= now) && (!x.endsAt || x.endsAt.toMillis() > now))
      .map(({ d, x }) => ({ id: d.id, title: x.title ?? "", subtitle: x.subtitle, href: x.href ?? "/", desktop: x.desktop, mobile: x.mobile, order: x.order ?? 0 }));
  }, { key: ["banners"], seconds: 120 });
}

// ----------------------------------------------------------------- flash sale
export async function getActiveFlashSale(): Promise<FlashSale | null> {
  return safe<FlashSale | null>("getActiveFlashSale", null, async () => {
    const snap = await adminDb().collection("flash_sales").where("endsAt", ">", new Date()).orderBy("endsAt").limit(10).get();
    const doc = snap.docs.find((d) => d.data().active === true);
    if (!doc) return null;
    const sale = doc.data();
    const entries: Array<{ productId: string; salePrice: number; quantity: number; sold: number }> = sale.items ?? [];
    if (entries.length === 0) return null;

    const refs = entries.map((e) => adminDb().collection("products").doc(e.productId));
    const docs = await adminDb().getAll(...refs);
    const items = docs.flatMap((pd, i) => {
      const e = entries[i];
      if (!e || !pd.exists || pd.data()?.status !== "published") return [];
      const base = toProduct(pd.id, pd.data()!);
      return [
        {
          product: { ...base, sellingPrice: e.salePrice, compareAtPrice: base.compareAtPrice ?? base.sellingPrice },
          total: e.quantity,
          sold: e.sold,
        },
      ];
    });
    return items.length ? { id: doc.id, title: sale.title ?? "Flash sales", endsAt: iso(sale.endsAt), items } : null;
  }, { key: ["flash-sale"], seconds: 30 });
}

// ------------------------------------------------------------------ home rails
export type RailKind = "trending" | "bestSellers" | "newest" | "topDeals" | "frequentlyPurchased";

export async function getRail(kind: RailKind, limit = 12): Promise<Product[]> {
  return safe(`getRail(${kind})`, [], async () => {
    const col = adminDb().collection("products");
    // Each query uses a single field, so it works without any custom Firestore index. Status is checked in memory.
    let snap;
    if (kind === "trending") snap = await col.where("featured", "==", true).limit(150).get();
    else if (kind === "bestSellers") snap = await col.where("bestSeller", "==", true).limit(150).get();
    else if (kind === "frequentlyPurchased") snap = await col.where("orderCount", ">", 0).orderBy("orderCount", "desc").limit(limit * 4).get();
    else snap = await col.orderBy("createdAt", "desc").limit(kind === "topDeals" ? 300 : Math.max(limit * 5, 60)).get();

    let products = (await withPromotions(snap.docs.filter((d) => d.data().status === "published").map((d) => toProduct(d.id, d.data()))));
    if (kind === "trending") products.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    else if (kind === "bestSellers") products.sort((a, b) => (b.salesCount ?? 0) - (a.salesCount ?? 0));
    else if (kind === "topDeals") products = products.filter((p) => discountOf(p) > 0).sort((a, b) => discountOf(b) - discountOf(a));
    return products.slice(0, limit);
  }, { key: ["rail", kind, String(limit)], seconds: 60 });
}

// ---------------------------------------------------------------- single page
export async function getProductBySlug(slug: string): Promise<Product | null> {
  return safe<Product | null>("getProductBySlug", null, async () => {
    const snap = await published().where("slug", "==", slug).limit(1).get();
    const d = snap.docs[0];
    return d ? (await withPromotions([toProduct(d.id, d.data())]))[0]! : null;
  }, { key: ["product", slug], seconds: 60 });
}

export async function getProductsByIds(ids: string[]): Promise<Product[]> {
  if (ids.length === 0) return [];
  return safe("getProductsByIds", [], async () => {
    const refs = ids.slice(0, 100).map((id) => adminDb().collection("products").doc(id));
    const docs = await adminDb().getAll(...refs);
    return withPromotions(docs.filter((d) => d.exists && d.data()?.status === "published").map((d) => toProduct(d.id, d.data()!)));
  });
}

export async function getRelatedProducts(product: Product, limit = 12): Promise<Product[]> {
  return safe("getRelatedProducts", [], async () => {
    const snap = await adminDb().collection("products").where("categoryId", "==", product.categoryId).limit(limit * 4).get();
    return withPromotions(snap.docs.filter((d) => d.id !== product.id && d.data().status === "published").slice(0, limit).map((d) => toProduct(d.id, d.data())));
  }, { key: ["related", product.categoryId, product.id], seconds: 60 });
}

// -------------------------------------------------------------------- listing
export interface ListQuery extends ListingParams {
  categoryId?: string;
  subcategoryId?: string;
}

export interface ListResult {
  items: Product[];
  total: number;
  pages: number;
  page: number;
  brands: string[];
  attributes: Record<string, string[]>;
}

const SERVER_ORDER: Record<Sort, [string, "asc" | "desc"]> = {
  popularity: ["salesCount", "desc"],
  newest: ["createdAt", "desc"],
  "price-asc": ["sellingPrice", "asc"],
  "price-desc": ["sellingPrice", "desc"],
  rating: ["rating", "desc"],
  discount: ["createdAt", "desc"],
};

const SORTERS: Record<Sort, (a: Product, b: Product) => number> = {
  popularity: (a, b) => (b.salesCount ?? 0) - (a.salesCount ?? 0),
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  "price-asc": (a, b) => a.sellingPrice - b.sellingPrice,
  "price-desc": (a, b) => b.sellingPrice - a.sellingPrice,
  rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
  discount: (a, b) => discountOf(b) - discountOf(a),
};

/**
 * Firestore handles status, category and (when there is no text query) the primary sort.
 * Price, rating, stock, sale and brand filters are applied in memory over a window of
 * up to WINDOW documents. This is the "initial release" search; swap the implementation
 * behind this function for Algolia/Typesense/Meilisearch when the catalogue outgrows it.
 */
export async function listProducts(query: ListQuery): Promise<ListResult> {
  const empty: ListResult = { items: [], total: 0, pages: 0, page: query.page, brands: [], attributes: {} };
  // Free-text searches are not cached (unbounded variety); category and "all products" pages are.
  if (query.q) return safe("listProducts", empty, () => runListing(query));
  return safe("listProducts", empty, () => cached(["list", JSON.stringify(query)], 60, () => runListing(query)));
}

async function runListing(query: ListQuery): Promise<ListResult> {
  // No composite indexes needed: Firestore does one equality (category / keyword) OR one ordering; the rest is done here.
  let q: Query = adminDb().collection("products");
  const tokens = tokenize(query.q);
  if (query.subcategoryId) q = q.where("subcategoryId", "==", query.subcategoryId);
  else if (query.categoryId) q = q.where("categoryId", "==", query.categoryId);
  if (tokens[0]) q = q.where("searchKeywords", "array-contains", tokens[0]);
  if (!query.subcategoryId && !query.categoryId && !tokens[0]) {
    const [field, dir] = SERVER_ORDER[query.sort];
    q = q.orderBy(field, dir);
  }

  const snap = await q.limit(WINDOW).get();
  let items = await withPromotions(snap.docs.filter((d) => d.data().status === "published").map((d) => toProduct(d.id, d.data())));

  // Remaining tokens must also appear in the name/brand/description.
  for (const t of tokens.slice(1)) items = items.filter((p) => `${p.name} ${p.brand ?? ""} ${p.shortDescription}`.toLowerCase().includes(t));

  const brands = Array.from(new Set(items.map((p) => p.brand).filter((b): b is string => Boolean(b)))).sort();
  const attributes = collectAttributeFacets(items);
  const attr = parseAttr(query.attr);

  items = items.filter(
    (p) =>
      (!attr || matchesAttribute(p.variations, attr)) &&
      (query.min === undefined || p.sellingPrice >= query.min) &&
      (query.max === undefined || p.sellingPrice <= query.max) &&
      (query.rating === undefined || p.rating >= query.rating) &&
      (!query.stock || p.stock > 0) &&
      (!query.sale || discountOf(p) > 0) &&
      (!query.brand || p.brand === query.brand),
  );
  items.sort(SORTERS[query.sort]);

  const total = items.length;
  const pages = Math.ceil(total / PAGE_SIZE);
  const start = (query.page - 1) * PAGE_SIZE;
  return { items: items.slice(start, start + PAGE_SIZE), total, pages, page: query.page, brands, attributes };
}
