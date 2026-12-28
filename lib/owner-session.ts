import "server-only";

import { redirect } from "next/navigation";
import { getPrismaClient } from "@/lib/prisma";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function requireOwnerSession(options?: { redirectTo?: string }) {
  const supabase = await createSupabaseServerClient({ readOnly: true });
  if (!supabase) {
    redirect("/connexion?status=configuration");
  }

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    const next = options?.redirectTo
      ? `?next=${encodeURIComponent(options.redirectTo)}`
      : "";
    redirect(`/connexion${next}`);
  }

  const prisma = getPrismaClient();
  const profile = await prisma.user.findUnique({
    where: { authUserId: data.user.id },
    include: { tenant: true },
  });

  if (profile?.role === "SUPER_ADMIN") {
    redirect("/administration");
  }

  if (profile?.role === "TENANT_ADMIN") {
    redirect("/espace-client");
  }

  if (!profile || profile.role !== "OWNER") {
    redirect("/connexion?status=forbidden");
  }

  if (profile.tenant.status !== "ACTIVE") {
    redirect("/connexion?status=inactive");
  }

  return { authUser: data.user, profile, prisma };
}
