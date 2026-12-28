import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandMark, SiteFooter } from "../components/site-chrome";
import { signOutOwner } from "../auth/actions";
import {
  inviteB2BClient,
  updateClientOrderPayment,
  updateClientSubscription,
} from "./actions";
import { requireSuperAdminSession } from "@/lib/super-admin-session";

export const metadata: Metadata = {
  title: "Administration globale — RetrouveMoi",
  robots: { index: false, follow: false },
};

type AdminPageProps = {
  searchParams: Promise<{ status?: string }>;
};

const feedbackMessages: Record<string, { tone: "success" | "error"; text: string }> = {
  "bootstrap-complete": { tone: "success", text: "Le compte est maintenant Super Admin. Supprime les variables temporaires d’amorçage de Vercel." },
  "client-invited": { tone: "success", text: "Le client B2B a été créé et son invitation a été envoyée. Son accès reste suspendu jusqu’à l’activation de l’abonnement." },
  "client-invite-pending": { tone: "error", text: "Le profil client est créé, mais Supabase n’a pas confirmé l’envoi de l’invitation. Vérifie l’utilisateur dans Supabase Auth avant de réessayer." },
  "client-invite-configuration": { tone: "error", text: "L’invitation nécessite l’URL du site, la configuration Supabase et SUPABASE_SERVICE_ROLE_KEY côté serveur." },
  "client-invite-failed": { tone: "error", text: "Supabase a refusé l’invitation. Aucun nouveau client n’a été conservé; vérifie l’adresse e-mail et la configuration Auth." },
  "client-invite-link-failed": { tone: "error", text: "Le compte d’authentification existe, mais son profil client n’a pas pu être lié. Ne renvoie pas une deuxième invitation; vérifie les comptes dans Supabase Auth." },
  "invalid-client-details": { tone: "error", text: "Vérifie le nom de l’entreprise, le contact, son e-mail, son numéro WhatsApp et l’offre sélectionnée." },
  "client-email-in-use": { tone: "error", text: "Cette adresse e-mail est déjà associée à un compte RetrouveMoi." },
  "subscription-updated": { tone: "success", text: "L’abonnement et l’accès du client ont été mis à jour." },
  "payment-updated": { tone: "success", text: "Le statut du paiement a été mis à jour." },
  "client-not-found": { tone: "error", text: "Ce client B2B n’est pas disponible." },
  "order-not-found": { tone: "error", text: "Cette commande n’est pas disponible." },
  "invalid-subscription": { tone: "error", text: "Les informations d’abonnement ne sont pas valides." },
  "invalid-payment": { tone: "error", text: "Le statut de paiement sélectionné n’est pas valide." },
};

const planLabels: Record<string, string> = {
  SAAS_MONTHLY: "SaaS mensuel",
  PARTNERSHIP: "Partenariat",
  CUSTOM: "Personnalisé",
};

