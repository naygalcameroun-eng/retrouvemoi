import { createHmac } from "node:crypto";
import { isIP } from "node:net";

export function normalizeFinderPhone(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const phone = value.trim().replace(/[()\s.-]/g, "");
  return /^\+?\d{7,15}$/.test(phone) ? phone : null;
}

export function hashFinderPhone(phone: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`finder-phone:${phone.replace(/\D/g, "")}`)
    .digest("hex");
}

export function hashFinderIp(ip: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`finder-ip:${ip.toLowerCase()}`)
    .digest("hex");
}

export function getClientIp(
  headers: Pick<Headers, "get">,
): string | null {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp && isIP(realIp)) {
    return realIp;
  }

  const forwardedIps = headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((ip) => ip.trim());

  return forwardedIps?.find((ip) => isIP(ip)) ?? null;
}
