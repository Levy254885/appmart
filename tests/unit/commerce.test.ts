import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import { toCents, toPaystackAmount } from "../../src/lib/payments/money.ts";
import { computeTotals, evaluateCoupon, type CouponRule } from "../../src/lib/pricing/totals.ts";
import { availableMethods, type ShippingMethod } from "../../src/lib/shipping/select.ts";
import { canTransition, formatOrderNumber, nextStatuses } from "../../src/lib/orders/status.ts";
import { verifyPaystackSignature } from "../../src/lib/paystack/signature.ts";

const coupon = (o: Partial<CouponRule> = {}): CouponRule => ({ type: "percent", value: 10, usedCount: 0, active: true, ...o });
const now = new Date("2027-03-15T12:00:00Z");

describe("money", () => {
  it("converts without float drift", () => {
    assert.equal(toCents(19.99), 1999);
    assert.equal(toCents(0.1 + 0.2), 30);
    assert.equal(toPaystackAmount(1234.56, "KES"), 123456);
  });
});

describe("computeTotals", () => {
  it("adds up lines, discount and shipping", () => {
    const t = computeTotals([{ unitPrice: 19.99, qty: 3 }, { unitPrice: 5, qty: 1 }], 6.5, 4);
    assert.deepEqual(t, { subtotal: 64.97, discount: 6.5, shipping: 4, total: 62.47 });
  });
  it("never lets the discount exceed the subtotal", () => assert.equal(computeTotals([{ unitPrice: 10, qty: 1 }], 99, 0).total, 0));
  it("free shipping zeroes the fee", () => assert.equal(computeTotals([{ unitPrice: 10, qty: 1 }], 0, 5, true).total, 10));
});

describe("evaluateCoupon", () => {
  it("percent discount rounds down to the cent", () => assert.deepEqual(evaluateCoupon(coupon({ value: 15 }), 19.99, "USD", now), { ok: true, discount: 2.99, freeShipping: false }));
  it("fixed discount is capped at the subtotal", () => assert.deepEqual(evaluateCoupon(coupon({ type: "fixed", value: 50, currency: "USD" }), 20, "USD", now), { ok: true, discount: 20, freeShipping: false }));
  it("fixed coupon rejects another currency", () => assert.equal(evaluateCoupon(coupon({ type: "fixed", value: 5, currency: "USD" }), 20, "KES", now).ok, false));
  it("free shipping flags shipping only", () => assert.deepEqual(evaluateCoupon(coupon({ type: "free_shipping", value: 0 }), 20, "USD", now), { ok: true, discount: 0, freeShipping: true }));
  it("rejects inactive, expired, early, exhausted and under-minimum", () => {
    assert.equal(evaluateCoupon(coupon({ active: false }), 50, "USD", now).ok, false);
    assert.equal(evaluateCoupon(coupon({ expiresAt: "2027-03-01T00:00:00Z" }), 50, "USD", now).ok, false);
    assert.equal(evaluateCoupon(coupon({ startsAt: "2027-04-01T00:00:00Z" }), 50, "USD", now).ok, false);
    assert.equal(evaluateCoupon(coupon({ maxUses: 5, usedCount: 5 }), 50, "USD", now).ok, false);
    assert.equal(evaluateCoupon(coupon({ minSubtotal: 100 }), 50, "USD", now).ok, false);
  });
});

const m = (o: Partial<ShippingMethod>): ShippingMethod => ({ id: "a", country: "KE", name: "Standard", fee: 5, currency: "KES", minDays: 2, maxDays: 4, active: true, ...o });
describe("availableMethods", () => {
  it("matches country and currency only", () => {
    const list = [m({ id: "ke" }), m({ id: "ug", country: "UG" }), m({ id: "usd", currency: "USD" })];
    assert.deepEqual(availableMethods(list, "ke", undefined, "KES", 10).map((x) => x.id), ["ke"]);
  });
  it("respects regions, case-insensitively", () => {
    const list = [m({ id: "nbo", regions: ["Nairobi"] })];
    assert.equal(availableMethods(list, "KE", " nairobi ", "KES", 10).length, 1);
    assert.equal(availableMethods(list, "KE", "Mombasa", "KES", 10).length, 0);
    assert.equal(availableMethods(list, "KE", undefined, "KES", 10).length, 0);
  });
  it("applies the free-shipping threshold and sorts by fee", () => {
    const list = [m({ id: "exp", fee: 9 }), m({ id: "std", fee: 5, freeOver: 50 })];
    assert.deepEqual(availableMethods(list, "KE", undefined, "KES", 60).map((x) => [x.id, x.fee, x.free]), [["std", 0, true], ["exp", 9, false]]);
    assert.equal(availableMethods(list, "KE", undefined, "KES", 10)[0]?.id, "std");
  });
  it("ignores inactive methods and unserved countries", () => {
    assert.equal(availableMethods([m({ active: false })], "KE", undefined, "KES", 10).length, 0);
    assert.equal(availableMethods([m({})], "FR", undefined, "KES", 10).length, 0);
  });
});

