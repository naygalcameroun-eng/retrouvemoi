"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { matchesSuperAdminBootstrapCredentials, getSuperAdminBootstrapConfig } from "@/lib/super-admin-bootstrap";
import { requireOwnerSession } from "@/lib/owner-session";

function getSubmittedToken(formData: FormData): string {
  const value = formData.get("token");
  return typeof value === "string" ? value : "";
}

export async function bootstrapFirstSuperAdmin(formData: FormData) {
  const { authUser, profile, prisma } = await requireOwnerSession();
  const config = getSuperAdminBootstrapConfig();

  if (!config || !authUser.email_confirmed_at) {
    redirect("/administration/initialiser?status=unavailable");
  }

  if (
    !matchesSuperAdminBootstrapCredentials(
      authUser.email,
      getSubmittedToken(formData),
      config,
    )
  ) {
    redirect("/administration/initialiser?status=invalid");
  }

  const result = await prisma.$transaction(async (transaction) => {
    const lockKey = "super-admin-bootstrap-v1";
    await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

    const existingAdminCount = await transaction.user.count({
      where: { role: "SUPER_ADMIN" },
    });
    if (existingAdminCount > 0) {
      return "already-configured";
    }

    const updatedProfile = await transaction.user.updateMany({
      where: {
        id: profile.id,
        authUserId: authUser.id,
        role: "OWNER",
      },
      data: { role: "SUPER_ADMIN" },
    });

    return updatedProfile.count === 1 ? "created" : "profile-changed";
  });

  if (result !== "created") {
    redirect("/administration/initialiser?status=unavailable");
  }

  revalidatePath("/administration");
  redirect("/administration?status=bootstrap-complete");
}
