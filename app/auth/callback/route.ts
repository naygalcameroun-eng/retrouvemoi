import { NextResponse, type NextRequest } from "next/server";
import { ensureOwnerProfile } from "@/lib/owner-profile";
import { getSafeOwnerReturnPath } from "@/lib/owner-redirect";
import { getSupabaseConfig } from "@/lib/supabase-config";
import { createSupabaseServerClient } from "@/lib/supabase-server";

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url));
}

function redirectToStatus(
  request: NextRequest,
  status: string,
  nextPath: string | null,
) {
  const destination = new URL("/connexion", request.url);
  destination.searchParams.set("status", status);
  if (nextPath) {
    destination.searchParams.set("next", nextPath);
  }
  return NextResponse.redirect(destination);
}

export async function GET(request: NextRequest) {
  const nextPath = getSafeOwnerReturnPath(request.nextUrl.searchParams.get("next"));

  if (!getSupabaseConfig()) {
    return redirectToStatus(request, "configuration", nextPath);
  }

  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return redirectToStatus(request, "invalid-link", nextPath);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return redirectToStatus(request, "configuration", nextPath);
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return redirectToStatus(request, "invalid-link", nextPath);
  }

  const { data, error: userError } = await supabase.auth.getUser();
  if (userError || !data.user) {
    return redirectToStatus(request, "invalid-link", nextPath);
  }

  let profile;
  try {
    profile = await ensureOwnerProfile(data.user);
  } catch (profileError) {
    console.error("Owner profile provisioning failed.", profileError);
    return redirectToStatus(request, "profile-error", nextPath);
  }

  if (profile.role === "SUPER_ADMIN") {
    return redirectTo(request, "/administration");
  }

  if (profile.role === "TENANT_ADMIN") {
    return redirectTo(request, "/espace-client?status=invitation-accepted");
  }

  if (profile.role === "AFFILIATE") {
    return redirectTo(request, "/espace-affilie?status=invitation-accepted");
  }

  if (profile.role !== "OWNER") {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      throw signOutError;
    }
    return redirectToStatus(request, "forbidden", nextPath);
  }

  return redirectTo(request, nextPath ?? "/espace-proprietaire");
}
