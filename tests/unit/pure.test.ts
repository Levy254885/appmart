import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calcMargin } from "../../src/lib/pricing/margin.ts";
import { slugify, SLUG_PATTERN } from "../../src/lib/utils/slug.ts";
import { buildSearchKeywords, tokenize } from "../../src/lib/search/keywords.ts";
import { discountPercent } from "../../src/lib/utils/format.ts";
import { safeNext } from "../../src/lib/auth/redirect.ts";
import { parseRole } from "../../src/lib/auth/roles.ts";

describe("calcMargin", () => {
  it("computes profit and margin", () => assert.deepEqual(calcMargin(150, 100), { profit: 50, marginPct: 33.3 }));
  it("handles a loss", () => assert.deepEqual(calcMargin(80, 100), { profit: -20, marginPct: -25 }));
  it("returns null margin when price is zero", () => assert.equal(calcMargin(0, 10).marginPct, null));
  it("avoids float noise", () => assert.equal(calcMargin(0.3, 0.1).profit, 0.2));
});

describe("slugify", () => {
  it("lowercases and hyphenates", () => assert.equal(slugify("Men's Sneakers, Size 42!"), "men-s-sneakers-size-42"));
  it("strips accents", () => assert.equal(slugify("Crème Brûlée Set"), "creme-brulee-set"));
  it("produces valid slugs", () => assert.ok(SLUG_PATTERN.test(slugify("  --Hello   World--  "))));
  it("is empty for symbols only", () => assert.equal(slugify("***"), ""));
  it("never ends with a hyphen after truncation", () => assert.ok(!slugify("a ".repeat(60)).endsWith("-")));
});

describe("search keywords", () => {
  it("tokenizes and de-duplicates", () => assert.deepEqual(tokenize("Blue blue Shirt!"), ["blue", "shirt"]));
  it("adds prefixes for partial matches", () => {
    const k = buildSearchKeywords("Sneakers");
    assert.ok(k.includes("sne") && k.includes("sneak") && k.includes("sneakers"));
  });
  it("ignores undefined fields", () => assert.ok(buildSearchKeywords("Lamp", undefined).includes("lamp")));
});

describe("discountPercent", () => {
  it("rounds", () => assert.equal(discountPercent(75, 100), 25));
  it("is null without a higher compare-at", () => {
    assert.equal(discountPercent(100, 100), null);
    assert.equal(discountPercent(100, undefined), null);
  });
});

describe("safeNext (open-redirect guard)", () => {
  it("allows relative paths", () => assert.equal(safeNext("/wishlist"), "/wishlist"));
  it("blocks absolute and protocol-relative URLs", () => {
    assert.equal(safeNext("https://evil.test"), "/account/profile");
    assert.equal(safeNext("//evil.test"), "/account/profile");
    assert.equal(safeNext("/\\evil.test"), "/account/profile");
  });
  it("defaults when missing", () => assert.equal(safeNext(undefined), "/account/profile"));
});

describe("parseRole", () => {
  it("accepts only known elevated roles", () => {
    assert.equal(parseRole("admin"), "admin");
    assert.equal(parseRole("supplier"), "supplier");
  });
  it("defaults everything else to customer", () => {
    for (const v of [undefined, null, "root", "ADMIN", 1, {}]) assert.equal(parseRole(v), "customer");
  });
});
