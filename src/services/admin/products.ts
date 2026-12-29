import "server-only";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { cloudImagePrefix, deleteImage } from "@/lib/cloudinary/server";
import { buildSearchKeywords } from "@/lib/search/keywords";
import { ApiError } from "@/lib/utils/errors";
import type { ProductInput } from "@/lib/validation/product";
import { toProduct } from "@/services/catalog";
import { auditInTx } from "@/services/admin/audit";
import type { AdminProduct } from "@/types/admin";

const col = () => adminDb().collection("products");
const OPTIONAL = ["subcategoryId", "brand", "compareAtPrice", "supplierId", "seoTitle", "seoDescription"] as const;

function toAdminProduct(id: string, d: DocumentData): AdminProduct {
  return { ...toProduct(id, d), buyingPrice: Number(d.buyingPrice ?? 0), supplierId: d.supplierId };
}

export async function listAdminProducts(): Promise<AdminProduct[]> {
  const snap = await col().orderBy("updatedAt", "desc").limit(200).get();
  return snap.docs.map((d) => toAdminProduct(d.id, d.data()));
}

export async function getAdminProduct(id: string): Promise<AdminProduct | null> {
  const d = await col().doc(id).get();
  return d.exists ? toAdminProduct(d.id, d.data()!) : null;
}

async function buildDoc(input: ProductInput) {
  const cat = await adminDb().collection("categories").doc(input.categoryId).get();
  if (!cat.exists) throw new ApiError(400, "Category does not exist");
  if (input.subcategoryId) {
    const sub = await adminDb().collection("categories").doc(input.subcategoryId).get();
    if (!sub.exists || sub.data()?.parentId !== input.categoryId) throw new ApiError(400, "Subcategory does not belong to the category");
  }
  if (input.supplierId) {
    const sup = await adminDb().collection("suppliers").doc(input.supplierId).get();
    if (!sup.exists) throw new ApiError(400, "Supplier does not exist");
  }
  const prefix = cloudImagePrefix();
  if (input.images.some((i) => !i.url.startsWith(prefix))) throw new ApiError(400, "Images must come from this store's Cloudinary account");

  const images = input.images.map((img, i) => ({ ...img, order: i }));
  // With variations, total stock is derived from them so the two can never disagree.
  const stock = input.variations.length ? input.variations.reduce((n, v) => n + v.stock, 0) : input.stock;
  return {
    name: input.name,
    slug: input.slug,
    description: input.description,
    shortDescription: input.shortDescription,
    categoryId: input.categoryId,
    sku: input.sku,
    buyingPrice: input.buyingPrice,
    sellingPrice: input.sellingPrice,
    currency: input.currency,
    images,
    stock,
    lowStockThreshold: input.lowStockThreshold,
    variations: input.variations,
    featured: input.featured,
    bestSeller: input.bestSeller,
    status: input.status,
    searchKeywords: buildSearchKeywords(input.name, input.brand, input.sku, cat.data()?.name),
    ...(input.subcategoryId ? { subcategoryId: input.subcategoryId } : {}),
    ...(input.brand ? { brand: input.brand } : {}),
    ...(input.compareAtPrice !== undefined ? { compareAtPrice: input.compareAtPrice } : {}),
    ...(input.supplierId ? { supplierId: input.supplierId } : {}),
    ...(input.seoTitle ? { seoTitle: input.seoTitle } : {}),
    ...(input.seoDescription ? { seoDescription: input.seoDescription } : {}),
  };
}

export async function createProduct(input: ProductInput, actorUid: string): Promise<{ id: string }> {
  const doc = await buildDoc(input);
  const ref = col().doc();
  await adminDb().runTransaction(async (tx) => {
    const [slugClash, skuClash] = await Promise.all([
      tx.get(col().where("slug", "==", doc.slug).limit(1)),
      tx.get(col().where("sku", "==", doc.sku).limit(1)),
    ]);
    if (!slugClash.empty) throw new ApiError(409, "Another product already uses this slug");
    if (!skuClash.empty) throw new ApiError(409, "Another product already uses this SKU");

    tx.set(ref, {
      ...doc,
      rating: 0,
      reviewCount: 0,
      salesCount: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (doc.stock > 0) {
      tx.set(adminDb().collection("inventory_logs").doc(), {
        productId: ref.id, delta: doc.stock, before: 0, after: doc.stock, reason: "initial_stock", actorUid, createdAt: FieldValue.serverTimestamp(),
      });
    }
    auditInTx(tx, { actorUid, action: "product.create", entity: "product", entityId: ref.id, summary: doc.name });
  });
  return { id: ref.id };
}

export async function updateProduct(id: string, input: ProductInput, actorUid: string): Promise<void> {
  const doc = await buildDoc(input);
  let removed: string[] = [];

  await adminDb().runTransaction(async (tx) => {
    const ref = col().doc(id);
    const [current, slugClash, skuClash] = await Promise.all([
      tx.get(ref),
      tx.get(col().where("slug", "==", doc.slug).limit(2)),
      tx.get(col().where("sku", "==", doc.sku).limit(2)),
    ]);
    if (!current.exists) throw new ApiError(404, "Product not found");
    if (slugClash.docs.some((d) => d.id !== id)) throw new ApiError(409, "Another product already uses this slug");
    if (skuClash.docs.some((d) => d.id !== id)) throw new ApiError(409, "Another product already uses this SKU");

    const old = current.data()!;
    const before = Number(old.stock ?? 0);
    const patch: Record<string, unknown> = { ...doc, updatedAt: FieldValue.serverTimestamp() };
    for (const k of OPTIONAL) if (!(k in doc)) patch[k] = FieldValue.delete();
    tx.update(ref, patch);

    if (before !== doc.stock) {
      tx.set(adminDb().collection("inventory_logs").doc(), {
        productId: id, delta: doc.stock - before, before, after: doc.stock, reason: "admin_edit", actorUid, createdAt: FieldValue.serverTimestamp(),
      });
    }
    auditInTx(tx, { actorUid, action: "product.update", entity: "product", entityId: id, summary: doc.name });

    const keep = new Set(doc.images.map((i) => i.publicId));
    removed = ((old.images ?? []) as Array<{ publicId: string }>).map((i) => i.publicId).filter((p) => !keep.has(p));
  });

  await purgeImages(removed);
}

export async function deleteProduct(id: string, actorUid: string): Promise<void> {
  let publicIds: string[] = [];
  await adminDb().runTransaction(async (tx) => {
    const ref = col().doc(id);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "Product not found");
    publicIds = ((snap.data()!.images ?? []) as Array<{ publicId: string }>).map((i) => i.publicId);
    tx.delete(ref);
    auditInTx(tx, { actorUid, action: "product.delete", entity: "product", entityId: id, summary: String(snap.data()!.name ?? "") });
  });
  await purgeImages(publicIds);
}

/** Best effort: a Cloudinary failure must not undo a committed product change. */
async function purgeImages(publicIds: string[]) {
  await Promise.all(
    publicIds.map((p) =>
      deleteImage(p).catch((err) => console.error("[cloudinary] cleanup failed for", p, err instanceof Error ? err.message : err)),
    ),
  );
}
