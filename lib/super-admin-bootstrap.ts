import { timingSafeEqual } from "node:crypto";

export type SuperAdminBootstrapConfig = {
  email: string;
  token: string;
};

export function getSuperAdminBootstrapConfig(
  env: NodeJS.ProcessEnv = process.env,
): SuperAdminBootstrapConfig | null {
  const email = env.SUPER_ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const token = env.SUPER_ADMIN_BOOTSTRAP_TOKEN?.trim();

  if (
    !email ||
    !email.includes("@") ||
    !token ||
    !/^[A-Za-z0-9_-]{32,}$/.test(token)
  ) {
    return null;
  }

  return { email, token };
}

export function matchesSuperAdminBootstrapCredentials(
  email: string | null | undefined,
  submittedToken: string,
  config: SuperAdminBootstrapConfig,
): boolean {
  if (
    !isSuperAdminBootstrapEmailAllowed(email, config) ||
    !/^[A-Za-z0-9_-]+$/.test(submittedToken) ||
    submittedToken.length !== config.token.length
  ) {
    return false;
  }

  return timingSafeEqual(
    Buffer.from(submittedToken, "utf8"),
    Buffer.from(config.token, "utf8"),
  );
}

export function isSuperAdminBootstrapEmailAllowed(
  email: string | null | undefined,
  config: SuperAdminBootstrapConfig,
): boolean {
  return email?.trim().toLowerCase() === config.email;
}
