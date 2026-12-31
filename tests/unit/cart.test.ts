import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeCarts } from "../../src/lib/cart-merge.ts";
import { defaultCategories } from "../../src/config/default-categories.ts";

describe("mergeCarts", () => {
  it("sums the same item and keeps different variations apart", () => {
    assert.deepEqual(mergeCarts([{ productId: "a", qty: 1 }], [{ productId: "a", qty: 2 }, { productId: "a", variationId: "red", qty: 1 }]), [{ productId: "a", qty: 3 }, { productId: "a", variationId: "red", qty: 1 }]);
  });
  it("caps quantity at 99 and the cart at 50 different items", () => {
    assert.equal(mergeCarts([{ productId: "a", qty: 90 }], [{ productId: "a", qty: 50 }])[0]?.qty, 99);
    assert.equal(mergeCarts(Array.from({ length: 80 }, (_, i) => ({ productId: `p${i}`, qty: 1 }))).length, 50);
  });
  it("does not change its inputs, and merging the same two sources twice gives the same result (no doubling on refresh)", () => {
    const server = [{ productId: "a", qty: 2 }];
    const guest: Array<{ productId: string; qty: number }> = [];
    const once = mergeCarts(server, guest);
    assert.deepEqual(mergeCarts(server, guest), once);
    assert.deepEqual(server, [{ productId: "a", qty: 2 }]);
    assert.deepEqual(once, [{ productId: "a", qty: 2 }]);
  });
});

describe("standard categories", () => {
  const list = defaultCategories();
  const tops = list.filter((c) => !c.parentSlug);
  it("covers a general store: dozens of top-level categories and hundreds of subcategories", () => {
    assert.ok(tops.length >= 28 && list.length >= 250, `${tops.length} / ${list.length}`);
    for (const must of ["Phones & Tablets", "Home & Kitchen", "Women's Fashion", "Men's Fashion", "Beauty & Personal Care", "Groceries & Beverages", "Baby & Maternity", "Automotive & Motorcycle", "Office & Stationery", "Bags & Luggage"]) assert.ok(tops.some((t) => t.name === must), must);
  });
  it("has unique, valid slugs, two levels only, and parents before children", () => {
    const seen = new Set<string>();
    for (const c of list) {
      assert.match(c.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, c.slug);
      assert.ok(c.slug.length <= 100, c.slug);
      assert.ok(!seen.has(c.slug), `duplicate ${c.slug}`);
      if (c.parentSlug) assert.ok(seen.has(c.parentSlug), `${c.slug} parent first`);
      seen.add(c.slug);
    }
    for (const t of tops) assert.ok(list.filter((c) => c.parentSlug === t.slug).length >= 5, t.name);
  });
  it("has no duplicate names inside one parent", () => {
    for (const t of tops) {
      const names = list.filter((c) => c.parentSlug === t.slug).map((c) => c.name.toLowerCase());
      assert.equal(new Set(names).size, names.length, t.name);
    }
  });
});
