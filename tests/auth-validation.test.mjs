import assert from "node:assert/strict";
import test from "node:test";
import { validateOwnerRegistration } from "../lib/auth-validation.ts";

const validInput = {
  name: "  Amina N. ",
  email: "  AMINA@example.com ",
  whatsapp: "+237 (699) 123-456",
  password: "a-secure-password",
  passwordConfirmation: "a-secure-password",
};

test("normalizes owner contact details before signup", () => {
  const result = validateOwnerRegistration(validInput);

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.value, {
      name: "Amina N.",
      email: "amina@example.com",
      whatsapp: "+237699123456",
      password: "a-secure-password",
    });
  }
});

test("rejects invalid phone numbers and passwords", () => {
  assert.equal(
    validateOwnerRegistration({ ...validInput, whatsapp: "not-a-number" }).ok,
    false,
  );
  assert.deepEqual(
    validateOwnerRegistration({ ...validInput, password: "short", passwordConfirmation: "short" }),
    { ok: false, reason: "password" },
  );
});

test("rejects mismatched password confirmation", () => {
  assert.deepEqual(
    validateOwnerRegistration({ ...validInput, passwordConfirmation: "another-password" }),
    { ok: false, reason: "password_mismatch" },
  );
});
