"use server";

import { redirect } from "next/navigation";
import { validateOwnerRegistration } from "@/lib/auth-validation";
import { ensureOwnerProfile } from "@/lib/owner-profile";
import { getSiteOrigin, getSupabaseConfig } from "@/lib/supabase-config";
import { getSafeOwnerReturnPath } from "@/lib/owner-redirect";
import { getPrismaClient } from "@/lib/prisma";
import { createSupabaseServerClient } from "@/lib/supabase-server";

function getFormValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function createOwnerAccount(formData: FormData) {
  const registration = validateOwnerRegistration({
    name: getFormValue(formData, "name"),
    email: getFormValue(formData, "email"),
    whatsapp: getFormValue(formData, "whatsapp"),
    password: getFormValue(formData, "password"),
    passwordConfirmation: getFormValue(formData, "passwordConfirmation"),
  });

  if (!registration.ok) {
    redirect(`/inscription?status=${registration.reason}`);
  }

  const siteOrigin = getSiteOrigin();
  if (!getSupabaseConfig() || !siteOrigin) {
    redirect("/inscription?status=configuration");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect("/inscription?status=configuration");
  }

  const { data, error } = await supabase.auth.signUp({
    email: registration.value.email,
    password: registration.value.password,
    options: {
      data: {
        name: registration.value.name,
        whatsapp: registration.value.whatsapp,
      },
      emailRedirectTo: `${siteOrigin}/auth/callback`,
    },
  });

  if (error) {
    redirect("/inscription?status=signup-error");
  }

  if (data.session && data.user) {
    try {
      await ensureOwnerProfile(data.user);
    } catch (profileError) {
      console.error("Owner profile provisioning failed.", profileError);
      redirect("/inscription?status=profile-error");
    }

    redirect("/espace-proprietaire");
  }

  redirect("/inscription?status=check-email");
}

export async function signInOwner(formData: FormData) {
  const email = getFormValue(formData, "email").trim().toLowerCase();
  const password = getFormValue(formData, "password");
  const nextPath = getSafeOwnerReturnPath(getFormValue(formData, "next"));

  if (!email || !password) {
    redirect("/connexion?status=invalid");
  }

  if (!getSupabaseConfig()) {
    redirect("/connexion?status=configuration");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect("/connexion?status=configuration");
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    redirect("/connexion?status=credentials");
  }

  const prisma = getPrismaClient();
  let profile = await prisma.user.findUnique({
    where: { authUserId: data.user.id },
    include: { tenant: true },
  });

  if (!profile) {
    try {
      profile = await ensureOwnerProfile(data.user);
    } catch (profileError) {
      console.error("Owner profile provisioning during sign-in failed.", profileError);
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        throw signOutError;
      }
      redirect("/connexion?status=profile-error");
    }
  }

  if (!profile || profile.role !== "OWNER") {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      throw signOutError;
    }
    redirect(`/connexion?status=${profile ? "forbidden" : "profile-missing"}`);
  }

  if (profile.tenant.status !== "ACTIVE") {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      throw signOutError;
    }
    redirect("/connexion?status=inactive");
  }

  redirect(nextPath ?? "/espace-proprietaire");
}

export async function signOutOwner() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect("/connexion?status=configuration");
  }

  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }

  redirect("/connexion");
}
