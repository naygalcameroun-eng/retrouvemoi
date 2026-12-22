import assert from "node:assert/strict";
import test from "node:test";
import { validateOwnerContact } from "../lib/auth-validation.ts";
import {
  getOwnerObjectTypeLabel,
  validateOwnerBadgeDetails,
} from "../lib/owner-dashboard-validation.ts";

test("validates and normalizes owner contact updates", () => {
  assert.deepEqual(
    validateOwnerContact({ name: "  Amina N. ", whatsapp: "+237 (699) 123-456" }),
    { ok: true, value: { name: "Amina N.", whatsapp: "+237699123456" } },
  );
  assert.deepEqual(
    validateOwnerContact({ name: "A", whatsapp: "+237699123456" }),
    { ok: false, reason: "name" },
  );
  assert.deepEqual(
    validateOwnerContact({ name: "Amina", whatsapp: "abc" }),
    { ok: false, reason: "whatsapp" },
  );
});

test("normalizes optional badge details and allows clearing them", () => {
  assert.deepEqual(
    validateOwnerBadgeDetails({
      objectType: "PHONE",
      objectLabel: "  Téléphone noir ",
      secretDetail: "  Coque bleue ",
    }),
    {
      ok: true,
      value: {
        objectType: "PHONE",
        objectLabel: "Téléphone noir",
        secretDetail: "Coque bleue",
      },
    },
  );
  assert.deepEqual(
    validateOwnerBadgeDetails({ objectType: "", objectLabel: "", secretDetail: "" }),
    { ok: true, value: { objectType: null, objectLabel: null, secretDetail: null } },
  );
});

test("rejects unknown badge types and overlong private details", () => {
  assert.deepEqual(
    validateOwnerBadgeDetails({
      objectType: "NOT_A_TYPE",
      objectLabel: "Objet",
      secretDetail: "",
    }),
    { ok: false, reason: "object-type" },
  );
  assert.deepEqual(
    validateOwnerBadgeDetails({
      objectType: "OTHER",
      objectLabel: "",
      secretDetail: "x".repeat(501),
    }),
    { ok: false, reason: "object-detail" },
  );
  assert.equal(getOwnerObjectTypeLabel("UNKNOWN"), "Type non précisé");
});
