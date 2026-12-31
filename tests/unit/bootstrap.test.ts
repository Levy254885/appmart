import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shouldBootstrapAdmin } from "../../src/lib/auth/bootstrap.ts";

describe("shouldBootstrapAdmin", () => {
  const list = " Owner@Example.com , other@example.com ";
  it("grants a verified, listed email (case-insensitive)", () => assert.equal(shouldBootstrapAdmin({ email: "owner@example.com", email_verified: true }, list), true));
  it("never grants an unverified email, even if listed", () => {
    assert.equal(shouldBootstrapAdmin({ email: "owner@example.com", email_verified: false }, list), false);
    assert.equal(shouldBootstrapAdmin({ email: "owner@example.com" }, list), false);
  });
  it("ignores emails that are not listed and an empty or missing list", () => {
    assert.equal(shouldBootstrapAdmin({ email: "stranger@example.com", email_verified: true }, list), false);
    assert.equal(shouldBootstrapAdmin({ email: "owner@example.com", email_verified: true }, ""), false);
    assert.equal(shouldBootstrapAdmin({ email: "owner@example.com", email_verified: true }, undefined), false);
  });
  it("does nothing for someone who is already an admin or has no email", () => {
    assert.equal(shouldBootstrapAdmin({ email: "owner@example.com", email_verified: true, role: "admin" }, list), false);
    assert.equal(shouldBootstrapAdmin({ email_verified: true }, list), false);
  });
});
