import "server-only";

import { cookies } from "next/headers";

export const AFFILIATE_REFERRAL_COOKIE = "retrouvemoi_ref";
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export async function getAffiliateReferralCode(): Promise<string | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(AFFILIATE_REFERRAL_COOKIE)?.value?.trim().toUpperCase();
  return value && /^[A-Z0-9]{6,24}$/.test(value) ? value : null;
}

export function affiliateReferralCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  };
}
