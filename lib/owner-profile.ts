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
    return existingProfile;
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
