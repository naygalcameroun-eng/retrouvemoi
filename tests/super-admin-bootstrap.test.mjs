import assert from "node:assert/strict";
import test from "node:test";
import {
  getSuperAdminBootstrapConfig,
  isSuperAdminBootstrapEmailAllowed,
  matchesSuperAdminBootstrapCredentials,
} from "../lib/super-admin-bootstrap.ts";

const token = "7D2kLm9Qx4Va6Bc8Nf3Rs5Uw1Yh0EjGp";

test("requires a valid email allowlist and a high-entropy bootstrap token", () => {
  assert.equal(getSuperAdminBootstrapConfig({}), null);
  assert.equal(
    getSuperAdminBootstrapConfig({
      SUPER_ADMIN_BOOTSTRAP_EMAIL: "admin@example.com",
      SUPER_ADMIN_BOOTSTRAP_TOKEN: "short",
    }),
    null,
  );

  assert.deepEqual(
    getSuperAdminBootstrapConfig({
      SUPER_ADMIN_BOOTSTRAP_EMAIL: " Admin@example.com ",
      SUPER_ADMIN_BOOTSTRAP_TOKEN: token,
    }),
    { email: "admin@example.com", token },
  );
});

test("allows only the configured email and exact temporary token", () => {
  const config = { email: "admin@example.com", token };

  assert.equal(isSuperAdminBootstrapEmailAllowed("ADMIN@example.com", config), true);
  assert.equal(
    matchesSuperAdminBootstrapCredentials("admin@example.com", token, config),
    true,
  );
  assert.equal(
    matchesSuperAdminBootstrapCredentials("other@example.com", token, config),
    false,
  );
  assert.equal(
    matchesSuperAdminBootstrapCredentials("admin@example.com", "x".repeat(token.length), config),
    false,
  );
  assert.equal(
    matchesSuperAdminBootstrapCredentials("admin@example.com", "é".repeat(token.length), config),
    false,
  );
});
