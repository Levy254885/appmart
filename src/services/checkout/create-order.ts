import "server-only";
import { randomBytes } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { siteConfig } from "@/config/site";
import { adminDb } from "@/lib/firebase/admin";
import { deepClean } from "@/lib/firebase/serialize";
import { toPaystackAmount } from "@/lib/payments/money";
import { initializeTransaction } from "@/lib/paystack/client";
import { adjustStock, stockPatch, type StockWork } from "@/lib/orders/stock";
import { formatOrderNumber } from "@/lib/orders/status";
import { applyBundles } from "@/lib/pricing/bundles";
import { promoPrice, promotionApplies } from "@/lib/pricing/promotions";
import { computeTotals, evaluateCoupon } from "@/lib/pricing/totals";
import { availableMethods } from "@/lib/shipping/select";
import { ApiError } from "@/lib/utils/errors";
import type { CheckoutInput } from "@/lib/validation/checkout";
import { findActiveAffiliate } from "@/services/admin/affiliates";
import { toBundleRule } from "@/services/bundles";
import { getPaymentConfig, loadShippingMethods } from "@/services/checkout/config";
import { couponRule, priceCart } from "@/services/checkout/price-cart";
import { releaseOrder } from "@/services/checkout/release-order";
import { toPromoRule } from "@/services/promotions";

const RESERVATION_MINUTES = 60;
const cents = (n: number) => Math.round(n * 100);

export interface CreatedOrder { orderId: string; orderNumber: string; authorizationUrl: string }

async function replay(orderId: string): Promise<CreatedOrder> {
  const o = (await adminDb().collection("orders").doc(orderId).get()).data();
  if (!o || o.paymentStatus !== "pending" || !o.paymentUrl) throw new ApiError(409, "This checkout was already processed. Check your orders.");
  return { orderId, orderNumber: o.orderNumber, authorizationUrl: o.paymentUrl };
}

/**
 * Re-prices the cart on the server, then in ONE transaction re-verifies every price, promotion, bundle, coupon and
 * referral against fresh data, reserves stock/flash-sale units/coupon use, and writes the order as pending_payment.
 * The order is NOT paid until a server-side verification with Paystack succeeds.
 */
