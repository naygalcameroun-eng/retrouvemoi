"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTenantAdminSession } from "@/lib/tenant-admin-session";
import { createSupabaseServerClient } from "@/lib/supabase-server";

function getFormValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function setTenantAdminPassword(formData: FormData) {
  await requireTenantAdminSession();

  const password = getFormValue(formData, "password");
  const passwordConfirmation = getFormValue(formData, "passwordConfirmation");
  if (password.length < 12 || password.length > 128) {
    redirect("/espace-client?status=password-invalid#security");
  }
  if (password !== passwordConfirmation) {
    redirect("/espace-client?status=password-mismatch#security");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect("/connexion?status=configuration");
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    redirect("/espace-client?status=password-update-failed#security");
  }

  revalidatePath("/espace-client");
  redirect("/espace-client?status=password-updated#security");
}
