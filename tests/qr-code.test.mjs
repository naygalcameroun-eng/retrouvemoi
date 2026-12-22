import assert from "node:assert/strict";
import { test } from "node:test";
import { generatePublicQrCode } from "../lib/qr-code.ts";
import {
  getPublicQrCodeFromManualInput,
  getPublicQrCodeFromScan,
  isValidPublicQrCode,
} from "../lib/qr-code-format.ts";

test("generates URL-safe public codes with 192 bits of randomness", () => {
  const code = generatePublicQrCode();

  assert.equal(code.length, 32);
  assert.match(code, /^[A-Za-z0-9_-]{32}$/);
  assert.equal(isValidPublicQrCode(code), true);
});

test("rejects malformed or non-string public codes", () => {
  for (const value of [
    "",
    "short",
    "a".repeat(31),
    "a".repeat(33),
    `${"a".repeat(32)}\n`,
    "invalid/code+",
    null,
    undefined,
    42,
  ]) {
    assert.equal(isValidPublicQrCode(value), false);
  }
});

test("generates distinct codes across a batch", () => {
  const codes = new Set(
    Array.from({ length: 512 }, () => generatePublicQrCode()),
  );

  assert.equal(codes.size, 512);
});

test("accepts a code or same-origin public QR URL", () => {
  const code = generatePublicQrCode();

  assert.equal(getPublicQrCodeFromScan(code, "https://retrouvemoi.test"), code);
  assert.equal(
    getPublicQrCodeFromScan(
      `https://retrouvemoi.test/q/${code}`,
      "https://retrouvemoi.test",
    ),
    code,
  );
  assert.equal(
    getPublicQrCodeFromScan(`/q/${code}`, "https://retrouvemoi.test"),
    code,
  );
  assert.equal(
    getPublicQrCodeFromScan(` ${code} `, "https://retrouvemoi.test"),
    code,
  );
});

test("manual input accepts only the printed code, not a URL", () => {
  const code = generatePublicQrCode();

  assert.equal(getPublicQrCodeFromManualInput(` ${code} `), code);
  assert.equal(
    getPublicQrCodeFromManualInput(`https://retrouvemoi.test/q/${code}`),
    null,
  );
  assert.equal(getPublicQrCodeFromManualInput("not-a-code"), null);
});

test("rejects foreign links and malformed public QR URLs", () => {
  const code = generatePublicQrCode();

  assert.equal(
    getPublicQrCodeFromScan(`https://attacker.test/q/${code}`, "https://retrouvemoi.test"),
    null,
  );
  assert.equal(
    getPublicQrCodeFromScan("https://retrouvemoi.test/q/not-a-code", "https://retrouvemoi.test"),
    null,
  );
});
