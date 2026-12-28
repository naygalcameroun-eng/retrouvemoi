"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAffiliateReferralCode } from "@/lib/affiliate-referral";
import { getPrismaClient } from "@/lib/prisma";

const packPrices = { SOLO: 1000, STUDENT: 2000, MOTO_TAXI: 3000, FAMILY: 5000 } as const;

function value(formData: FormData, key: string) {
  const raw = formData.get(key);
  return typeof raw === "string" ? raw.trim() : "";
}

export async function createShopOrder(formData: FormData) {
  const customerName = value(formData, "customerName");
  const customerWhatsapp = value(formData, "customerWhatsapp").replace(/[()\s.-]/g, "");
  const customerEmail = value(formData, "customerEmail").toLowerCase();
  const submittedAffiliateCode = value(formData, "affiliateCode").toUpperCase();
  const packType = value(formData, "packType");
  const quantity = Number(value(formData, "quantity"));

  if (
    customerName.length < 2 || customerName.length > 160 ||
    !/^\+?\d{7,15}$/.test(customerWhatsapp) ||
    (customerEmail && (customerEmail.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail))) ||
    !Object.hasOwn(packPrices, packType) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10
  ) {
    redirect("/boutique?status=invalid-order#commander");
  }

  const selectedPack = packType as keyof typeof packPrices;
  const referralCode = submittedAffiliateCode || await getAffiliateReferralCode();
  if (referralCode && !/^[A-Z0-9]{6,24}$/.test(referralCode)) {
    redirect("/boutique?status=invalid-affiliate-code#commander");
  }
  const prisma = getPrismaClient();
  const affiliate = referralCode
    ? await prisma.affiliate.findFirst({ where: { code: referralCode, status: "ACTIVE" }, select: { id: true } })
    : null;

  await prisma.order.create({
    data: {
      customerName,
      customerWhatsapp,
      customerEmail: customerEmail || null,
      packType: selectedPack,
      quantity,
      amountXaf: packPrices[selectedPack] * quantity,
      affiliateId: affiliate?.id,
    },
  });

  revalidatePath("/administration");
  redirect("/boutique?status=order-created#commander");
}
