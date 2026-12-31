import "server-only";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import { applyBundles, type BundleApplied } from "@/lib/pricing/bundles";
import { bestPromotion, pickPrice } from "@/lib/pricing/promotions";
import { evaluateCoupon, type CouponRule } from "@/lib/pricing/totals";
import { isReferralCode } from "@/lib/referral";
import { ApiError } from "@/lib/utils/errors";
import type { CartItemInput } from "@/lib/validation/checkout";
import { activeBundles } from "@/services/bundles";
import { activePromotions } from "@/services/promotions";
import { checkReferral } from "@/services/referral";

export interface PricedLine {
  key: string;
  productId: string;
  variationId?: string;
  name: string;
  slug: string;
  sku: string;
  image?: string;
  attributes?: Record<string, string>;
  unitPrice: number;
  compareAt?: number;
  qty: number; // quantity that can actually be bought right now
  requestedQty: number;
  stock: number;
  currency: string;
  supplierId?: string;
  flashSaleId?: string;
  promoId?: string;
  issue?: string;
}

export interface PricedCart {
  lines: PricedLine[];
  removedKeys: string[]; // cart entries that no longer exist or are invalid
  currency: string | null;
  subtotal: number;
  bundles: BundleApplied[];
  bundleDiscount: number;
  couponDiscount: number;
  discount: number; // bundleDiscount + couponDiscount: what computeTotals subtracts
  freeShipping: boolean;
  coupon?: { code: string; ok: boolean; reason?: string; kind: "coupon" | "referral" };
  referral?: { code: string; referrerUid: string; percent: number; referrerPercent: number; rewardValidDays: number };
}

const cents = (n: number) => Math.round(n * 100);
const lineKey = (productId: string, variationId?: string) => `${productId}:${variationId ?? ""}`;

export function mergeItems(items: CartItemInput[]): CartItemInput[] {
  const map = new Map<string, CartItemInput>();
  for (const it of items) {
    const k = lineKey(it.productId, it.variationId);
    const prev = map.get(k);
    map.set(k, { ...it, qty: Math.min(99, (prev?.qty ?? 0) + it.qty) });
  }
  return Array.from(map.values());
}

export async function activeFlashSale() {
  const snap = await adminDb().collection("flash_sales").where("endsAt", ">", Timestamp.now()).orderBy("endsAt").limit(10).get();
  const doc = snap.docs.find((d) => d.data().active === true);
  if (!doc) return null;
  const items = new Map<string, { salePrice: number; remaining: number }>();
  for (const it of (doc.data().items ?? []) as Array<{ productId: string; salePrice: number; quantity: number; sold: number }>) {
    items.set(it.productId, { salePrice: it.salePrice, remaining: Math.max(0, it.quantity - it.sold) });
  }
  return { id: doc.id, items };
}

export function couponRule(x: FirebaseFirestore.DocumentData): CouponRule {
  return { type: x.type, value: x.value ?? 0, currency: x.currency, minSubtotal: x.minSubtotal, maxUses: x.maxUses, usedCount: x.usedCount ?? 0, startsAt: toIso(x.startsAt), expiresAt: toIso(x.expiresAt), active: x.active !== false };
}

/**
 * Prices a cart from Firestore. Nothing the browser sends except ids and quantities is trusted.
 * Order of discounts: per-item price (flash sale or category promotion, whichever is lowest), then bundles,
 * then one coupon or referral code on what is left.
 */
