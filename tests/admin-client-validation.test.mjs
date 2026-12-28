import assert from "node:assert/strict";
import test from "node:test";
import { validateAdminClientRegistration } from "../lib/auth-validation.ts";

const validInput = {
  companyName: "Entreprise Exemple",
  contactName: "Awa N.",
  email: "AWA@example.com",
  whatsapp: "+237 6 70 12 34 56",
  plan: "SAAS_MONTHLY",
};

test("normalizes a valid B2B client registration", () => {
  assert.deepEqual(validateAdminClientRegistration(validInput), {
    ok: true,
    value: {
      companyName: "Entreprise Exemple",
      contactName: "Awa N.",
      email: "awa@example.com",
      whatsapp: "+237670123456",
      plan: "SAAS_MONTHLY",
    },
  });
});

test("rejects invalid company, contact, email, phone, and plan values", () => {
  for (const [field, value, reason] of [
    ["companyName", "x", "company"],
    ["contactName", "", "name"],
    ["email", "not-an-email", "email"],
    ["whatsapp", "123", "whatsapp"],
    ["plan", "UNKNOWN", "plan"],
  ]) {
    assert.deepEqual(
      validateAdminClientRegistration({ ...validInput, [field]: value }),
      { ok: false, reason },
    );
  }
});
