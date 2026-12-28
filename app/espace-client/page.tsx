import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandMark, SiteFooter } from "../components/site-chrome";
import { signOutOwner } from "../auth/actions";
import { setTenantAdminPassword } from "./actions";
import { requireTenantAdminSession } from "@/lib/tenant-admin-session";

export const metadata: Metadata = {
  title: "Espace client professionnel — RetrouveMoi",
  robots: { index: false, follow: false },
};

type ClientSpacePageProps = {
  searchParams: Promise<{ status?: string }>;
};

const feedbackMessages: Record<string, { tone: "success" | "error"; text: string }> = {
  "invitation-accepted": {
    tone: "success",
    text: "Votre compte professionnel est prêt. Vous pouvez définir un mot de passe ci-dessous.",
  },
  "password-updated": { tone: "success", text: "Votre mot de passe a été enregistré." },
  "password-invalid": { tone: "error", text: "Le mot de passe doit contenir entre 12 et 128 caractères." },
  "password-mismatch": { tone: "error", text: "Les deux mots de passe ne correspondent pas." },
  "password-update-failed": { tone: "error", text: "Le mot de passe n’a pas pu être mis à jour. Réessayez." },
};

const subscriptionStatusLabels: Record<string, string> = {
  PENDING: "En attente d’activation",
  ACTIVE: "Actif",
  SUSPENDED: "Suspendu",
  CANCELLED: "Résilié",
};

const paymentStatusLabels = {
  PENDING: "En attente",
  PAID: "Payé",
  FAILED: "Échoué",
  REFUNDED: "Remboursé",
} as const;

const deliveryStatusLabels = {
  PENDING: "En attente",
  PREPARING: "En préparation",
  SHIPPED: "Expédiée",
  READY_FOR_PICKUP: "Prête au retrait",
  DELIVERED: "Livrée",
  CANCELLED: "Annulée",
} as const;

const packTypeLabels = {
  SOLO: "Solo",
  STUDENT: "Étudiant",
  MOTO_TAXI: "Moto / Taxi",
  FAMILY: "Famille",
  CUSTOM: "Personnalisé",
} as const;

function formatNumber(value: number): string {
  return new Intl.NumberFormat("fr-FR").format(value);
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(date);
}

function ClientFeedback({ status }: { status?: string }) {
  const message = status ? feedbackMessages[status] : undefined;
  if (!message) {
    return null;
  }

  return (
    <p
      className={`admin-feedback admin-feedback-${message.tone}`}
      role={message.tone === "error" ? "alert" : "status"}
    >
      {message.text}
    </p>
  );
}

export default function ClientSpacePage({ searchParams }: ClientSpacePageProps) {
  return (
    <main className="auth-page admin-app">
      <header className="owner-header section-wrap">
        <Link className="brand" href="/" aria-label="RetrouveMoi, accueil">
          <BrandMark />
          <span>
            Retrouve<span className="brand-accent">Moi</span>
          </span>
        </Link>
        <div className="owner-header-actions">
          <span className="admin-role-label">Espace client professionnel</span>
          <form action={signOutOwner}>
            <button className="owner-signout" type="submit">Se déconnecter</button>
          </form>
        </div>
      </header>
      <Suspense fallback={<p className="owner-loading">Chargement de votre espace…</p>}>
        <ClientDashboard searchParams={searchParams} />
      </Suspense>
      <SiteFooter />
    </main>
  );
}

