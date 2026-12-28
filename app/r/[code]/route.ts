import { NextResponse, type NextRequest } from "next/server";
import { affiliateReferralCookieOptions, AFFILIATE_REFERRAL_COOKIE } from "@/lib/affiliate-referral";
import { getPrismaClient } from "@/lib/prisma";

export async function GET(request: NextRequest, context: { params: Promise<{ code: string }> }) {
  const { code: rawCode } = await context.params;
  const code = rawCode.trim().toUpperCase();
  const affiliate = await getPrismaClient().affiliate.findUnique({
    where: { code },
    select: { status: true },
  });

  const response = NextResponse.redirect(new URL("/boutique", request.url));
  if (affiliate?.status === "ACTIVE" && /^[A-Z0-9]{6,24}$/.test(code)) {
    response.cookies.set(AFFILIATE_REFERRAL_COOKIE, code, affiliateReferralCookieOptions());
  }
  return response;
}
