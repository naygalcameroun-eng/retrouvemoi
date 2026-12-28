import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteFooter, SiteHeader } from "../components/site-chrome";
import { AuthMessage } from "../auth/auth-message";
import { signInOwner } from "../auth/actions";
import { getSafeOwnerReturnPath } from "@/lib/owner-redirect";

export const metadata: Metadata = {
  title: "Connexion — RetrouveMoi",
  description: "Connectez-vous à votre espace propriétaire ou professionnel RetrouveMoi.",
};

type LoginPageProps = {
  searchParams: Promise<{ status?: string; next?: string }>;
};

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main className="auth-page">
      <SiteHeader />
      <section className="auth-content auth-content-login section-wrap">
        <div className="auth-intro">
          <p className="section-kicker">Espace RetrouveMoi</p>
          <h1>Retrouvez vos badges au même endroit.</h1>
          <p>Connectez-vous pour accéder à votre espace RetrouveMoi.</p>
        </div>

        <div className="auth-card">
          <div className="auth-card-heading">
            <p className="section-kicker">Bienvenue</p>
            <h2>Se connecter</h2>
            <p>Entrez les identifiants associés à votre compte.</p>
          </div>
          <Suspense fallback={null}>
            <AuthMessage page="login" searchParams={searchParams} />
          </Suspense>
          <Suspense fallback={null}>
            <LoginForm searchParams={searchParams} />
          </Suspense>
          <Suspense fallback={null}>
            <LoginSwitch searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}

async function LoginSwitch({ searchParams }: LoginPageProps) {
  const { next } = await searchParams;
  const nextPath = getSafeOwnerReturnPath(next);
  const signupHref = nextPath
    ? `/inscription?next=${encodeURIComponent(nextPath)}`
    : "/inscription";

  return (
    <p className="auth-switch">
      Vous êtes propriétaire et n’avez pas encore de compte ? <Link href={signupHref}>Créer un compte</Link>
    </p>
  );
}

async function LoginForm({ searchParams }: LoginPageProps) {
  const { next } = await searchParams;
  const nextPath = getSafeOwnerReturnPath(next);

  return (
    <form action={signInOwner} className="auth-form">
      {nextPath && <input name="next" type="hidden" value={nextPath} />}
      <div className="auth-field">
        <label htmlFor="login-email">Adresse e-mail</label>
        <input
          autoComplete="email"
          id="login-email"
          maxLength={320}
          name="email"
          required
          type="email"
        />
      </div>
      <div className="auth-field">
        <label htmlFor="login-password">Mot de passe</label>
        <input
          autoComplete="current-password"
          id="login-password"
          name="password"
          required
          type="password"
        />
      </div>
      <button className="button button-primary auth-submit" type="submit">
        Accéder à mon espace <span aria-hidden="true">→</span>
      </button>
    </form>
  );
}