async function ClientDashboard({ searchParams }: ClientSpacePageProps) {
  await connection();
  const [{ status }, { profile, prisma }] = await Promise.all([
    searchParams,
    requireTenantAdminSession(),
  ]);
  const tenantId = profile.tenantId;
  const [packCount, activeQrCount, orderCount, pendingPaymentCount, recentOrders] = await Promise.all([
    prisma.pack.count({ where: { tenantId } }),
    prisma.qrCode.count({ where: { tenantId, status: "ACTIVE" } }),
    prisma.order.count({ where: { tenantId } }),
    prisma.order.count({ where: { tenantId, paymentStatus: "PENDING" } }),
    prisma.order.findMany({
      where: { tenantId },
      select: {
        id: true,
        packType: true,
        quantity: true,
        amountXaf: true,
        paymentStatus: true,
        deliveryStatus: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);
  const subscriptionStatus = profile.tenant.subscriptionStatus ?? "PENDING";
  const subscriptionIsActive = profile.tenant.status === "ACTIVE" && subscriptionStatus === "ACTIVE";

  return (
    <section className="admin-content section-wrap">
      <ClientFeedback status={status} />
      <div className="admin-welcome">
        <div>
          <p className="section-kicker">Espace professionnel</p>
          <h1>Bonjour {profile.name}</h1>
          <p>{profile.tenant.name} · suivi de votre abonnement, de vos packs et de vos commandes.</p>
        </div>
        <span className="admin-secure-badge">Compte client B2B</span>
      </div>

      <div className={`client-subscription-notice${subscriptionIsActive ? " client-subscription-active" : ""}`}>
        <div>
          <strong>{subscriptionStatusLabels[subscriptionStatus] ?? "Statut à confirmer"}</strong>
          <p>
            {subscriptionIsActive
              ? "Votre accès professionnel est actif."
              : "Votre espace est en lecture seule jusqu’à l’activation de l’abonnement par RetrouveMoi."}
          </p>
        </div>
        <span className={`admin-status-pill admin-status-${profile.tenant.status.toLowerCase()}`}>
          {profile.tenant.status === "ACTIVE" ? "Accès actif" : "Accès suspendu"}
        </span>
      </div>

      <div className="owner-stats-grid admin-stats-grid">
        <article className="owner-stat-card">
          <span className="owner-stat-icon" aria-hidden="true">QR</span>
          <strong className="owner-stat-value">{formatNumber(packCount)}</strong>
          <span className="owner-stat-label">Packs disponibles</span>
        </article>
        <article className="owner-stat-card">
          <span className="owner-stat-icon" aria-hidden="true">✓</span>
          <strong className="owner-stat-value">{formatNumber(activeQrCount)}</strong>
          <span className="owner-stat-label">QR actifs</span>
        </article>
        <article className="owner-stat-card">
          <span className="owner-stat-icon" aria-hidden="true">B2B</span>
          <strong className="owner-stat-value">{formatNumber(orderCount)}</strong>
          <span className="owner-stat-label">Commandes</span>
        </article>
        <article className="owner-stat-card">
          <span className="owner-stat-icon" aria-hidden="true">XAF</span>
          <strong className="owner-stat-value">{formatNumber(pendingPaymentCount)}</strong>
          <span className="owner-stat-label">Paiements en attente</span>
        </article>
      </div>

      <section aria-labelledby="client-orders-title" className="admin-section" id="orders">
        <div className="admin-section-heading">
          <div>
            <p className="section-kicker">Suivi des commandes</p>
            <h2 id="client-orders-title">Commandes récentes</h2>
          </div>
          <span className="owner-section-count">{formatNumber(orderCount)} commande(s)</span>
        </div>
        {recentOrders.length === 0 ? (
          <div className="admin-empty-state admin-empty-state-compact">
            <span aria-hidden="true">01</span>
            <div>
              <h3>Aucune commande pour le moment</h3>
              <p>Les commandes de votre compte professionnel apparaîtront ici.</p>
            </div>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table admin-payment-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Pack</th>
                  <th scope="col">Quantité</th>
                  <th scope="col">Montant</th>
                  <th scope="col">Paiement</th>
                  <th scope="col">Livraison</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td>{formatDate(order.createdAt)}</td>
                    <td>{packTypeLabels[order.packType]}</td>
                    <td>{formatNumber(order.quantity)}</td>
                    <td>{formatNumber(order.amountXaf)} FCFA</td>
                    <td>{paymentStatusLabels[order.paymentStatus]}</td>
                    <td>{deliveryStatusLabels[order.deliveryStatus]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="client-security-title" className="admin-section" id="security">
        <div className="admin-section-heading">
          <div>
            <p className="section-kicker">Sécurité du compte</p>
            <h2 id="client-security-title">Définir un mot de passe</h2>
          </div>
        </div>
        <p className="admin-section-description">
          Après avoir ouvert le lien reçu par e-mail, choisissez un mot de passe pour vos prochaines connexions.
        </p>
        <form action={setTenantAdminPassword} className="admin-client-form admin-password-form">
          <div className="admin-client-form-field">
            <label htmlFor="client-password">Nouveau mot de passe</label>
            <input
              autoComplete="new-password"
              id="client-password"
              maxLength={128}
              minLength={12}
              name="password"
              required
              type="password"
            />
          </div>
          <div className="admin-client-form-field">
            <label htmlFor="client-password-confirmation">Confirmer le mot de passe</label>
            <input
              autoComplete="new-password"
              id="client-password-confirmation"
              maxLength={128}
              minLength={12}
              name="passwordConfirmation"
              required
              type="password"
            />
          </div>
          <button className="button button-primary admin-client-submit" type="submit">
            Enregistrer le mot de passe
          </button>
        </form>
      </section>
    </section>
  );
}
