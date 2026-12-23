import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

export function generatePackSecretCode(): string {
  return randomBytes(16).toString("hex").toUpperCase();
}

export function hashPackSecretCode(secretCode: string): Promise<string> {
  const normalizedCode = secretCode.trim();
  if (normalizedCode.length < 12 || normalizedCode.length > 72) {
    throw new Error("Pack secret codes must contain between 12 and 72 characters.");
  }

  return bcrypt.hash(normalizedCode, 12);
}

export function verifyPackSecretCode(
  secretCode: unknown,
  secretHash: unknown,
): Promise<boolean> {
  if (
    typeof secretCode !== "string" ||
    secretCode.trim().length < 12 ||
    secretCode.trim().length > 72 ||
    typeof secretHash !== "string" ||
    !/^\$2[aby]\$\d{2}\$/.test(secretHash)
  ) {
    return Promise.resolve(false);
  }

  return bcrypt.compare(secretCode.trim(), secretHash);
}
