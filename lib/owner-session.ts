import "server-only";

import { redirect } from "next/navigation";
import { getPrismaClient } from "@/lib/prisma";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function requireOwnerSession() {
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

  if (!profile || profile.role !== "OWNER") {
    redirect("/connexion?status=forbidden");
  }

  if (profile.tenant.status !== "ACTIVE") {
    redirect("/connexion?status=inactive");
  }

  return { authUser: data.user, profile, prisma };
}
