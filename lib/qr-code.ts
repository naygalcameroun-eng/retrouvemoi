import { randomBytes } from "node:crypto";

const PUBLIC_CODE_BYTES = 24;

export function generatePublicQrCode(): string {
  return randomBytes(PUBLIC_CODE_BYTES).toString("base64url");
}
