import { NextResponse, type NextRequest } from "next/server";
import { ensureOwnerProfile } from "@/lib/owner-profile";
import { getSupabaseConfig } from "@/lib/supabase-config";
import { createSupabaseServerClient } from "@/lib/supabase-server";

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url));
}

export async function GET(request: NextRequest) {
  if (!getSupabaseConfig()) {
    return redirectTo(request, "/connexion?status=configuration");
  }

  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return redirectTo(request, "/connexion?status=invalid-link");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return redirectTo(request, "/connexion?status=configuration");
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return redirectTo(request, "/connexion?status=invalid-link");
  }

  const { data, error: userError } = await supabase.auth.getUser();
  if (userError || !data.user) {
    return redirectTo(request, "/connexion?status=invalid-link");
  }

  try {
    await ensureOwnerProfile(data.user);
  } catch (profileError) {
    console.error("Owner profile provisioning failed.", profileError);
    return redirectTo(request, "/connexion?status=profile-error");
  }

  return redirectTo(request, "/espace-proprietaire");
}