describe("order status", () => {
  it("follows the fulfilment path", () => {
    assert.ok(canTransition("paid", "processing"));
    assert.ok(canTransition("dispatched", "delivered"));
  });
  it("cannot skip steps or mark orders paid/refunded by hand", () => {
    assert.equal(canTransition("pending_payment", "paid"), false);
    assert.equal(canTransition("paid", "delivered"), false);
    assert.equal(canTransition("paid", "refunded"), false);
    assert.equal(canTransition("paid", "cancelled"), false);
  });
  it("terminal states have no next step", () => {
    for (const s of ["delivered", "cancelled", "refunded"] as const) assert.deepEqual(nextStatuses(s), []);
  });
  it("formats order numbers", () => assert.equal(formatOrderNumber(2027, 42), "ORD-2027-000042"));
});

describe("paystack signature", () => {
  const body = JSON.stringify({ event: "charge.success", data: { reference: "ORD-1" } });
  const sig = createHmac("sha512", "sk_test_x").update(body).digest("hex");
  it("accepts a valid signature", () => assert.equal(verifyPaystackSignature(body, sig, "sk_test_x"), true));
  it("rejects tampered bodies, wrong keys and missing signatures", () => {
    assert.equal(verifyPaystackSignature(body + " ", sig, "sk_test_x"), false);
    assert.equal(verifyPaystackSignature(body, sig, "sk_test_y"), false);
    assert.equal(verifyPaystackSignature(body, null, "sk_test_x"), false);
    assert.equal(verifyPaystackSignature(body, "abc", "sk_test_x"), false);
  });
});

import { adjustStock, type StockWork } from "../../src/lib/orders/stock.ts";
describe("adjustStock", () => {
  it("reserves and restores simple stock", () => {
    const w: StockWork = { stock: 5, variations: [] };
    assert.ok(adjustStock(w, undefined, -3));
    assert.equal(w.stock, 2);
    assert.ok(adjustStock(w, undefined, 3));
    assert.equal(w.stock, 5);
  });
  it("refuses to oversell", () => {
    const w: StockWork = { stock: 2, variations: [] };
    assert.equal(adjustStock(w, undefined, -3), false);
    assert.equal(w.stock, 2);
  });
  it("updates one variation and the total", () => {
    const w: StockWork = { stock: 8, variations: [{ id: "a", stock: 5 }, { id: "b", stock: 3 }] };
    assert.ok(adjustStock(w, "b", -2));
    assert.deepEqual([w.variations[1]?.stock, w.stock], [1, 6]);
    assert.equal(adjustStock(w, "b", -2), false);
    assert.equal(adjustStock(w, "missing", -1), false);
  });
});

import { toCsv } from "../../src/lib/utils/csv.ts";
describe("toCsv", () => {
  it("quotes commas, quotes and newlines", () => assert.equal(toCsv([["a,b", 'say "hi"', "x\ny"]]), '"a,b","say ""hi""","x\ny"'));
  it("neutralises spreadsheet formulas", () => assert.equal(toCsv([["=SUM(A1)", "+1", "-2", "@x", "ok"]]), "'=SUM(A1),'+1,'-2,'@x,ok"));
  it("writes empty cells for missing values", () => assert.equal(toCsv([[1, undefined, null]]), "1,,"));
});

import { deriveOrderStatus, groupBySupplier, canSupplierTransition } from "../../src/lib/orders/fulfilment.ts";
import { esc, orderPaidEmail, welcomeEmail, orderDispatchedEmail, type EmailBrand, type OrderLike } from "../../src/lib/email/templates.ts";

