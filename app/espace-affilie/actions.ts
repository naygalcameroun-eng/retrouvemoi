"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAffiliateSession } from "@/lib/affiliate-session";
import { createSupabaseServerClient } from "@/lib/supabase-server";

function value(formData: FormData, key: string) {
  const raw = formData.get(key);
  return typeof raw === "string" ? raw : "";
}

export async function setAffiliatePassword(formData: FormData) {
  await requireAffiliateSession();
  const password = value(formData, "password");
  const confirmation = value(formData, "passwordConfirmation");
  if (password.length < 12 || password.length > 128) redirect("/espace-affilie?status=password-invalid#security");
  if (password !== confirmation) redirect("/espace-affilie?status=password-mismatch#security");

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/connexion?status=configuration");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect("/espace-affilie?status=password-update-failed#security");

  revalidatePath("/espace-affilie");
  redirect("/espace-affilie?status=password-updated#security");
}
