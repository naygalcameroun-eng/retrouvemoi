"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdminSession } from "@/lib/super-admin-session";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { getSiteOrigin, getSupabaseConfig } from "@/lib/supabase-config";

const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"] as const;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getFormValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function isAllowedValue<const T extends readonly string[]>(value: string, allowedValues: T): value is T[number] {
  return allowedValues.includes(value);
}

export async function inviteAffiliate(formData: FormData) {
  const { profile, prisma } = await requireSuperAdminSession();
  const name = getFormValue(formData, "name");
  const email = getFormValue(formData, "email").toLowerCase();
  const whatsapp = getFormValue(formData, "whatsapp").replace(/[()\s.-]/g, "");
  if (name.length < 2 || name.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320 || !/^\+?\d{7,15}$/.test(whatsapp)) {
    redirect("/administration?status=invalid-affiliate#affiliates");
  }

  const siteOrigin = getSiteOrigin();
  if (!getSupabaseConfig() || !siteOrigin || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    redirect("/administration?status=affiliate-invite-configuration#affiliates");
  }
  if (await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { id: true } })) {
    redirect("/administration?status=affiliate-email-in-use#affiliates");
  }

  const code = randomBytes(8).toString("hex").toUpperCase();
  const created = await prisma.$transaction(async (transaction) => {
    const user = await transaction.user.create({
      data: { tenantId: profile.tenantId, name, email, whatsapp, role: "AFFILIATE" },
      select: { id: true },
    });
    const affiliate = await transaction.affiliate.create({ data: { userId: user.id, code } });
    return { userId: user.id, affiliateId: affiliate.id };
  });

  const redirectUrl = new URL("/auth/callback", siteOrigin);
  redirectUrl.searchParams.set("next", "/espace-affilie");
  try {
    const { data, error } = await createSupabaseAdminClient().auth.admin.inviteUserByEmail(email, {
      data: { name, whatsapp, account_type: "affiliate" },
      redirectTo: redirectUrl.toString(),
    });
    if (error || !data.user) {
      await prisma.user.delete({ where: { id: created.userId } });
      redirect("/administration?status=affiliate-invite-failed#affiliates");
    }
    await prisma.user.update({ where: { id: created.userId }, data: { authUserId: data.user.id } });
  } catch (error) {
    if (error instanceof Error && error.message.includes("NEXT_REDIRECT")) throw error;
    await prisma.user.delete({ where: { id: created.userId } }).catch(() => undefined);
    console.error("The affiliate invitation request did not return a confirmed result.");
    redirect("/administration?status=affiliate-invite-failed#affiliates");
  }

  revalidatePath("/administration");
  redirect("/administration?status=affiliate-invited#affiliates");
}

export async function updateClientOrderPayment(formData: FormData) {
  const orderId = getFormValue(formData, "orderId");
  const paymentStatus = getFormValue(formData, "paymentStatus");

  if (
    !UUID_PATTERN.test(orderId) ||
    !isAllowedValue(paymentStatus, PAYMENT_STATUSES)
  ) {
    redirect("/administration?status=invalid-payment#payments");
  }

  const { prisma } = await requireSuperAdminSession();
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true, affiliateId: true, amountXaf: true } });

  if (!order) {
    redirect("/administration?status=order-not-found#payments");
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.order.update({ where: { id: order.id }, data: { paymentStatus } });
    if (!order.affiliateId) return;
    if (paymentStatus === "PAID") {
      await transaction.affiliateCommission.upsert({
        where: { orderId: order.id },
        create: { affiliateId: order.affiliateId, orderId: order.id, rateBps: 1000, amountXaf: Math.floor(order.amountXaf / 10) },
        update: { affiliateId: order.affiliateId, status: "PENDING", paidAt: null, amountXaf: Math.floor(order.amountXaf / 10) },
      });
    } else {
      await transaction.affiliateCommission.updateMany({ where: { orderId: order.id }, data: { status: "VOID", paidAt: null } });
    }
  });

  revalidatePath("/administration");
  redirect("/administration?status=payment-updated#payments");
}

export async function markAffiliateCommissionPaid(formData: FormData) {
  const commissionId = getFormValue(formData, "commissionId");
  if (!UUID_PATTERN.test(commissionId)) redirect("/administration?status=invalid-commission#commissions");
  const { prisma } = await requireSuperAdminSession();
  const updated = await prisma.affiliateCommission.updateMany({
    where: { id: commissionId, status: "PENDING" },
    data: { status: "PAID", paidAt: new Date() },
  });
  if (updated.count === 0) redirect("/administration?status=commission-not-found#commissions");
  revalidatePath("/administration");
  revalidatePath("/espace-affilie");
  redirect("/administration?status=commission-paid#commissions");
}