describe("deriveOrderStatus", () => {
  it("waits while any supplier order is pending or unavailable", () => {
    assert.equal(deriveOrderStatus("paid", ["confirmed", "pending"]), null);
    assert.equal(deriveOrderStatus("paid", ["confirmed", "unavailable"]), null);
  });
  it("moves to awaiting fulfilment when all are confirmed", () => assert.equal(deriveOrderStatus("paid", ["confirmed", "confirmed"]), "awaiting_fulfilment"));
  it("moves to dispatched, then delivered", () => {
    assert.equal(deriveOrderStatus("awaiting_fulfilment", ["dispatched", "dispatched"]), "dispatched");
    assert.equal(deriveOrderStatus("dispatched", ["delivered", "delivered"]), "delivered");
  });
  it("never moves backwards or touches unpaid/cancelled/refund states", () => {
    assert.equal(deriveOrderStatus("dispatched", ["confirmed"]), null);
    assert.equal(deriveOrderStatus("delivered", ["dispatched"]), null);
    for (const s of ["pending_payment", "cancelled", "refund_requested", "refunded"] as const) assert.equal(deriveOrderStatus(s, ["delivered"]), null);
  });
});
describe("supplier order rules", () => {
  it("transitions", () => {
    assert.ok(canSupplierTransition("pending", "confirmed"));
    assert.ok(canSupplierTransition("unavailable", "pending"));
    assert.equal(canSupplierTransition("pending", "dispatched"), false);
    assert.equal(canSupplierTransition("delivered", "pending"), false);
  });
  it("groups items by supplier with an unassigned group", () => {
    const g = groupBySupplier([{ supplierId: "a", n: 1 }, { n: 2 }, { supplierId: "a", n: 3 }]);
    assert.deepEqual(g.map((x) => [x.supplierId, x.items.length]), [["a", 2], [undefined, 1]]);
  });
});

