import "server-only";

import { randomBytes } from "node:crypto";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { getPrismaClient } from "@/lib/prisma";
import { validateOwnerIdentity } from "@/lib/auth-validation";

function getMetadataString(metadata: unknown, key: string): string {
  if (typeof metadata !== "object" || metadata === null) {
    return "";
  }

  const value = (metadata as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}

export async function ensureOwnerProfile(authUser: SupabaseUser) {
  const prisma = getPrismaClient();
  const existingProfile = await prisma.user.findUnique({
    where: { authUserId: authUser.id },
    include: { tenant: true },
  });

  if (existingProfile) {
    if (existingProfile.role === "AFFILIATE" && (authUser.email_confirmed_at || authUser.confirmed_at)) {
      await prisma.affiliate.updateMany({
        where: { userId: existingProfile.id, status: "INVITED" },
        data: { status: "ACTIVE" },
      });
    }
    return existingProfile;
  }

  const invitedEmail = authUser.email?.trim().toLowerCase();
  if (invitedEmail) {
    const pendingAffiliateUser = await prisma.user.findFirst({
      where: {
        email: { equals: invitedEmail, mode: "insensitive" },
        role: "AFFILIATE",
        authUserId: null,
        affiliate: { is: { status: "INVITED" } },
      },
      include: { tenant: true },
    });

    if (pendingAffiliateUser) {
      if (!authUser.email_confirmed_at && !authUser.confirmed_at) {
        throw new Error("The affiliate invitation email must be confirmed before profile linking.");
      }

      await prisma.user.updateMany({
        where: {
          id: pendingAffiliateUser.id,
          email: { equals: invitedEmail, mode: "insensitive" },
          role: "AFFILIATE",
          authUserId: null,
        },
        data: { authUserId: authUser.id },
      });

      const linkedAffiliate = await prisma.user.findUnique({
        where: { authUserId: authUser.id },
        include: { tenant: true },
      });
      if (linkedAffiliate?.role === "AFFILIATE") {
        await prisma.affiliate.updateMany({
          where: { userId: linkedAffiliate.id, status: "INVITED" },
          data: { status: "ACTIVE" },
        });
        return linkedAffiliate;
      }

      throw new Error("The affiliate invitation could not be linked to the authenticated account.");
    }

    const pendingTenantAdmin = await prisma.user.findFirst({
      where: {
        email: { equals: invitedEmail, mode: "insensitive" },
        role: "TENANT_ADMIN",
        authUserId: null,
      },
      include: { tenant: true },
    });

    if (pendingTenantAdmin) {
      if (!authUser.email_confirmed_at && !authUser.confirmed_at) {
        throw new Error("The B2B invitation email must be confirmed before profile linking.");
      }

      await prisma.user.updateMany({
        where: {
          id: pendingTenantAdmin.id,
          email: { equals: invitedEmail, mode: "insensitive" },
          role: "TENANT_ADMIN",
          authUserId: null,
        },
        data: { authUserId: authUser.id },
      });

      const linkedProfile = await prisma.user.findUnique({
        where: { authUserId: authUser.id },
        include: { tenant: true },
      });
      if (linkedProfile) {
        return linkedProfile;
      }

      throw new Error("The B2B invitation could not be linked to the authenticated account.");
    }
  }

  const identity = validateOwnerIdentity({
    name: getMetadataString(authUser.user_metadata, "name"),
    email: authUser.email,
    whatsapp: getMetadataString(authUser.user_metadata, "whatsapp"),
  });

  if (!identity.ok) {
    throw new Error("The authenticated account is missing valid owner profile data.");
  }

  return prisma.user.upsert({
    where: { authUserId: authUser.id },
    update: {},
    create: {
      authUserId: authUser.id,
      email: identity.value.email,
      name: identity.value.name,
      whatsapp: identity.value.whatsapp,
      role: "OWNER",
      tenant: {
        create: {
          name: identity.value.name,
          prefix: randomBytes(6).toString("hex").toUpperCase(),
        },
      },
    },
    include: { tenant: true },
  });
}
