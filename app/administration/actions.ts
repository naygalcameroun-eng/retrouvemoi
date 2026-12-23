"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdminSession } from "@/lib/super-admin-session";

const SUBSCRIPTION_PLANS = ["SAAS_MONTHLY", "PARTNERSHIP", "CUSTOM"] as const;
const SUBSCRIPTION_STATUSES = ["PENDING", "ACTIVE", "SUSPENDED", "CANCELLED"] as const;
const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"] as const;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getFormValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function isAllowedValue<const T extends readonly string[]>(
  value: string,
  allowedValues: T,
): value is T[number] {
  return allowedValues.some((allowedValue) => allowedValue === value);
}

export async function updateClientSubscription(formData: FormData) {
  const tenantId = getFormValue(formData, "tenantId");
  const plan = getFormValue(formData, "plan");
  const subscriptionStatus = getFormValue(formData, "subscriptionStatus");

  if (
    !UUID_PATTERN.test(tenantId) ||
    !isAllowedValue(plan, SUBSCRIPTION_PLANS) ||
    !isAllowedValue(subscriptionStatus, SUBSCRIPTION_STATUSES)
  ) {
    redirect("/administration?status=invalid-subscription#clients");
  }

  const { prisma } = await requireSuperAdminSession();
  const client = await prisma.tenant.findFirst({
    where: { id: tenantId, users: { some: { role: "TENANT_ADMIN" } } },
    select: { id: true },
  });

  if (!client) {
    redirect("/administration?status=client-not-found#clients");
  }

  await prisma.tenant.update({
    where: { id: client.id },
    data: {
      subscriptionPlan: plan,
      subscriptionStatus,
      status: subscriptionStatus === "ACTIVE" ? "ACTIVE" : "SUSPENDED",
    },
  });

  revalidatePath("/administration");
  redirect("/administration?status=subscription-updated#clients");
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
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      tenant: { is: { users: { some: { role: "TENANT_ADMIN" } } } },
    },
    select: { id: true, tenantId: true },
  });

  if (!order) {
    redirect("/administration?status=order-not-found#payments");
  }

  await prisma.order.update({
    where: { tenantId_id: { tenantId: order.tenantId, id: order.id } },
    data: { paymentStatus },
  });

  revalidatePath("/administration");
  redirect("/administration?status=payment-updated#payments");
}