const brand: EmailBrand = { name: "Shop <b>", url: "https://shop.test", supportEmail: "help@shop.test" };
const order: OrderLike = {
  id: "o1", orderNumber: "ORD-2027-000001", customer: { name: '<script>alert(1)</script>' },
  items: [{ name: "Tea & Cup", qty: 2, unitPrice: 5, lineTotal: 10 }], subtotal: 10, discount: 0, shippingFee: 2, total: 12, currency: "USD",
  shipping: { city: "Nairobi", country: "KE", method: { name: "Standard", minDays: 2, maxDays: 4 } }, tracking: { courier: "DHL", trackingNumber: "AB123" },
};
describe("email templates", () => {
  it("escapes html", () => assert.equal(esc(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;"));
  it("escapes customer and brand names in the html body", () => {
    const e = orderPaidEmail(brand, order);
    assert.ok(!e.html.includes("<script>"));
    assert.ok(e.html.includes("&lt;script&gt;"));
    assert.ok(!e.html.includes("Shop <b>"));
  });
  it("includes order number, total and a link in html and text", () => {
    const e = orderPaidEmail(brand, order);
    assert.ok(e.subject.includes("ORD-2027-000001") && e.html.includes("$12.00") && e.html.includes("https://shop.test/account/orders/o1") && e.text.includes("ORD-2027-000001"));
  });
  it("shows tracking in the dispatch email and greets by first name", () => {
    assert.ok(orderDispatchedEmail(brand, order).html.includes("AB123"));
    assert.ok(welcomeEmail(brand, "Amina Hassan").text.includes("Amina"));
  });
});

import { cloudinaryTransform } from "../../src/lib/cloudinary/loader.ts";
import { parseBlocks } from "../../src/lib/utils/blocks.ts";
import { breadcrumbJsonLd, productJsonLd, serializeJsonLd } from "../../src/lib/seo/jsonld.ts";
import { PAGE_DEFS, PAGE_TEMPLATES } from "../../src/config/pages.ts";

describe("cloudinaryTransform", () => {
  const url = "https://res.cloudinary.com/demo/image/upload/v123/products/a.jpg";
  it("adds auto format, quality and a width cap", () => assert.equal(cloudinaryTransform(url, 640), "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_640/v123/products/a.jpg"));
  it("leaves local and foreign images untouched", () => {
    assert.equal(cloudinaryTransform("/placeholder-product.svg", 200), "/placeholder-product.svg");
    assert.equal(cloudinaryTransform("https://example.com/a.jpg", 200), "https://example.com/a.jpg");
  });
});

describe("parseBlocks", () => {
  it("parses headings, lists and paragraphs", () => {
    assert.deepEqual(parseBlocks("## Title\n\nHello\nworld\n\n- a\n- b"), [{ type: "h2", text: "Title" }, { type: "p", lines: ["Hello", "world"] }, { type: "ul", items: ["a", "b"] }]);
  });
  it("handles a heading followed directly by text", () => assert.deepEqual(parseBlocks("## H\nbody"), [{ type: "h2", text: "H" }, { type: "p", lines: ["body"] }]));
  it("never produces html: markup stays plain text", () => assert.deepEqual(parseBlocks("<script>x</script>"), [{ type: "p", lines: ["<script>x</script>"] }]));
  it("returns nothing for empty input", () => assert.deepEqual(parseBlocks("  \n\n "), []));
});

describe("structured data", () => {
  it("builds ordered breadcrumbs", () => {
    const b = breadcrumbJsonLd([{ name: "Home", url: "https://s.test" }, { name: "Shoes", url: "https://s.test/category/shoes" }]);
    assert.deepEqual(b.itemListElement.map((x) => x.position), [1, 2]);
  });
  it("describes stock and ratings only when real", () => {
    const base = { name: "A", slug: "a", sku: "S", description: "d", currency: "USD", sellingPrice: 5, stock: 0, rating: 0, reviewCount: 0, images: [{ url: "https://x/y.jpg" }] };
    const none = productJsonLd(base, "https://s.test/");
    assert.equal(none.offers.availability, "https://schema.org/OutOfStock");
    assert.equal("aggregateRating" in none, false);
    assert.equal(none.offers.url, "https://s.test/products/a");
    const rated = productJsonLd({ ...base, stock: 3, rating: 4.5, reviewCount: 2, brand: "B" }, "https://s.test");
    assert.ok("aggregateRating" in rated && rated.offers.availability === "https://schema.org/InStock");
  });
  it("escapes < so script tags cannot break out of the JSON-LD block", () => assert.ok(!serializeJsonLd({ n: "</script><script>alert(1)" }).includes("<")));
});

describe("page templates", () => {
  it("only templates known pages and keeps business facts as placeholders", () => {
    const slugs = new Set(PAGE_DEFS.map((p) => p.slug));
    for (const [slug, body] of Object.entries(PAGE_TEMPLATES)) assert.ok(slugs.has(slug), slug);
    for (const slug of ["privacy", "terms", "returns-refunds"]) assert.ok(PAGE_TEMPLATES[slug]!.includes("["));
  });
});

import { isGaId, isPixelId, toProviderCalls } from "../../src/lib/analytics-events.ts";
describe("analytics mapping", () => {
  it("validates ids so nothing arbitrary is injected into script URLs", () => {
    assert.ok(isGaId("G-ABC123XYZ") && !isGaId("G-1&x=<script>") && !isGaId("UA-1") && !isGaId(undefined));
    assert.ok(isPixelId("1234567890") && !isPixelId("12ab") && !isPixelId("123"));
  });
  it("maps a purchase for GA4 and Meta with a dedupe id", () => {
    const c = toProviderCalls({ type: "purchase", transactionId: "ORD-2027-000001", currency: "KES", value: 120, items: [{ id: "p1", name: "Cup", price: 60, qty: 2 }] });
    assert.equal(c.ga[0], "purchase");
    assert.equal(c.ga[1].transaction_id, "ORD-2027-000001");
    assert.equal(c.fb[0], "Purchase");
    assert.deepEqual(c.fb[2], { eventID: "ORD-2027-000001" });
  });
  it("maps view, search, cart and checkout events", () => {
    assert.equal(toProviderCalls({ type: "view_item", currency: "USD", value: 5, item: { id: "a", name: "A", price: 5 } }).fb[0], "ViewContent");
    assert.equal(toProviderCalls({ type: "search", term: "tea" }).ga[1].search_term, "tea");
    assert.equal(toProviderCalls({ type: "add_to_cart", currency: "USD", value: 5, item: { id: "a", name: "A", price: 5 } }).fb[0], "AddToCart");
    assert.equal(toProviderCalls({ type: "begin_checkout", currency: "USD", value: 10, items: [{ id: "a", name: "A", price: 5, qty: 2 }] }).fb[1].num_items, 2);
  });
});

import { bestPromotion, pickPrice, promoPrice, promotionApplies, type PromoRule } from "../../src/lib/pricing/promotions.ts";
import { applyBundles, type BundleRule } from "../../src/lib/pricing/bundles.ts";
import { generateReferralCode, isReferralCode } from "../../src/lib/referral.ts";
import { commissionAfterRefund, commissionAmount, isAttributionFresh } from "../../src/lib/affiliates.ts";
import { normalizeE164 } from "../../src/lib/phone.ts";
import { collectAttributeFacets, matchesAttribute, parseAttr } from "../../src/lib/search/attributes.ts";
import { normalizeSearchTerm, termDocId } from "../../src/lib/search/terms.ts";

const promo = (o: Partial<PromoRule> = {}): PromoRule => ({ id: "p1", percent: 20, categoryIds: ["shoes"], active: true, ...o });
describe("category promotions", () => {
  it("rounds to the cent", () => { assert.equal(promoPrice(19.99, 15), 16.99); assert.equal(promoPrice(10, 33), 6.7); });
  it("applies by category or subcategory, within the window, when active", () => {
    const now = new Date("2027-03-15T12:00:00Z");
    assert.ok(promotionApplies(promo(), { categoryId: "shoes" }, now));
    assert.ok(promotionApplies(promo(), { categoryId: "x", subcategoryId: "shoes" }, now));
    assert.equal(promotionApplies(promo(), { categoryId: "bags" }, now), false);
    assert.equal(promotionApplies(promo({ active: false }), { categoryId: "shoes" }, now), false);
    assert.equal(promotionApplies(promo({ endsAt: "2027-03-01T00:00:00Z" }), { categoryId: "shoes" }, now), false);
    assert.equal(promotionApplies(promo({ startsAt: "2027-04-01T00:00:00Z" }), { categoryId: "shoes" }, now), false);
  });
  it("uses the highest percentage and never stacks", () => assert.deepEqual(bestPromotion([promo({ id: "a", percent: 10 }), promo({ id: "b", percent: 30 })], { categoryId: "shoes" }), { id: "b", percent: 30 }));
  it("picks the lowest price; promo wins ties over flash", () => {
    assert.deepEqual(pickPrice(100, undefined, null), { unit: 100, source: "base" });
    assert.deepEqual(pickPrice(100, 70, { id: "p", percent: 10 }), { unit: 70, source: "flash" });
    assert.deepEqual(pickPrice(100, 90, { id: "p", percent: 10 }), { unit: 90, source: "promo", promoId: "p" });
    assert.deepEqual(pickPrice(100, 120, { id: "p", percent: 0 }), { unit: 100, source: "base" });
  });
});

const bundle = (o: Partial<BundleRule> = {}): BundleRule => ({ id: "b1", name: "Duo", items: [{ productId: "a", qty: 1 }, { productId: "b", qty: 1 }], price: 15, active: true, ...o });
const line = (productId: string, unitPrice: number, qty: number, variationId?: string) => ({ key: `${productId}:${variationId ?? ""}`, productId, variationId, unitPrice, qty });
describe("bundles", () => {
  it("discounts a complete set", () => assert.deepEqual(applyBundles([line("a", 10, 1), line("b", 10, 1)], [bundle()]), { discount: 5, applied: [{ id: "b1", name: "Duo", sets: 1, amount: 5 }] }));
  it("does nothing when a component is missing or the bundle is not a saving", () => {
    assert.equal(applyBundles([line("a", 10, 1)], [bundle()]).discount, 0);
    assert.equal(applyBundles([line("a", 5, 1), line("b", 5, 1)], [bundle()]).discount, 0);
  });
  it("counts only whole sets and respects quantities", () => assert.equal(applyBundles([line("a", 10, 3), line("b", 10, 2)], [bundle()]).discount, 10));
  it("never reuses units across bundles", () => {
    const r = applyBundles([line("a", 10, 1), line("b", 10, 1), line("c", 10, 1)], [bundle({ id: "x", name: "AB", price: 12 }), bundle({ id: "y", name: "AC", price: 10, items: [{ productId: "a", qty: 1 }, { productId: "c", qty: 1 }] })]);
    assert.deepEqual(r.applied.map((a) => a.id), ["y"]); // bigger saving first; "a" is then used up
    assert.equal(r.discount, 10);
  });
  it("matches variation-specific components and ignores inactive or expired bundles", () => {
    assert.equal(applyBundles([line("a", 10, 1, "red"), line("b", 10, 1)], [bundle({ items: [{ productId: "a", variationId: "red", qty: 1 }, { productId: "b", qty: 1 }] })]).discount, 5);
    assert.equal(applyBundles([line("a", 10, 1), line("b", 10, 1)], [bundle({ active: false })]).discount, 0);
    assert.equal(applyBundles([line("a", 10, 1), line("b", 10, 1)], [bundle({ endsAt: "2020-01-01T00:00:00Z" })]).discount, 0);
  });
});

describe("referral and affiliate rules", () => {
  it("generates readable, valid referral codes", () => {
    const c = generateReferralCode([0, 1, 2, 3, 4, 5, 6, 255]);
    assert.ok(isReferralCode(c) && c.startsWith("REF-") && c.length === 12);
    assert.ok(!isReferralCode("REF-0OIl1234") && !isReferralCode("ref-ABCDEFGH"));
  });
  it("computes commission on net merchandise, rounded down", () => { assert.equal(commissionAmount(99.99, 10), 9.99); assert.equal(commissionAmount(0, 10), 0); });
  it("shrinks commission after refunds, never below zero", () => {
    assert.equal(commissionAfterRefund(10, 100, 50), 5);
    assert.equal(commissionAfterRefund(10, 100, 100), 0);
    assert.equal(commissionAfterRefund(10, 100, 150), 0);
  });
  it("expires attribution after 30 days", () => {
    const day = 86_400_000;
    assert.ok(isAttributionFresh(0, 29 * day) && !isAttributionFresh(0, 31 * day) && !isAttributionFresh(5, 1));
  });
});

describe("whatsapp numbers, attributes, search terms", () => {
  it("normalises only international numbers", () => {
    assert.equal(normalizeE164("+254 712-345 678"), "254712345678");
    assert.equal(normalizeE164("0712345678"), null);
    assert.equal(normalizeE164("+123"), null);
    assert.equal(normalizeE164(undefined), null);
  });
  it("parses and matches attribute filters, case-insensitively", () => {
    assert.deepEqual(parseAttr("Colour:Black"), { name: "Colour", value: "Black" });
    assert.equal(parseAttr("nope"), null);
    assert.ok(matchesAttribute([{ attributes: { Colour: "Black" } }], { name: "Colour", value: "black" }));
    assert.equal(matchesAttribute(undefined, { name: "Colour", value: "Black" }), false);
  });
  it("collects sorted facets", () => assert.deepEqual(collectAttributeFacets([{ variations: [{ attributes: { Size: "M", Colour: "Red" } }, { attributes: { Size: "L" } }] }, {}]), { Size: ["L", "M"], Colour: ["Red"] }));
  it("normalises search terms and drops junk", () => {
    assert.equal(normalizeSearchTerm("  Red   SHOES!! "), "red shoes");
    assert.equal(normalizeSearchTerm("a"), null);
    assert.equal(normalizeSearchTerm("x".repeat(50)), null);
    assert.equal(termDocId("red shoes"), "red-shoes");
  });
});

import { buildCsp } from "../../next.config.ts";
describe("content security policy", () => {
  const csp = buildCsp({ authDomain: "shop.firebaseapp.com" });
  it("locks down plugins, framing, base URI and forms", () => {
    for (const d of ["object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "default-src 'self'"]) assert.ok(csp.includes(d), d);
  });
  it("allows only the hosts the store really uses", () => {
    assert.ok(csp.includes("https://res.cloudinary.com") && csp.includes("https://www.googletagmanager.com") && csp.includes("https://shop.firebaseapp.com"));
    assert.ok(!csp.includes("*.") || !csp.includes("script-src 'self' 'unsafe-inline' *"));
  });
  it("only allows eval in development and rejects odd auth domains", () => {
    assert.ok(!csp.includes("unsafe-eval"));
    assert.ok(buildCsp({ dev: true }).includes("'unsafe-eval'"));
    assert.ok(!buildCsp({ authDomain: "evil.com; script-src *" }).includes("evil.com"));
  });
});

import { clearMemo, memo } from "../../src/lib/utils/memo.ts";
describe("memo", () => {
  it("caches within the TTL, shares in-flight work, and never caches failures", async () => {
    clearMemo();
    let calls = 0;
    const slow = () => new Promise<number>((r) => setTimeout(() => r(++calls), 10));
    const [a, b] = await Promise.all([memo("k", 1000, slow), memo("k", 1000, slow)]);
    assert.deepEqual([a, b, calls], [1, 1, 1]);
    assert.equal(await memo("k", 1000, slow), 1);
    let fail = true;
    const flaky = async () => { if (fail) throw new Error("boom"); return "ok"; };
    await assert.rejects(memo("f", 1000, flaky));
    fail = false;
    assert.equal(await memo("f", 1000, flaky), "ok");
    clearMemo();
    assert.equal(await memo("k", 1000, slow), 2);
  });
});
