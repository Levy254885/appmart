// Run: npm run test:rules   (starts the Firestore emulator; needs Java)
import { readFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";

let env: RulesTestEnvironment;

before(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-shop", firestore: { rules: readFileSync("firestore.rules", "utf8") } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "products/live"), { status: "published", sellingPrice: 10 });
    await setDoc(doc(db, "products/hidden"), { status: "draft", sellingPrice: 10 });
    await setDoc(doc(db, "orders/o1"), { customerId: "alice", total: 50, paymentStatus: "pending" });
    await setDoc(doc(db, "users/alice"), { name: "Alice", role: "customer" });
    await setDoc(doc(db, "wishlists/alice"), { productIds: ["live"] });
    await setDoc(doc(db, "suppliers/s1"), { name: "Supplier" });
    await setDoc(doc(db, "payments/p1"), { amount: 50 });
    await setDoc(doc(db, "reviews/r-ok"), { status: "approved", userId: "alice", productId: "live", rating: 5 });
    await setDoc(doc(db, "reviews/r-wait"), { status: "pending", userId: "alice", productId: "live", rating: 1 });
    await setDoc(doc(db, "supplier_orders/so1"), { orderId: "o1", status: "pending" });
    await setDoc(doc(db, "fulfilments/o1"), { status: "awaiting_supplier" });
  });
});
after(async () => env.cleanup());

const customer = () => env.authenticatedContext("alice", { role: "customer" }).firestore();
const other = () => env.authenticatedContext("mallory", { role: "customer" }).firestore();
const admin = () => env.authenticatedContext("boss", { role: "admin" }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe("catalogue", () => {
  it("anyone can read published products", () => assertSucceeds(getDoc(doc(anon(), "products/live"))));
  it("drafts are hidden from customers", () => assertFails(getDoc(doc(customer(), "products/hidden"))));
  it("admins can read drafts", () => assertSucceeds(getDoc(doc(admin(), "products/hidden"))));
  it("customers cannot change prices", () => assertFails(updateDoc(doc(customer(), "products/live"), { sellingPrice: 1 })));
});

describe("orders and payments", () => {
  it("customer reads own order", () => assertSucceeds(getDoc(doc(customer(), "orders/o1"))));
  it("customer cannot read another customer's order", () => assertFails(getDoc(doc(other(), "orders/o1"))));
  it("customer cannot mark an order paid", () => assertFails(updateDoc(doc(customer(), "orders/o1"), { paymentStatus: "paid" })));
  it("customer cannot create orders directly", () => assertFails(setDoc(doc(customer(), "orders/o2"), { customerId: "alice", paymentStatus: "paid" })));
  it("customer cannot read payments", () => assertFails(getDoc(doc(customer(), "payments/p1"))));
  it("admin can read payments", () => assertSucceeds(getDoc(doc(admin(), "payments/p1"))));
});

describe("users and roles", () => {
  it("customer reads own profile", () => assertSucceeds(getDoc(doc(customer(), "users/alice"))));
  it("customer cannot read another profile", () => assertFails(getDoc(doc(other(), "users/alice"))));
  it("customer cannot grant themselves admin", () => assertFails(updateDoc(doc(customer(), "users/alice"), { role: "admin" })));
  it("a role field in a client profile does not grant admin", () =>
    assertFails(getDoc(doc(env.authenticatedContext("mallory", {}).firestore(), "suppliers/s1"))));
  it("wishlist is owner-readable only", async () => {
    await assertSucceeds(getDoc(doc(customer(), "wishlists/alice")));
    await assertFails(getDoc(doc(other(), "wishlists/alice")));
  });
});

describe("commerce internals", () => {
  it("customers cannot read the shipping table, counters or checkout keys", async () => {
    await assertFails(getDoc(doc(customer(), "shipping_methods/x")));
    await assertFails(getDoc(doc(customer(), "counters/orders-2027")));
    await assertFails(getDoc(doc(customer(), "checkout_keys/alice_k")));
  });
  it("customers cannot write their own cart (prices are server-side anyway)", () => assertFails(setDoc(doc(customer(), "carts/alice"), { items: [] })));
});

describe("reviews and fulfilment", () => {
  it("anyone can read approved reviews", () => assertSucceeds(getDoc(doc(anon(), "reviews/r-ok"))));
  it("pending reviews are visible only to their author and admins", async () => {
    await assertFails(getDoc(doc(anon(), "reviews/r-wait")));
    await assertFails(getDoc(doc(other(), "reviews/r-wait")));
    await assertSucceeds(getDoc(doc(customer(), "reviews/r-wait")));
    await assertSucceeds(getDoc(doc(admin(), "reviews/r-wait")));
  });
  it("customers cannot write reviews or approve their own", async () => {
    await assertFails(setDoc(doc(customer(), "reviews/new"), { status: "approved", userId: "alice", rating: 5 }));
    await assertFails(updateDoc(doc(customer(), "reviews/r-wait"), { status: "approved" }));
  });
  it("supplier orders and fulfilments are admin-only", async () => {
    await assertFails(getDoc(doc(customer(), "supplier_orders/so1")));
    await assertFails(getDoc(doc(customer(), "fulfilments/o1")));
    await assertSucceeds(getDoc(doc(admin(), "supplier_orders/so1")));
  });
});

describe("growth features are server-only", () => {
  it("customers cannot read or write referral, affiliate, bundle or search-term data", async () => {
    for (const path of ["referral_codes/REF-ABCDEFGH", "referral_redemptions/alice", "affiliates/PARTNER", "affiliate_commissions/o1", "bundles/b1", "search_terms/tea"]) await assertFails(getDoc(doc(customer(), path)));
    await assertFails(setDoc(doc(customer(), "referral_codes/REF-ZZZZZZZZ"), { uid: "alice" }));
    await assertFails(setDoc(doc(customer(), "coupons/MINE"), { type: "percent", value: 100, active: true }));
  });
});

describe("back office", () => {
  it("customers cannot read suppliers", () => assertFails(getDoc(doc(customer(), "suppliers/s1"))));
  it("admins can read suppliers", () => assertSucceeds(getDoc(doc(admin(), "suppliers/s1"))));
  it("admins cannot write from the client either", () => assertFails(setDoc(doc(admin(), "suppliers/s2"), { name: "x" })));
});