export async function priceCart(rawItems: CartItemInput[], couponCode?: string, uid?: string): Promise<PricedCart> {
  const db = adminDb();
  const items = mergeItems(rawItems);
  const empty: PricedCart = { lines: [], removedKeys: [], currency: null, subtotal: 0, bundles: [], bundleDiscount: 0, couponDiscount: 0, discount: 0, freeShipping: false };
  if (items.length === 0) return empty;

  const ids = Array.from(new Set(items.map((i) => i.productId)));
  const docs = await db.getAll(...ids.map((id) => db.collection("products").doc(id)));
  const products = new Map(docs.filter((d) => d.exists).map((d) => [d.id, d.data()!]));
  // Optional offers must never stop a customer from opening their cart: if one lookup fails, price without it.
  const [flash, promos, bundleRules] = await Promise.all([activeFlashSale().catch((e) => { console.error("[cart] flash sale lookup failed:", e instanceof Error ? e.message : e); return null; }), activePromotions(), activeBundles()]);
  const flashLeft = new Map(Array.from(flash?.items ?? []).map(([k, v]) => [k, v.remaining]));
  const now = new Date();

  const lines: PricedLine[] = [];
  const removedKeys: string[] = [];

  for (const it of items) {
    const key = lineKey(it.productId, it.variationId);
    const p = products.get(it.productId);
    if (!p || p.status !== "published") { removedKeys.push(key); continue; }
    const variations = (p.variations ?? []) as Array<{ id: string; sku: string; price?: number; stock: number; attributes: Record<string, string> }>;
    const vr = variations.find((v) => v.id === it.variationId);
    if ((variations.length && !vr) || (!variations.length && it.variationId)) { removedKeys.push(key); continue; }

    const base = Number(vr?.price ?? p.sellingPrice);
    const stock = Number(vr ? vr.stock : p.stock);
    let qty = Math.min(it.qty, Math.max(0, stock));
    let issue = stock <= 0 ? "Out of stock" : qty < it.qty ? `Only ${stock} available` : undefined;

    const fs = flash?.items.get(it.productId);
    const left = flashLeft.get(it.productId) ?? 0;
    const flashCandidate = flash && fs && left > 0 && qty > 0 && fs.salePrice < base ? fs.salePrice : undefined;
    const pick = pickPrice(base, flashCandidate, bestPromotion(promos, { categoryId: p.categoryId, subcategoryId: p.subcategoryId }, now));

    let flashSaleId: string | undefined;
    if (pick.source === "flash") {
      const used = Math.min(qty, left);
      if (used < qty) { qty = used; issue = `Only ${used} left at the sale price`; }
      flashLeft.set(it.productId, left - used);
      flashSaleId = flash!.id;
    }

    lines.push({
      key, productId: it.productId, variationId: it.variationId, name: String(p.name), slug: String(p.slug), sku: String(vr?.sku ?? p.sku),
      image: (p.images as Array<{ url: string; isPrimary?: boolean }> | undefined)?.find((i) => i.isPrimary)?.url ?? p.images?.[0]?.url,
      attributes: vr?.attributes, unitPrice: pick.unit, compareAt: p.compareAtPrice ?? (pick.source !== "base" ? base : undefined), qty, requestedQty: it.qty, stock,
      currency: String(p.currency), supplierId: p.supplierId, flashSaleId, promoId: pick.promoId, issue,
    });
  }

  const active = lines.filter((l) => l.qty > 0);
  const currencies = Array.from(new Set(active.map((l) => l.currency)));
  if (currencies.length > 1) throw new ApiError(400, "Your cart has items priced in different currencies. Please check out separately.");
  const currency = currencies[0] ?? null;
  const subtotalCents = active.reduce((n, l) => n + cents(l.unitPrice) * l.qty, 0);
  const subtotal = subtotalCents / 100;

  const b = applyBundles(active.map((l) => ({ key: l.key, productId: l.productId, variationId: l.variationId, unitPrice: l.unitPrice, qty: l.qty })), bundleRules, now);
  const netCents = subtotalCents - cents(b.discount);
  const net = netCents / 100;

  let couponDiscount = 0;
  let freeShipping = false;
  let coupon: PricedCart["coupon"];
  let referral: PricedCart["referral"];
  if (couponCode && currency) {
    if (isReferralCode(couponCode)) {
      const r = await checkReferral(couponCode, uid);
      if (!r.ok) coupon = { code: couponCode, ok: false, reason: r.reason, kind: "referral" };
      else {
        couponDiscount = Math.floor((netCents * r.percent) / 100) / 100;
        coupon = { code: couponCode, ok: true, kind: "referral" };
        referral = { code: couponCode, referrerUid: r.referrerUid, percent: r.percent, referrerPercent: r.referrerPercent, rewardValidDays: r.rewardValidDays };
      }
    } else {
      const snap = await db.collection("coupons").doc(couponCode).get();
      const data = snap.data();
      if (!data) coupon = { code: couponCode, ok: false, reason: "That coupon code is not valid.", kind: "coupon" };
      else if (data.ownerUid && data.ownerUid !== uid) coupon = { code: couponCode, ok: false, reason: uid ? "This coupon belongs to another account." : "Sign in to use this coupon.", kind: "coupon" };
      else {
        const r = evaluateCoupon(couponRule(data), net, currency);
        coupon = r.ok ? { code: couponCode, ok: true, kind: "coupon" } : { code: couponCode, ok: false, reason: r.reason, kind: "coupon" };
        if (r.ok) { couponDiscount = r.discount; freeShipping = r.freeShipping; }
      }
    }
  }
  const discount = (cents(b.discount) + cents(couponDiscount)) / 100;
  return { lines, removedKeys, currency, subtotal, bundles: b.applied, bundleDiscount: b.discount, couponDiscount, discount, freeShipping, coupon, referral };
}