export async function createOrder(input: CheckoutInput, user: { uid: string; email: string }): Promise<CreatedOrder> {
  const db = adminDb();
  const idemId = `${user.uid}_${input.idempotencyKey}`;
  const prior = await db.collection("checkout_keys").doc(idemId).get();
  if (prior.exists) return replay(prior.data()!.orderId);

  const cart = await priceCart(input.items, input.couponCode, user.uid);
  const lines = cart.lines;
  if (!cart.currency || lines.length === 0) throw new ApiError(400, "Your cart is empty.");
  if (lines.some((l) => l.qty <= 0 || l.qty < l.requestedQty)) throw new ApiError(409, "Some items changed. Review your cart and try again.");
  if (cart.coupon && !cart.coupon.ok) throw new ApiError(400, cart.coupon.reason ?? "Invalid coupon.");
  const currency = cart.currency;

  const cfg = await getPaymentConfig();
  if (!cfg.currencies.includes(currency)) throw new ApiError(400, `Payments in ${currency} are not available.`);
  if (!cfg.methods[input.paymentMethod]) throw new ApiError(400, "That payment method is not available.");

  const options = availableMethods(await loadShippingMethods(input.shipping.country), input.shipping.country, input.shipping.region, currency, cart.subtotal);
  const chosen = options.find((o) => o.id === input.shippingMethodId);
  if (!chosen) throw new ApiError(400, "Delivery to that address is not available with the selected method.");

  // Affiliate attribution never blocks a purchase: unknown/inactive codes and self-referrals are ignored.
  let affiliate: { id: string; code: string; percent: number } | null = null;
  if (input.affiliateCode) {
    const a = await findActiveAffiliate(input.affiliateCode).catch(() => null);
    const ownerUid = a ? (await db.collection("affiliates").doc(a.id).get()).data()?.userUid : undefined;
    if (a && ownerUid !== user.uid) affiliate = a;
  }

  const totals = computeTotals(lines, cart.discount, chosen.fee, cart.freeShipping);
  const now = new Date();
  const year = now.getUTCFullYear();
  const reference = `ORD-${randomBytes(10).toString("hex")}`;
  const orderRef = db.collection("orders").doc();
  const productIds = Array.from(new Set(lines.map((l) => l.productId)));
  const flashId = lines.find((l) => l.flashSaleId)?.flashSaleId;
  const promoIds = Array.from(new Set(lines.map((l) => l.promoId).filter((x): x is string => Boolean(x))));
  const netBase = (cents(cart.subtotal) - cents(cart.bundleDiscount)) / 100;

  const { orderNumber } = await db.runTransaction(async (tx) => {
    const keyRef = db.collection("checkout_keys").doc(idemId);
    const counterRef = db.collection("counters").doc(`orders-${year}`);
    const couponRef = cart.coupon?.ok && cart.coupon.kind === "coupon" ? db.collection("coupons").doc(cart.coupon.code) : null;
    const ref = cart.referral;
    const redRef = db.collection("referral_redemptions").doc(user.uid);

    // ---- all reads first ----
    const [keySnap, counterSnap, ...prodSnaps] = await Promise.all([tx.get(keyRef), tx.get(counterRef), ...productIds.map((id) => tx.get(db.collection("products").doc(id)))]);
    const flashSnap = flashId ? await tx.get(db.collection("flash_sales").doc(flashId)) : null;
    const promoSnaps = await Promise.all(promoIds.map((id) => tx.get(db.collection("promotions").doc(id))));
    const bundleSnaps = await Promise.all(cart.bundles.map((b) => tx.get(db.collection("bundles").doc(b.id))));
    const couponSnap = couponRef ? await tx.get(couponRef) : null;
    const refSnaps = ref
      ? await Promise.all([tx.get(db.collection("referral_codes").doc(ref.code)), tx.get(db.collection("settings").doc("referral")), tx.get(redRef), tx.get(db.collection("orders").where("customerId", "==", user.uid).where("paymentStatus", "==", "paid").limit(1))] as const)
      : null;
    if (keySnap.exists) throw new ApiError(409, "This checkout is already being processed.");

    // ---- verify against fresh data ----
    const work = new Map<string, StockWork>();
    for (const s of prodSnaps) {
      const d = s.data();
      if (!d || d.status !== "published") throw new ApiError(409, "An item in your cart is no longer available.");
      work.set(s.id, { stock: Number(d.stock ?? 0), variations: (d.variations ?? []).map((v: StockWork["variations"][number]) => ({ ...v })) });
    }
    const flashItems = new Map<string, { salePrice: number; quantity: number; sold: number }>(
      ((flashSnap?.data()?.items ?? []) as Array<{ productId: string; salePrice: number; quantity: number; sold: number }>).map((i) => [i.productId, i]),
    );
    if (flashSnap && (!flashSnap.data()?.active || (flashSnap.data()?.endsAt as Timestamp).toMillis() <= Date.now())) throw new ApiError(409, "The flash sale has ended. Review your cart.");
    const promos = new Map(promoSnaps.filter((s) => s.exists).map((s) => [s.id, toPromoRule(s.id, s.data()!)]));

    const flashQty = new Map<string, number>();
    for (const l of lines) {
      const p = prodSnaps.find((s) => s.id === l.productId)!.data()!;
      const vr = ((p.variations ?? []) as Array<{ id: string; price?: number }>).find((v) => v.id === l.variationId);
      const base = Number(vr?.price ?? p.sellingPrice);
      let expected: number;
      if (l.flashSaleId) { const fs = flashItems.get(l.productId); expected = fs && fs.salePrice < base ? fs.salePrice : NaN; }
      else if (l.promoId) { const pr = promos.get(l.promoId); expected = pr && promotionApplies(pr, { categoryId: p.categoryId, subcategoryId: p.subcategoryId }) ? promoPrice(base, pr.percent) : NaN; }
      else expected = base;
      if (cents(expected) !== cents(l.unitPrice)) throw new ApiError(409, "Prices changed while you were checking out. Review your cart.");
      if (!adjustStock(work.get(l.productId)!, l.variationId, -l.qty)) throw new ApiError(409, `"${l.name}" is no longer available in that quantity.`);
      if (l.flashSaleId) flashQty.set(l.productId, (flashQty.get(l.productId) ?? 0) + l.qty);
    }
    for (const [pid, q] of flashQty) if (flashItems.get(pid)!.sold + q > flashItems.get(pid)!.quantity) throw new ApiError(409, "The flash sale stock sold out. Review your cart.");

    if (cart.bundles.length) {
      const fresh = bundleSnaps.filter((s) => s.exists).map((s) => toBundleRule(s.id, s.data()!));
      const re = applyBundles(lines.map((l) => ({ key: l.key, productId: l.productId, variationId: l.variationId, unitPrice: l.unitPrice, qty: l.qty })), fresh);
      if (cents(re.discount) !== cents(cart.bundleDiscount)) throw new ApiError(409, "A bundle offer changed. Review your cart.");
    }
    if (couponRef && couponSnap) {
      const data = couponSnap.data();
      if (!data || (data.ownerUid && data.ownerUid !== user.uid)) throw new ApiError(409, "The coupon is no longer valid.");
      const r = evaluateCoupon(couponRule(data), netBase, currency);
      if (!r.ok) throw new ApiError(409, "The coupon is no longer valid.");
      if (cents(r.discount) !== cents(cart.couponDiscount)) throw new ApiError(409, "The coupon discount changed. Review your cart.");
    }
    if (ref && refSnaps) {
      const [codeSnap, cfgSnap, redSnap, paidSnap] = refSnaps;
      const c = cfgSnap.data();
      const okRef = c?.enabled === true && codeSnap.data()?.uid === ref.referrerUid && ref.referrerUid !== user.uid && !redSnap.exists && paidSnap.empty && Number(c.referredPercent) === ref.percent;
      if (!okRef || Math.floor((cents(netBase) * ref.percent) / 100) !== cents(cart.couponDiscount)) throw new ApiError(409, "The referral discount is no longer available. Review your cart.");
    }

    // ---- writes ----
    const seq = Number(counterSnap.data()?.value ?? 0) + 1;
    const number = formatOrderNumber(year, seq);
    tx.set(counterRef, { value: seq });
    for (const [pid, w] of work) tx.update(db.collection("products").doc(pid), { ...stockPatch(w), updatedAt: FieldValue.serverTimestamp() });
    for (const l of lines) tx.set(db.collection("inventory_logs").doc(), { productId: l.productId, ...(l.variationId ? { variationId: l.variationId } : {}), delta: -l.qty, reason: "reserved", orderNumber: number, actorUid: user.uid, createdAt: FieldValue.serverTimestamp() });
    if (flashSnap && flashId) tx.update(db.collection("flash_sales").doc(flashId), { items: (flashSnap.data()!.items as Array<{ productId: string; sold: number }>).map((i) => ({ ...i, sold: i.sold + (flashQty.get(i.productId) ?? 0) })) });
    if (couponRef) tx.update(couponRef, { usedCount: FieldValue.increment(1) });
    if (ref) tx.set(redRef, { code: ref.code, referrerUid: ref.referrerUid, orderId: orderRef.id, status: "reserved", createdAt: FieldValue.serverTimestamp() });

    tx.set(orderRef, deepClean({
      orderNumber: number, customerId: user.uid,
      customer: { name: input.contact.name, email: user.email, phone: input.contact.phone },
      items: lines.map((l) => ({ productId: l.productId, variationId: l.variationId, name: l.name, sku: l.sku, image: l.image, attributes: l.attributes, unitPrice: l.unitPrice, qty: l.qty, lineTotal: (cents(l.unitPrice) * l.qty) / 100, supplierId: l.supplierId, flashSaleId: l.flashSaleId, promoId: l.promoId })),
      supplierIds: Array.from(new Set(lines.map((l) => l.supplierId).filter(Boolean))),
      subtotal: totals.subtotal, discount: totals.discount, bundleDiscount: cart.bundleDiscount, bundlesApplied: cart.bundles, couponDiscount: cart.couponDiscount,
      couponCode: cart.coupon?.ok && cart.coupon.kind === "coupon" ? cart.coupon.code : undefined,
      referral: ref ? { code: ref.code, referrerUid: ref.referrerUid, referrerPercent: ref.referrerPercent, rewardValidDays: ref.rewardValidDays } : undefined,
      affiliate: affiliate ? { id: affiliate.id, code: affiliate.code, percent: affiliate.percent } : undefined,
      shippingFee: totals.shipping, taxes: 0, currency, total: totals.total,
      paymentStatus: "pending", status: "pending_payment", paymentReference: reference, paymentMethod: input.paymentMethod,
      shipping: { ...input.shipping, method: { id: chosen.id, name: chosen.name, minDays: chosen.minDays, maxDays: chosen.maxDays } },
      stockReserved: true, refundedTotal: 0,
      expiresAt: Timestamp.fromMillis(now.getTime() + RESERVATION_MINUTES * 60_000),
      createdAt: FieldValue.serverTimestamp(),
      statusHistory: [{ status: "pending_payment", at: Timestamp.now() }],
    }));
    tx.set(keyRef, { orderId: orderRef.id, createdAt: FieldValue.serverTimestamp() });
    return { orderNumber: number };
  });

  try {
    const base = siteConfig.url.replace(/\/$/, "");
    const init = await initializeTransaction({
      email: user.email, amountMinor: toPaystackAmount(totals.total, currency), currency, reference,
      callbackUrl: `${base}/checkout/complete`, channels: [input.paymentMethod], metadata: { orderId: orderRef.id, orderNumber },
    });
    await orderRef.update({ paymentUrl: init.authorization_url, paystackAccessCode: init.access_code });
    return { orderId: orderRef.id, orderNumber, authorizationUrl: init.authorization_url };
  } catch (err) {
    await releaseOrder(orderRef.id, "payment_init_failed").catch((e) => console.error("[checkout] release after init failure failed", e));
    throw err;
  }
}
