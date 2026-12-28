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

function getAuthStatusPath(
  pathname: "/connexion" | "/inscription",
  status: string,
  nextPath: string | null,
): string {
  const searchParams = new URLSearchParams({ status });
  if (nextPath) {
    searchParams.set("next", nextPath);
  }
  return `${pathname}?${searchParams.toString()}`;
}

export async function createOwnerAccount(formData: FormData) {
  const nextPath = getSafeOwnerReturnPath(getFormValue(formData, "next"));
  const registration = validateOwnerRegistration({
    name: getFormValue(formData, "name"),
    email: getFormValue(formData, "email"),
    whatsapp: getFormValue(formData, "whatsapp"),
    password: getFormValue(formData, "password"),
    passwordConfirmation: getFormValue(formData, "passwordConfirmation"),
  });

  if (!registration.ok) {
    redirect(getAuthStatusPath("/inscription", registration.reason, nextPath));
  }

  const siteOrigin = getSiteOrigin();
  if (!getSupabaseConfig() || !siteOrigin) {
    redirect(getAuthStatusPath("/inscription", "configuration", nextPath));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect(getAuthStatusPath("/inscription", "configuration", nextPath));
  }

  const emailRedirectUrl = new URL("/auth/callback", siteOrigin);
  if (nextPath) {
    emailRedirectUrl.searchParams.set("next", nextPath);
  }

  const { data, error } = await supabase.auth.signUp({
    email: registration.value.email,
    password: registration.value.password,
    options: {
      data: {
        name: registration.value.name,
        whatsapp: registration.value.whatsapp,
      },
      emailRedirectTo: emailRedirectUrl.toString(),
    },
  });

  if (error) {
    redirect(getAuthStatusPath("/inscription", "signup-error", nextPath));
  }

  if (data.session && data.user) {
    try {
      await ensureOwnerProfile(data.user);
    } catch (profileError) {
      console.error("Owner profile provisioning failed.", profileError);
      redirect(getAuthStatusPath("/inscription", "profile-error", nextPath));
    }

    redirect(nextPath ?? "/espace-proprietaire");
  }

  redirect(getAuthStatusPath("/inscription", "check-email", nextPath));
}

export async function signInOwner(formData: FormData) {
  const email = getFormValue(formData, "email").trim().toLowerCase();
  const password = getFormValue(formData, "password");
  const nextPath = getSafeOwnerReturnPath(getFormValue(formData, "next"));

  if (!email || !password) {
    redirect(getAuthStatusPath("/connexion", "invalid", nextPath));
  }

  if (!getSupabaseConfig()) {
    redirect(getAuthStatusPath("/connexion", "configuration", nextPath));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect(getAuthStatusPath("/connexion", "configuration", nextPath));
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    redirect(getAuthStatusPath("/connexion", "credentials", nextPath));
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
      redirect(getAuthStatusPath("/connexion", "profile-error", nextPath));
    }
  }

  if (profile?.role === "SUPER_ADMIN") {
    redirect("/administration");
  }

  if (profile?.role === "TENANT_ADMIN") {
    redirect("/espace-client");
  }

  if (profile?.role === "AFFILIATE") {
    redirect("/espace-affilie");
  }

  if (!profile || profile.role !== "OWNER") {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      throw signOutError;
    }
    redirect(
      getAuthStatusPath(
        "/connexion",
        profile ? "forbidden" : "profile-missing",
        nextPath,
      ),
    );
  }

  if (profile.tenant.status !== "ACTIVE") {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      throw signOutError;
    }
    redirect(getAuthStatusPath("/connexion", "inactive", nextPath));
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
