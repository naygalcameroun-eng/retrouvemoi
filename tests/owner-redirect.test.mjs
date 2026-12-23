import assert from "node:assert/strict";
import test from "node:test";
import { getSafeOwnerReturnPath } from "../lib/owner-redirect.ts";

const publicCode = "A".repeat(32);

test("allows only safe owner and activation return paths", () => {
  assert.equal(
    getSafeOwnerReturnPath(`/activation/${publicCode}?status=ignored`),
    `/activation/${publicCode}`,
  );
  assert.equal(
    getSafeOwnerReturnPath(`/espace-proprietaire?activationCode=${publicCode}`),
    `/espace-proprietaire?activationCode=${publicCode}#activation`,
  );
  assert.equal(getSafeOwnerReturnPath("/espace-proprietaire"), "/espace-proprietaire");
});

test("rejects external, malformed, and unapproved return paths", () => {
  assert.equal(getSafeOwnerReturnPath("https://example.com"), null);
  assert.equal(getSafeOwnerReturnPath("//example.com"), null);
  assert.equal(getSafeOwnerReturnPath("/activation/invalid"), null);
  assert.equal(getSafeOwnerReturnPath("/admin"), null);
});