const subscriptionStatusLabels: Record<string, string> = {
  PENDING: "En attente",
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

function AdminFeedback({ status }: { status?: string }) {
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

export default function AdministrationPage({ searchParams }: AdminPageProps) {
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
          <span className="admin-role-label">Administration globale</span>
          <form action={signOutOwner}>
            <button className="owner-signout" type="submit">Se déconnecter</button>
          </form>
        </div>
      </header>
      <Suspense fallback={<p className="owner-loading">Chargement de l’administration…</p>}>
        <AdminDashboard searchParams={searchParams} />
      </Suspense>
      <SiteFooter />
    </main>
  );
}

async function AdminDashboard({ searchParams }: AdminPageProps) {
  await connection();
  const [{ status }, { profile, prisma }] = await Promise.all([
    searchParams,
    requireSuperAdminSession(),
  ]);
  const clientTenantFilter = { users: { some: { role: "TENANT_ADMIN" as const } } };
  const clientOrderFilter = {
    tenant: { is: clientTenantFilter },
  };
  const [
    clientCount,
    activeClientCount,
    packCount,
    activeQrCount,
    pendingPaymentCount,
    clients,
    recentOrders,
  ] = await Promise.all([
    prisma.tenant.count({ where: clientTenantFilter }),
    prisma.tenant.count({ where: { ...clientTenantFilter, status: "ACTIVE" } }),
    prisma.pack.count({ where: { tenant: { is: clientTenantFilter } } }),
    prisma.qrCode.count({
      where: { tenant: { is: clientTenantFilter }, status: "ACTIVE" },
    }),
    prisma.order.count({
      where: { ...clientOrderFilter, paymentStatus: "PENDING" },
    }),
    prisma.tenant.findMany({
      where: clientTenantFilter,
      include: {
        users: {
          where: { role: "TENANT_ADMIN" },
          select: { name: true, email: true, authUserId: true },
          orderBy: { createdAt: "asc" },
          take: 1,
        },
        _count: { select: { packs: true, qrCodes: true, orders: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.order.findMany({
      where: clientOrderFilter,
      include: { tenant: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  return (
    <section className="admin-content section-wrap">
      <div className="admin-welcome">
        <div>
          <p className="section-kicker">Pilotage de la plateforme</p>
          <h1>Bonjour {profile.name}</h1>
          <p>Suivez les clients B2B, leurs abonnements et les paiements depuis un espace centralisé.</p>
        </div>
        <span className="admin-secure-badge">Accès Super Admin</span>
      </div>

      <nav className="owner-dashboard-nav admin-nav" aria-label="Administration">
        <a href="#overview">Vue d’ensemble</a>
        <a href="#clients">Clients B2B</a>
        <a href="#payments">Paiements</a>
      </nav>

      <AdminFeedback status={status} />

      <section aria-labelledby="overview-title" id="overview">
        <div className="admin-section-heading">
          <div>
            <p className="section-kicker">Indicateurs globaux</p>
            <h2 id="overview-title">Vue d’ensemble</h2>
          </div>
          <span className="admin-updated-label">Données en temps réel</span>
        </div>
        <div className="owner-stats-grid admin-stats-grid">
          <article className="owner-stat-card">
            <span className="owner-stat-icon" aria-hidden="true">B2B</span>
            <strong className="owner-stat-value">{formatNumber(clientCount)}</strong>
            <span className="owner-stat-label">Clients SaaS</span>
          </article>
          <article className="owner-stat-card">
            <span className="owner-stat-icon" aria-hidden="true">✓</span>
            <strong className="owner-stat-value">{formatNumber(activeClientCount)}</strong>
            <span className="owner-stat-label">Accès actifs</span>
          </article>
          <article className="owner-stat-card">
            <span className="owner-stat-icon" aria-hidden="true">QR</span>
            <strong className="owner-stat-value">{formatNumber(packCount)}</strong>
            <span className="owner-stat-label">Packs chez les clients B2B</span>
          </article>
          <article className="owner-stat-card">
            <span className="owner-stat-icon" aria-hidden="true">XAF</span>
            <strong className="owner-stat-value">{formatNumber(pendingPaymentCount)}</strong>
            <span className="owner-stat-label">Paiements à vérifier</span>
          </article>
        </div>
        <p className="admin-metric-note">
          {formatNumber(activeQrCount)} QR actifs sur les comptes clients B2B.
        </p>
      </section>

      <section aria-labelledby="clients-title" className="admin-section" id="clients">
        <div className="admin-section-heading">
          <div>
            <p className="section-kicker">Comptes professionnels</p>
            <h2 id="clients-title">Clients B2B</h2>
          </div>
          <span className="owner-section-count">{formatNumber(clientCount)} client(s)</span>
        </div>
        <p className="admin-section-description">
          Chaque client est isolé dans son tenant. La modification du statut d’abonnement active ou suspend son accès.
        </p>
        <div className="admin-client-onboarding">
          <div>
            <h3>Inviter un client professionnel</h3>
            <p>
              Le contact recevra un lien d’invitation par e-mail. Le compte démarre en attente et reste suspendu
              jusqu’à l’activation de son abonnement.
            </p>
          </div>
          <form action={inviteB2BClient} className="admin-client-form">
            <div className="admin-client-form-field">
              <label htmlFor="client-company-name">Nom de l’entreprise</label>
              <input autoComplete="organization" id="client-company-name" maxLength={120} name="companyName" required />
            </div>
            <div className="admin-client-form-field">
              <label htmlFor="client-contact-name">Nom du contact administrateur</label>
              <input autoComplete="name" id="client-contact-name" maxLength={160} name="contactName" required />
            </div>
            <div className="admin-client-form-field">
              <label htmlFor="client-email">E-mail professionnel</label>
              <input autoComplete="email" id="client-email" maxLength={320} name="email" required type="email" />
            </div>
            <div className="admin-client-form-field">
              <label htmlFor="client-whatsapp">WhatsApp du contact</label>
              <input autoComplete="tel" id="client-whatsapp" maxLength={32} name="whatsapp" required type="tel" />
            </div>
            <div className="admin-client-form-field">
              <label htmlFor="client-plan">Offre initiale</label>
              <select defaultValue="SAAS_MONTHLY" id="client-plan" name="plan" required>
                {Object.entries(planLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <button className="button button-primary admin-client-submit" type="submit">
              Créer le compte et envoyer l’invitation
            </button>
          </form>
        </div>
        {clients.length === 0 ? (
          <div className="admin-empty-state">
            <span aria-hidden="true">01</span>
            <div>
              <h3>Aucun compte client B2B pour le moment</h3>
              <p>
                Les espaces propriétaires existants ne sont pas comptés comme clients SaaS. Les nouveaux comptes
                professionnels apparaîtront ici après leur invitation.
              </p>
            </div>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Client</th>
                  <th scope="col">Abonnement</th>
                  <th scope="col">Activité</th>
                  <th scope="col">Accès</th>
                  <th scope="col">Gérer l’abonnement</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((client) => {
                  const tenantAdmin = client.users[0];
                  const plan = client.subscriptionPlan ?? "";
                  const subscriptionStatus = client.subscriptionStatus ?? "PENDING";

                  return (
                    <tr key={client.id}>
                      <td>
                        <strong>{client.name}</strong>
                        <span className="admin-table-secondary">
                          {tenantAdmin?.email ?? tenantAdmin?.name ?? "Contact non renseigné"}
                        </span>
                        {tenantAdmin && (
                          <span className="admin-table-secondary">
                            {tenantAdmin.authUserId ? "Compte d’authentification lié" : "Invitation à vérifier"}
                          </span>
                        )}
                        <span className="admin-table-secondary">Créé le {formatDate(client.createdAt)}</span>
                      </td>
                      <td>
                        <strong>{planLabels[plan] ?? "Non défini"}</strong>
                        <span className={`admin-status-pill admin-status-${subscriptionStatus.toLowerCase()}`}>
                          {subscriptionStatusLabels[subscriptionStatus] ?? "Non défini"}
                        </span>
                      </td>
                      <td>
                        <span>{formatNumber(client._count.packs)} packs</span>
                        <span className="admin-table-secondary">
                          {formatNumber(client._count.qrCodes)} QR · {formatNumber(client._count.orders)} commande(s)
                        </span>
                      </td>
                      <td>
                        <span className={`admin-status-pill admin-status-${client.status.toLowerCase()}`}>
                          {client.status === "ACTIVE" ? "Actif" : "Suspendu"}
                        </span>
                      </td>
                      <td>
                        <form action={updateClientSubscription} className="admin-inline-form">
                          <input name="tenantId" type="hidden" value={client.id} />
                          <label className="admin-visually-hidden" htmlFor={`plan-${client.id}`}>Offre</label>
                          <select defaultValue={plan} id={`plan-${client.id}`} name="plan">
                            <option value="">Choisir une offre</option>
                            {Object.entries(planLabels).map(([value, label]) => (
                              <option key={value} value={value}>{label}</option>
                            ))}
                          </select>
                          <label className="admin-visually-hidden" htmlFor={`subscription-${client.id}`}>
                            Statut de l’abonnement
                          </label>
                          <select
                            defaultValue={subscriptionStatus}
                            id={`subscription-${client.id}`}
                            name="subscriptionStatus"
                          >
                            {Object.entries(subscriptionStatusLabels).map(([value, label]) => (
                              <option key={value} value={value}>{label}</option>
                            ))}
                          </select>
                          <button className="button button-primary admin-save-button" type="submit">
                            Enregistrer
                          </button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="payments-title" className="admin-section" id="payments">
        <div className="admin-section-heading">
          <div>
            <p className="section-kicker">Suivi financier</p>
            <h2 id="payments-title">Paiements récents</h2>
          </div>
          <span className="owner-section-count">12 dernières commandes</span>
        </div>
        <p className="admin-section-description">
          Mise à jour manuelle du statut après vérification auprès du moyen de paiement.
        </p>
        {recentOrders.length === 0 ? (
          <div className="admin-empty-state admin-empty-state-compact">
            <span aria-hidden="true">02</span>
            <div>
              <h3>Aucun paiement client à afficher</h3>
              <p>Les commandes créées dans les tenants B2B apparaîtront ici.</p>
            </div>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table admin-payment-table">
              <thead>
                <tr>
                  <th scope="col">Commande</th>
                  <th scope="col">Client B2B</th>
                  <th scope="col">Pack</th>
                  <th scope="col">Montant</th>
                  <th scope="col">Paiement</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.customerName}</strong>
                      <span className="admin-table-secondary">{formatDate(order.createdAt)}</span>
                    </td>
                    <td>{order.tenant.name}</td>
                    <td>{packTypeLabels[order.packType]}</td>
                    <td>{formatNumber(order.amountXaf)} FCFA</td>
                    <td>
                      <form action={updateClientOrderPayment} className="admin-inline-form admin-payment-form">
                        <input name="orderId" type="hidden" value={order.id} />
                        <label className="admin-visually-hidden" htmlFor={`payment-${order.id}`}>
                          Statut de paiement pour {order.customerName}
                        </label>
                        <select defaultValue={order.paymentStatus} id={`payment-${order.id}`} name="paymentStatus">
                          {Object.entries(paymentStatusLabels).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                        <button className="button button-primary admin-save-button" type="submit">
                          Mettre à jour
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
