import assert from "node:assert/strict";
import test from "node:test";
import {
  generatePackClaimCode,
  hashPackClaimCode,
  normalizePackClaimCode,
} from "../lib/pack-claim-code.ts";

test("generates secure, normalized pack claim codes", () => {
  const code = generatePackClaimCode();

  assert.match(code, /^[A-F0-9]{32}$/);
  assert.equal(normalizePackClaimCode(` ${code.slice(0, 8)}-${code.slice(8)} `), code);
  assert.notEqual(generatePackClaimCode(), code);
});

test("hashes valid codes consistently and rejects malformed codes", () => {
  const code = "A1B2C3D4E5F60718293A4B5C6D7E8F90";

  assert.equal(hashPackClaimCode(code), hashPackClaimCode("a1b2c3d4-e5f60718293a4b5c6d7e8f90"));
  assert.equal(hashPackClaimCode(code)?.length, 64);
  assert.equal(hashPackClaimCode("too-short"), null);
  assert.equal(hashPackClaimCode(null), null);
});
