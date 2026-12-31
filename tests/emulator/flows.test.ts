// End-to-end tests of the money flows against the Firestore EMULATOR with Paystack stubbed.
// Run: npm run test:flows   (needs Java + firebase-tools; starts the emulator for you)
// NOTE: written alongside the code but not executed in the authoring environment: run it before going live.
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { after, before, beforeEach, describe, it } from "node:test";

const realFetch = globalThis.fetch;
const host = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
process.env.FIRESTORE_EMULATOR_HOST = host;
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, {
  FIREBASE_PROJECT_ID: "demo-shop", FIREBASE_CLIENT_EMAIL: "t@demo-shop.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: privateKey.replace(/\n/g, "\\n"),
  CLOUDINARY_CLOUD_NAME: "demo", CLOUDINARY_API_KEY: "k", CLOUDINARY_API_SECRET: "s", PAYSTACK_SECRET_KEY: "sk_test_dummy", NEXT_PUBLIC_APP_URL: "http://localhost:3000",
});

let verifyDelta = 0; // how far the stubbed Paystack amount deviates from what the order expects
let db: FirebaseFirestore.Firestore;
type Mods = { createOrder: typeof import("../../src/services/checkout/create-order").createOrder; finalizeByReference: typeof import("../../src/services/checkout/finalize").finalizeByReference; releaseOrder: typeof import("../../src/services/checkout/release-order").releaseOrder; refundOrder: typeof import("../../src/services/checkout/refunds").refundOrder };
let m: Mods;
let clearPromos: () => void;
let clearBundles: () => void;

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const json = (data: unknown) => new Response(JSON.stringify({ status: true, message: "ok", data }), { status: 200, headers: { "Content-Type": "application/json" } });
  if (url.endsWith("/transaction/initialize")) { const b = JSON.parse(String(init?.body)); return json({ authorization_url: `https://pay.test/${b.reference}`, access_code: "ac", reference: b.reference }); }
  if (url.includes("/transaction/verify/")) {
    const ref = decodeURIComponent(url.split("/verify/")[1]!);
    const o = (await db.collection("orders").where("paymentReference", "==", ref).limit(1).get()).docs[0]!.data();
    return json({ id: 1, status: "success", reference: ref, amount: Math.round(o.total * 100) + verifyDelta, currency: o.currency, channel: "card", paid_at: new Date().toISOString() });
  }
  if (url.endsWith("/refund")) return json({ id: 9, status: "processed" });
  return realFetch(input, init);
}) as typeof fetch;

const base = { contact: { name: "Test Buyer", phone: "+254700000000" }, shipping: { country: "KE", city: "Nairobi", line1: "1 Test Street" }, paymentMethod: "card" as const };
const key = (n: string) => n.padEnd(16, "x");
async function seed(opts: { stock?: number; supplier?: boolean } = {}) {
  await db.collection("settings").doc("payments").set({ currencies: ["KES"], methods: { card: true, mobile_money: false } });
  const ship = await db.collection("shipping_methods").add({ country: "KE", name: "Standard", fee: 10, currency: "KES", minDays: 2, maxDays: 4, active: true });
  const sup = opts.supplier === false ? null : await db.collection("suppliers").add({ name: "Sup", country: "CN", status: "active" });
  await db.collection("categories").doc("cat1").set({ name: "Cat", slug: "cat", active: true, order: 0 });
  await db.collection("products").doc("p1").set({ name: "Widget", slug: "widget", sku: "W1", status: "published", categoryId: "cat1", sellingPrice: 100, buyingPrice: 60, currency: "KES", stock: opts.stock ?? 1, lowStockThreshold: 1, images: [], variations: [], ...(sup ? { supplierId: sup.id } : {}) });
  return { shippingMethodId: ship.id };
}

