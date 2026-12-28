"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { validateAdminClientRegistration } from "@/lib/auth-validation";
import { requireSuperAdminSession } from "@/lib/super-admin-session";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { getSiteOrigin, getSupabaseConfig } from "@/lib/supabase-config";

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

export async function inviteB2BClient(formData: FormData) {
  const { prisma } = await requireSuperAdminSession();
  const registration = validateAdminClientRegistration({
    companyName: getFormValue(formData, "companyName"),
    contactName: getFormValue(formData, "contactName"),
    email: getFormValue(formData, "email"),
    whatsapp: getFormValue(formData, "whatsapp"),
    plan: getFormValue(formData, "plan"),
  });

  if (!registration.ok) {
    redirect("/administration?status=invalid-client-details#clients");
  }

  const siteOrigin = getSiteOrigin();
  if (
    !getSupabaseConfig() ||
    !siteOrigin ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  ) {
    redirect("/administration?status=client-invite-configuration#clients");
  }

  const existingUser = await prisma.user.findFirst({
    where: { email: { equals: registration.value.email, mode: "insensitive" } },
    select: { id: true },
  });
  if (existingUser) {
    redirect("/administration?status=client-email-in-use#clients");
  }

  const createdClient = await prisma.$transaction(async (transaction) => {
    const tenant = await transaction.tenant.create({
      data: {
        name: registration.value.companyName,
        prefix: randomBytes(6).toString("hex").toUpperCase(),
        subscriptionPlan: registration.value.plan,
        subscriptionStatus: "PENDING",
        status: "SUSPENDED",
      },
    });
    const tenantAdmin = await transaction.user.create({
      data: {
        tenantId: tenant.id,
        name: registration.value.contactName,
        email: registration.value.email,
        whatsapp: registration.value.whatsapp,
        role: "TENANT_ADMIN",
      },
      select: { id: true },
    });

    return { tenant, tenantAdmin };
  });

  const redirectUrl = new URL("/auth/callback", siteOrigin);
  redirectUrl.searchParams.set("next", "/espace-client");

  let invitedUserId: string | null = null;
  let invitationWasRejected = false;
  try {
    const { data, error } = await createSupabaseAdminClient().auth.admin.inviteUserByEmail(
      registration.value.email,
      {
        data: {
          name: registration.value.contactName,
          whatsapp: registration.value.whatsapp,
        },
        redirectTo: redirectUrl.toString(),
      },
    );

    if (error || !data.user) {
      invitationWasRejected = true;
    } else {
      invitedUserId = data.user.id;
    }
  } catch {
    console.error("The B2B invitation request did not return a confirmed result.");
  }

  if (invitationWasRejected) {
    console.error("Supabase rejected the B2B invitation request.");
    await prisma.$transaction([
      prisma.user.delete({ where: { id: createdClient.tenantAdmin.id } }),
      prisma.tenant.delete({ where: { id: createdClient.tenant.id } }),
    ]);
    redirect("/administration?status=client-invite-failed#clients");
  }

  if (!invitedUserId) {
    revalidatePath("/administration");
    redirect("/administration?status=client-invite-pending#clients");
  }

  const linkedProfile = await prisma.user.updateMany({
    where: { id: createdClient.tenantAdmin.id, authUserId: null },
    data: { authUserId: invitedUserId },
  });
  if (linkedProfile.count === 0) {
    const currentProfile = await prisma.user.findUnique({
      where: { authUserId: invitedUserId },
      select: { id: true },
    });
    if (currentProfile?.id !== createdClient.tenantAdmin.id) {
      console.error("The invited B2B account could not be linked to its client profile.");
      revalidatePath("/administration");
      redirect("/administration?status=client-invite-link-failed#clients");
    }
  }

  revalidatePath("/administration");
  redirect("/administration?status=client-invited#clients");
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
