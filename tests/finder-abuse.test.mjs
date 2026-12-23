import assert from "node:assert/strict";
import test from "node:test";
import {
  getClientIp,
  hashFinderIp,
  hashFinderPhone,
  normalizeFinderPhone,
} from "../lib/finder-abuse.ts";

test("normalizes finder phone values and hashes equivalent formats identically", () => {
  const phone = normalizeFinderPhone("+237 (699) 123-456");

  assert.equal(phone, "+237699123456");
  assert.equal(normalizeFinderPhone("invalid"), null);
  assert.equal(hashFinderPhone(phone, "secret"), hashFinderPhone("237699123456", "secret"));
  assert.notEqual(hashFinderPhone(phone, "secret"), hashFinderPhone(phone, "other-secret"));
});

test("hashes client IPs and extracts a valid proxy address", () => {
  assert.equal(
    getClientIp(new Headers({ "x-real-ip": "203.0.113.9" })),
    "203.0.113.9",
  );
  assert.equal(
    getClientIp(new Headers({ "x-forwarded-for": "bad, 198.51.100.8" })),
    "198.51.100.8",
  );
  assert.equal(getClientIp(new Headers({ "x-real-ip": "not-an-ip" })), null);
  assert.notEqual(
    hashFinderIp("203.0.113.9", "secret"),
    "203.0.113.9",
  );
});
