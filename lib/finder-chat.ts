import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function createFinderAccessToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashFinderAccessToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function verifyFinderAccessToken(
  token: unknown,
  storedHash: unknown,
): boolean {
  if (
    typeof token !== "string" ||
    !/^[A-Za-z0-9_-]{43}$/.test(token) ||
    typeof storedHash !== "string" ||
    !/^[a-f0-9]{64}$/.test(storedHash)
  ) {
    return false;
  }

  const expectedHash = Buffer.from(storedHash, "hex");
  const suppliedHash = Buffer.from(hashFinderAccessToken(token), "hex");
  return timingSafeEqual(expectedHash, suppliedHash);
}

export function getFinderChatCookieName(reportId: string): string {
  return `rm_finder_chat_${reportId}`;
}
