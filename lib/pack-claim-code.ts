import { createHash, randomBytes } from "node:crypto";

const PACK_CLAIM_CODE_PATTERN = /^[A-F0-9]{32}$/;

export function normalizePackClaimCode(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const code = value.replace(/[\s-]/g, "").toUpperCase();
  return PACK_CLAIM_CODE_PATTERN.test(code) ? code : null;
}

export function hashPackClaimCode(value: unknown): string | null {
  const code = normalizePackClaimCode(value);
  if (!code) {
    return null;
  }

  return createHash("sha256").update(code).digest("hex");
}

export function generatePackClaimCode(): string {
  return randomBytes(16).toString("hex").toUpperCase();
}
