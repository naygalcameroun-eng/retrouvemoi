import "server-only";

import { redirect } from "next/navigation";
import { getPrismaClient } from "@/lib/prisma";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function requireTenantAdminSession() {
  const supabase = await createSupabaseServerClient({ readOnly: true });
  if (!supabase) {
    redirect("/connexion?status=configuration");
  }

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    redirect("/connexion");
  }

  const prisma = getPrismaClient();
  const profile = await prisma.user.findUnique({
    where: { authUserId: data.user.id },
    include: { tenant: true },
  });

  if (profile?.role === "SUPER_ADMIN") {
    redirect("/administration");
  }

  if (!profile || profile.role !== "TENANT_ADMIN") {
    redirect("/connexion?status=forbidden");
  }

  return { authUser: data.user, profile, prisma };
}
