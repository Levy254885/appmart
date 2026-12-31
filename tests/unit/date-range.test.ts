import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dayKey, resolveRange } from "../../src/lib/utils/date-range.ts";

const now = new Date("2027-03-15T13:45:00Z");
const span = (r: ReturnType<typeof resolveRange>) => `${dayKey(r.from)}..${dayKey(new Date(r.to.getTime() - 1))} (${r.days}d)`;

describe("resolveRange", () => {
  it("today", () => assert.equal(span(resolveRange("today", undefined, undefined, now)), "2027-03-15..2027-03-15 (1d)"));
  it("yesterday", () => assert.equal(span(resolveRange("yesterday", undefined, undefined, now)), "2027-03-14..2027-03-14 (1d)"));
  it("7d includes today", () => assert.equal(span(resolveRange("7d", undefined, undefined, now)), "2027-03-09..2027-03-15 (7d)"));
  it("30d and 90d lengths", () => {
    assert.equal(resolveRange("30d", undefined, undefined, now).days, 30);
    assert.equal(resolveRange("90d", undefined, undefined, now).days, 90);
  });
  it("custom range is inclusive of the end day", () => assert.equal(span(resolveRange("custom", "2027-02-01", "2027-02-10", now)), "2027-02-01..2027-02-10 (10d)"));
  it("custom range swaps reversed dates", () => assert.equal(span(resolveRange("custom", "2027-02-10", "2027-02-01", now)), "2027-02-01..2027-02-10 (10d)"));
  it("falls back to 30d for bad custom input", () => {
    for (const [a, b] of [["nope", "2027-02-01"], [undefined, undefined], ["2025-01-01", "2027-01-01"]] as const) {
      const r = resolveRange("custom", a, b, now);
      assert.equal(r.key, "30d");
    }
  });
  it("falls back to 30d for unknown keys", () => assert.equal(resolveRange("weird", undefined, undefined, now).key, "30d"));
});
