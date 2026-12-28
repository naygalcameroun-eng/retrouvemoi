import "server-only";

import { redirect } from "next/navigation";
import { getPrismaClient } from "@/lib/prisma";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function requireSuperAdminSession() {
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
    select: { id: true, tenantId: true, name: true, email: true, role: true },
  });

  if (!profile || profile.role !== "SUPER_ADMIN") {
    redirect("/espace-proprietaire?status=admin-forbidden");
  }

  return { authUser: data.user, profile, prisma };
}
