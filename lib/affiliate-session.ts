import "server-only";

import { redirect } from "next/navigation";
import { getPrismaClient } from "@/lib/prisma";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function requireAffiliateSession() {
  const supabase = await createSupabaseServerClient({ readOnly: true });
  if (!supabase) redirect("/connexion?status=configuration");

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/connexion");

  const prisma = getPrismaClient();
  const user = await prisma.user.findUnique({
    where: { authUserId: data.user.id },
    include: { affiliate: true },
  });

  if (user?.role !== "AFFILIATE" || !user.affiliate || user.affiliate.status !== "ACTIVE") {
    redirect("/connexion?status=affiliate-forbidden");
  }

  return { authUser: data.user, profile: user, affiliate: user.affiliate, prisma };
}