before(async () => {
  const { adminDb } = await import("../../src/lib/firebase/admin");
  db = adminDb();
  clearPromos = (await import("../../src/services/promotions")).clearPromotionCache;
  clearBundles = (await import("../../src/services/bundles")).clearBundleCache;
  m = { ...(await import("../../src/services/checkout/create-order")), ...(await import("../../src/services/checkout/finalize")), ...(await import("../../src/services/checkout/release-order")), ...(await import("../../src/services/checkout/refunds")) } as unknown as Mods;
});
beforeEach(async () => { verifyDelta = 0; clearPromos(); clearBundles(); await realFetch(`http://${host}/emulator/v1/projects/demo-shop/databases/(default)/documents`, { method: "DELETE" }); });
after(() => { globalThis.fetch = realFetch; });

describe("checkout and payment flows", () => {
  it("creates a pending order and reserves stock", async () => {
    const { shippingMethodId } = await seed({ stock: 3 });
    const r = await m.createOrder({ ...base, idempotencyKey: key("a"), items: [{ productId: "p1", qty: 2 }], shippingMethodId } as never, { uid: "u1", email: "u1@t.test" });
    const o = (await db.collection("orders").doc(r.orderId).get()).data()!;
    assert.equal(o.paymentStatus, "pending"); assert.equal(o.status, "pending_payment"); assert.equal(o.total, 210); // 2 x 100 + 10 shipping
    assert.match(r.orderNumber, /^ORD-\d{4}-000001$/);
    assert.equal((await db.collection("products").doc("p1").get()).data()!.stock, 1);
  });

  it("replaying the same idempotency key returns the same order and reserves nothing more", async () => {
    const { shippingMethodId } = await seed({ stock: 3 });
    const input = { ...base, idempotencyKey: key("b"), items: [{ productId: "p1", qty: 1 }], shippingMethodId } as never;
    const a = await m.createOrder(input, { uid: "u1", email: "u1@t.test" });
    const b = await m.createOrder(input, { uid: "u1", email: "u1@t.test" });
    assert.equal(a.orderId, b.orderId);
    assert.equal((await db.collection("products").doc("p1").get()).data()!.stock, 2);
  });

  it("does not oversell the last unit to a second customer", async () => {
    const { shippingMethodId } = await seed({ stock: 1 });
    const mk = (uid: string, k: string) => m.createOrder({ ...base, idempotencyKey: key(k), items: [{ productId: "p1", qty: 1 }], shippingMethodId } as never, { uid, email: `${uid}@t.test` });
    const results = await Promise.allSettled([mk("u1", "c1"), mk("u2", "c2")]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal((await db.collection("products").doc("p1").get()).data()!.stock, 0);
  });

  it("does not mark an order paid when Paystack reports a different amount", async () => {
    const { shippingMethodId } = await seed({ stock: 2 });
    const r = await m.createOrder({ ...base, idempotencyKey: key("d"), items: [{ productId: "p1", qty: 1 }], shippingMethodId } as never, { uid: "u1", email: "u1@t.test" });
    verifyDelta = -1;
    const ref = (await db.collection("orders").doc(r.orderId).get()).data()!.paymentReference;
    assert.equal((await m.finalizeByReference(ref)).state, "mismatch");
    assert.equal((await db.collection("orders").doc(r.orderId).get()).data()!.paymentStatus, "pending");
  });

  it("marks paid once, creates supplier orders, and is idempotent", async () => {
    const { shippingMethodId } = await seed({ stock: 2 });
    const r = await m.createOrder({ ...base, idempotencyKey: key("e"), items: [{ productId: "p1", qty: 1 }], shippingMethodId } as never, { uid: "u1", email: "u1@t.test" });
    const ref = (await db.collection("orders").doc(r.orderId).get()).data()!.paymentReference;
    assert.equal((await m.finalizeByReference(ref)).state, "paid");
    assert.equal((await m.finalizeByReference(ref)).state, "already_paid");
    const o = (await db.collection("orders").doc(r.orderId).get()).data()!;
    assert.equal(o.paymentStatus, "paid");
    assert.equal((await db.collection("supplier_orders").where("orderId", "==", r.orderId).get()).size, 1);
    assert.equal((await db.collection("products").doc("p1").get()).data()!.salesCount, 1);
    assert.equal((await db.collection("payments").doc(ref).get()).data()!.status, "success");
  });

  it("releasing an unpaid order restores stock exactly once", async () => {
    const { shippingMethodId } = await seed({ stock: 2 });
    const r = await m.createOrder({ ...base, idempotencyKey: key("f"), items: [{ productId: "p1", qty: 2 }], shippingMethodId } as never, { uid: "u1", email: "u1@t.test" });
    assert.equal(await m.releaseOrder(r.orderId, "expired"), true);
    assert.equal(await m.releaseOrder(r.orderId, "expired"), false);
    assert.equal((await db.collection("products").doc("p1").get()).data()!.stock, 2);
    assert.equal((await db.collection("orders").doc(r.orderId).get()).data()!.paymentStatus, "expired");
  });

  it("applies a coupon, counts its use, and gives the use back on release", async () => {
    const { shippingMethodId } = await seed({ stock: 2 });
    await db.collection("coupons").doc("SAVE10").set({ type: "percent", value: 10, active: true, usedCount: 0 });
    const r = await m.createOrder({ ...base, idempotencyKey: key("g"), items: [{ productId: "p1", qty: 1 }], couponCode: "SAVE10", shippingMethodId } as never, { uid: "u1", email: "u1@t.test" });
    assert.equal((await db.collection("orders").doc(r.orderId).get()).data()!.total, 100); // 100 - 10 + 10 shipping
    assert.equal((await db.collection("coupons").doc("SAVE10").get()).data()!.usedCount, 1);
    await m.releaseOrder(r.orderId, "failed");
    assert.equal((await db.collection("coupons").doc("SAVE10").get()).data()!.usedCount, 0);
  });

  it("applies an automatic bundle discount", async () => {
    const { shippingMethodId } = await seed({ stock: 5 });
    await db.collection("products").doc("p2").set({ name: "Gadget", slug: "gadget", sku: "G1", status: "published", categoryId: "cat2", sellingPrice: 50, buyingPrice: 20, currency: "KES", stock: 5, lowStockThreshold: 1, images: [], variations: [] });
    await db.collection("bundles").doc("b1").set({ name: "Duo", active: true, price: 120, items: [{ productId: "p1", qty: 1 }, { productId: "p2", qty: 1 }], productIds: ["p1", "p2"] });
    const r = await m.createOrder({ ...base, idempotencyKey: key("h"), items: [{ productId: "p1", qty: 1 }, { productId: "p2", qty: 1 }], shippingMethodId } as never, { uid: "u1", email: "u1@t.test" });
    const o = (await db.collection("orders").doc(r.orderId).get()).data()!;
    assert.equal(o.bundleDiscount, 30); assert.equal(o.total, 130); // 150 - 30 + 10 shipping
  });

  it("charges the category promotion price and re-verifies it", async () => {
    const { shippingMethodId } = await seed({ stock: 3 });
    await db.collection("promotions").doc("pr1").set({ type: "category", name: "Sale", categoryIds: ["cat1"], percent: 20, active: true });
    const r = await m.createOrder({ ...base, idempotencyKey: key("j"), items: [{ productId: "p1", qty: 1 }], shippingMethodId } as never, { uid: "u1", email: "u1@t.test" });
    const o = (await db.collection("orders").doc(r.orderId).get()).data()!;
    assert.equal(o.items[0].unitPrice, 80); assert.equal(o.total, 90); // 100 - 20% + 10 shipping
  });

  it("refunds a paid order fully and marks it refunded", async () => {
    const { shippingMethodId } = await seed({ stock: 2 });
    const r = await m.createOrder({ ...base, idempotencyKey: key("i"), items: [{ productId: "p1", qty: 1 }], shippingMethodId } as never, { uid: "u1", email: "u1@t.test" });
    await m.finalizeByReference((await db.collection("orders").doc(r.orderId).get()).data()!.paymentReference);
    await m.refundOrder(r.orderId, { reason: "test refund", restock: true }, "admin1");
    const o = (await db.collection("orders").doc(r.orderId).get()).data()!;
    assert.equal(o.paymentStatus, "refunded"); assert.equal(o.status, "refunded"); assert.equal(o.refundedTotal, 110);
    assert.equal((await db.collection("products").doc("p1").get()).data()!.stock, 2);
  });
});
