import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteFooter, SiteHeader } from "../components/site-chrome";
import { AuthMessage } from "../auth/auth-message";
import { createOwnerAccount } from "../auth/actions";
import { getSafeOwnerReturnPath } from "@/lib/owner-redirect";

export const metadata: Metadata = {
  title: "Créer un compte propriétaire — RetrouveMoi",
  description: "Créez votre espace propriétaire RetrouveMoi.",
};

type SignupPageProps = {
  searchParams: Promise<{ status?: string; next?: string }>;
};

export default function SignupPage({ searchParams }: SignupPageProps) {
  return (
    <main className="auth-page">
      <SiteHeader />
      <section className="auth-content section-wrap">
        <div className="auth-intro">
          <p className="section-kicker">Espace propriétaire</p>
          <h1>Créez votre espace en toute simplicité.</h1>
          <p>
            Votre compte vous permettra de gérer vos badges et de suivre les
            objets signalés. Les packs et QR sont préparés par notre équipe.
          </p>
        </div>

        <div className="auth-card">
          <div className="auth-card-heading">
            <p className="section-kicker">Inscription</p>
            <h2>Créer un compte</h2>
            <p>Les champs marqués d’un astérisque sont obligatoires.</p>
          </div>
          <Suspense fallback={null}>
            <AuthMessage page="signup" searchParams={searchParams} />
          </Suspense>
          <Suspense fallback={null}>
            <SignupForm searchParams={searchParams} />
          </Suspense>
          <Suspense fallback={null}>
            <SignupSwitch searchParams={searchParams} />
          </Suspense>
          <p className="auth-privacy">
            Votre mot de passe est géré par Supabase et n’est pas stocké dans
            notre base applicative.
          </p>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}

async function SignupForm({ searchParams }: SignupPageProps) {
  const { next } = await searchParams;
  const nextPath = getSafeOwnerReturnPath(next);

  return (
    <form action={createOwnerAccount} className="auth-form">
      {nextPath && <input name="next" type="hidden" value={nextPath} />}
      <div className="auth-field">
        <label htmlFor="owner-name">Nom complet *</label>
        <input
          autoComplete="name"
          id="owner-name"
          maxLength={160}
          name="name"
          required
        />
      </div>
      <div className="auth-field">
        <label htmlFor="owner-email">Adresse e-mail *</label>
        <input
          autoComplete="email"
          id="owner-email"
          maxLength={320}
          name="email"
          required
          type="email"
        />
      </div>
      <div className="auth-field">
        <label htmlFor="owner-whatsapp">Numéro WhatsApp *</label>
        <input
          autoComplete="tel"
          id="owner-whatsapp"
          maxLength={32}
          name="whatsapp"
          placeholder="+237 6XX XXX XXX"
          required
          type="tel"
        />
      </div>
      <div className="auth-field">
        <label htmlFor="owner-password">Mot de passe *</label>
        <input
          autoComplete="new-password"
          id="owner-password"
          maxLength={128}
          minLength={12}
          name="password"
          required
          type="password"
        />
        <span>12 caractères minimum.</span>
      </div>
      <div className="auth-field">
        <label htmlFor="owner-password-confirmation">Confirmer le mot de passe *</label>
        <input
          autoComplete="new-password"
          id="owner-password-confirmation"
          maxLength={128}
          minLength={12}
          name="passwordConfirmation"
          required
          type="password"
        />
      </div>
      <button className="button button-primary auth-submit" type="submit">
        Créer mon espace <span aria-hidden="true">→</span>
      </button>
    </form>
  );
}

async function SignupSwitch({ searchParams }: SignupPageProps) {
  const { next } = await searchParams;
  const nextPath = getSafeOwnerReturnPath(next);
  const loginHref = nextPath
    ? `/connexion?next=${encodeURIComponent(nextPath)}`
    : "/connexion";

  return (
    <p className="auth-switch">
      Vous avez déjà un compte ? <Link href={loginHref}>Se connecter</Link>
    </p>
  );
}
