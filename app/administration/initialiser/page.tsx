import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandMark, SiteFooter } from "../../components/site-chrome";
import {
  getSuperAdminBootstrapConfig,
  isSuperAdminBootstrapEmailAllowed,
} from "@/lib/super-admin-bootstrap";
import { requireOwnerSession } from "@/lib/owner-session";
import { bootstrapFirstSuperAdmin } from "./actions";

export const metadata: Metadata = {
  title: "Initialisation administrateur — RetrouveMoi",
  robots: { index: false, follow: false },
};

type BootstrapPageProps = {
  searchParams: Promise<{ status?: string }>;
};

const statusMessages: Record<string, string> = {
  invalid: "Le secret est incorrect ou ce compte n’est pas autorisé.",
  unavailable: "L’initialisation n’est pas disponible ou a déjà été effectuée.",
};

export default function BootstrapPage({ searchParams }: BootstrapPageProps) {
  return (
    <main className="auth-page admin-app">
      <header className="owner-header section-wrap">
        <Link className="brand" href="/" aria-label="RetrouveMoi, accueil">
          <BrandMark />
          <span>
            Retrouve<span className="brand-accent">Moi</span>
          </span>
        </Link>
        <Link className="owner-home-link" href="/espace-proprietaire">Retour à mon espace</Link>
      </header>
      <Suspense fallback={<p className="owner-loading">Vérification de l’accès…</p>}>
        <BootstrapForm searchParams={searchParams} />
      </Suspense>
      <SiteFooter />
    </main>
  );
}

async function BootstrapForm({ searchParams }: BootstrapPageProps) {
  await connection();
  const [{ status }, { authUser, prisma }] = await Promise.all([
    searchParams,
    requireOwnerSession(),
  ]);
  const config = getSuperAdminBootstrapConfig();
  const existingAdminCount = await prisma.user.count({ where: { role: "SUPER_ADMIN" } });
  const emailConfirmed = Boolean(authUser.email_confirmed_at);
  const isAuthorized = config
    ? isSuperAdminBootstrapEmailAllowed(authUser.email, config)
    : false;
  const isAvailable = Boolean(config) && emailConfirmed && isAuthorized && existingAdminCount === 0;
  const unavailableMessage = !config
    ? "Les variables d’amorçage sont absentes ou invalides dans la configuration serveur. Vérifie l’environnement Production sur Vercel, puis redéploie."
    : !emailConfirmed
      ? "L’adresse e-mail de ce compte Supabase doit être confirmée avant l’initialisation."
      : !isAuthorized
        ? "L’adresse e-mail confirmée de cette session ne correspond pas à l’adresse autorisée par la configuration."
        : existingAdminCount > 0
          ? "Un profil Super Admin existe déjà dans la base utilisée par l’application. L’amorçage unique est fermé."
          : null;
  const statusMessage = status ? statusMessages[status] : undefined;

  return (
    <section className="bootstrap-content">
      <div className="bootstrap-card">
        <p className="section-kicker">Configuration initiale</p>
        <h1>Activer le premier administrateur</h1>
        <p className="bootstrap-description">
          Cette opération est réservée à l’adresse autorisée par la configuration serveur et ne peut réussir qu’une seule fois.
        </p>
        {statusMessage && (
          <p className="admin-feedback admin-feedback-error" role="alert">
            {statusMessage}
          </p>
        )}
        {!isAvailable ? (
          <p className="bootstrap-unavailable" role="status">
            {unavailableMessage}
          </p>
        ) : (
          <form action={bootstrapFirstSuperAdmin} className="auth-form bootstrap-form">
            <div className="auth-field">
              <label htmlFor="bootstrap-token">Secret temporaire</label>
              <input
                autoComplete="off"
                id="bootstrap-token"
                maxLength={256}
                minLength={32}
                name="token"
                required
                type="password"
              />
            </div>
            <p className="bootstrap-note">
              Après activation, supprime les variables d’amorçage de Vercel et redéploie.
            </p>
            <button className="button button-primary auth-submit" type="submit">
              Activer l’administration <span aria-hidden="true">→</span>
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
