import assert from "node:assert/strict";
import test from "node:test";
import {
  generatePackSecretCode,
  hashPackSecretCode,
  verifyPackSecretCode,
} from "../lib/pack-secret-code.ts";

test("generates secure pack secret codes and verifies their bcrypt hashes", async () => {
  const secretCode = generatePackSecretCode();
  const hash = await hashPackSecretCode(secretCode);

  assert.match(secretCode, /^[A-F0-9]{32}$/);
  assert.match(hash, /^\$2[aby]\$12\$/);
  assert.equal(await verifyPackSecretCode(secretCode, hash), true);
  assert.equal(await verifyPackSecretCode(`${secretCode}X`, hash), false);
});

test("rejects malformed or out-of-range pack secrets", async () => {
  assert.equal(await verifyPackSecretCode("short", "$2b$12$invalid"), false);
  assert.equal(await verifyPackSecretCode("A".repeat(73), "$2b$12$invalid"), false);
  assert.equal(await verifyPackSecretCode("A".repeat(32), null), false);
});
