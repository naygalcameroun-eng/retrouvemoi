import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BrandMark, SiteFooter } from "../components/site-chrome";
import { signOutOwner } from "../auth/actions";
import { getPrismaClient } from "@/lib/prisma";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export const metadata: Metadata = {
  title: "Espace propriétaire — RetrouveMoi",
  robots: { index: false, follow: false },
};

export default function OwnerSpacePage() {
  return (
    <main className="auth-page">
      <header className="owner-header section-wrap">
        <Link className="brand" href="/" aria-label="RetrouveMoi, accueil">
          <BrandMark />
          <span>
            Retrouve<span className="brand-accent">Moi</span>
          </span>
        </Link>
        <form action={signOutOwner}>
          <button className="owner-signout" type="submit">Se déconnecter</button>
        </form>
      </header>
      <Suspense fallback={<p className="owner-loading">Chargement de votre espace…</p>}>
        <OwnerDashboard />
      </Suspense>
      <SiteFooter />
    </main>
  );
}

async function OwnerDashboard() {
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

  return (
    <section className="owner-content section-wrap">
      <div className="owner-welcome">
        <p className="section-kicker">Espace propriétaire</p>
        <h1>Bonjour {profile.name}.</h1>
        <p>Votre espace RetrouveMoi est prêt. Les badges apparaîtront ici après leur attribution.</p>
      </div>
      <div className="owner-card">
        <div>
          <p className="section-kicker">Votre compte</p>
          <h2>{profile.tenant.name}</h2>
          <p>{profile.email}</p>
          <p>WhatsApp : {profile.whatsapp}</p>
        </div>
        <span className="owner-status">Espace actif</span>
      </div>
      <div className="owner-next-step">
        <span aria-hidden="true">✓</span>
        <div>
          <h2>Compte propriétaire créé</h2>
          <p>
            La génération et l’activation des packs QR restent réservées à
            l’équipe Super Admin.
          </p>
        </div>
      </div>
    </section>
  );
}
