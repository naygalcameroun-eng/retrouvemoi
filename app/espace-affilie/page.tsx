import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandMark, SiteFooter } from "../components/site-chrome";
import { signOutOwner } from "../auth/actions";
import { setAffiliatePassword } from "./actions";
import { requireAffiliateSession } from "@/lib/affiliate-session";
import { getSiteOrigin } from "@/lib/supabase-config";

export const metadata: Metadata = { title: "Espace affilié — RetrouveMoi", robots: { index: false, follow: false } };

const packLabels = { SOLO: "Solo", STUDENT: "Étudiant", MOTO_TAXI: "Moto / Taxi", FAMILY: "Famille", CUSTOM: "Personnalisé" } as const;
const commissionLabels = { PENDING: "À verser", PAID: "Versée", VOID: "Annulée" } as const;
const money = (amount: number) => new Intl.NumberFormat("fr-FR").format(amount);
const date = (value: Date) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(value);

export default function AffiliateDashboardPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return (
    <Suspense fallback={<main className="auth-page admin-app"><p className="owner-loading">Chargement de l’espace affilié…</p></main>}>
      <AffiliateDashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function AffiliateDashboard({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await connection();
  const { status } = await searchParams;
  const { affiliate, profile, prisma } = await requireAffiliateSession();
  const [orderCount, commissions, recentOrders] = await Promise.all([
    prisma.order.count({ where: { affiliateId: affiliate.id } }),
    prisma.affiliateCommission.findMany({ where: { affiliateId: affiliate.id }, select: { status: true, amountXaf: true } }),
    prisma.order.findMany({
      where: { affiliateId: affiliate.id },
      include: { commission: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);
  const pending = commissions.filter((commission) => commission.status === "PENDING").reduce((sum, commission) => sum + commission.amountXaf, 0);
  const paid = commissions.filter((commission) => commission.status === "PAID").reduce((sum, commission) => sum + commission.amountXaf, 0);
  const referralLink = `${getSiteOrigin() ?? ""}/r/${affiliate.code}`;
  const feedback: Record<string, string> = {
    "invitation-accepted": "Votre compte affilié est activé. Votre lien est prêt à être partagé.",
    "password-invalid": "Le mot de passe doit contenir entre 12 et 128 caractères.",
    "password-mismatch": "Les deux mots de passe ne correspondent pas.",
    "password-update-failed": "Le mot de passe n’a pas pu être enregistré. Réessaie.",
    "password-updated": "Ton mot de passe a été enregistré.",
  };

  return (
    <main className="auth-page admin-app">
      <header className="owner-header section-wrap">
        <Link className="brand" href="/" aria-label="RetrouveMoi, accueil"><BrandMark /><span>Retrouve<span className="brand-accent">Moi</span></span></Link>
        <div className="owner-header-actions"><span className="admin-role-label">Espace affilié</span><form action={signOutOwner}><button className="owner-signout" type="submit">Se déconnecter</button></form></div>
      </header>
      <section className="admin-content section-wrap">
        <div className="admin-welcome"><div><p className="section-kicker">Programme d’affiliation</p><h1>Bonjour {profile.name}</h1><p>Partagez votre lien : chaque commande payée vous rapporte 10 % du montant du pack.</p></div><span className="admin-secure-badge">Commission : 10 %</span></div>
        <section aria-labelledby="affiliate-link-title" className="shop-order-panel affiliate-link-panel">
          <div><p className="section-kicker">Votre lien personnel</p><h2 id="affiliate-link-title">Code {affiliate.code}</h2><p>Le lien attribue les achats à votre compte pendant 30 jours après la visite.</p></div>
          <p className="affiliate-share-link">{referralLink || `/r/${affiliate.code}`}</p>
          <a className="affiliate-test-link" href={`/r/${affiliate.code}`} rel="noreferrer" target="_blank">Ouvrir mon lien ↗</a>
        </section>
        {status && feedback[status] && <p className="admin-feedback admin-feedback-success" role="status">{feedback[status]}</p>}
        <section aria-labelledby="affiliate-security-title" className="admin-section" id="security">
          <div className="admin-section-heading"><div><p className="section-kicker">Accès au compte</p><h2 id="affiliate-security-title">Mot de passe</h2></div></div>
          <form action={setAffiliatePassword} className="auth-form admin-password-form">
            <div className="auth-field"><label htmlFor="affiliate-password">Nouveau mot de passe</label><input autoComplete="new-password" id="affiliate-password" maxLength={128} minLength={12} name="password" required type="password" /><span>12 caractères minimum.</span></div>
            <div className="auth-field"><label htmlFor="affiliate-password-confirmation">Confirmer le mot de passe</label><input autoComplete="new-password" id="affiliate-password-confirmation" maxLength={128} minLength={12} name="passwordConfirmation" required type="password" /></div>
            <button className="button button-primary" type="submit">Enregistrer le mot de passe</button>
          </form>
        </section>
        <div className="owner-stats-grid admin-stats-grid">
          <article className="owner-stat-card"><span className="owner-stat-icon" aria-hidden="true">↗</span><strong className="owner-stat-value">{money(orderCount)}</strong><span className="owner-stat-label">Commandes attribuées</span></article>
          <article className="owner-stat-card"><span className="owner-stat-icon" aria-hidden="true">XAF</span><strong className="owner-stat-value">{money(pending)}</strong><span className="owner-stat-label">Commissions à verser</span></article>
          <article className="owner-stat-card"><span className="owner-stat-icon" aria-hidden="true">✓</span><strong className="owner-stat-value">{money(paid)}</strong><span className="owner-stat-label">Commissions versées</span></article>
        </div>
        <section aria-labelledby="affiliate-orders-title" className="admin-section">
          <div className="admin-section-heading"><div><p className="section-kicker">Activité</p><h2 id="affiliate-orders-title">Commandes attribuées</h2></div><span className="owner-section-count">{money(orderCount)} commande(s)</span></div>
          {recentOrders.length === 0 ? <div className="admin-empty-state"><span aria-hidden="true">01</span><div><h3>Pas encore de commande attribuée</h3><p>Partagez votre lien pour commencer à suivre vos ventes.</p></div></div> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date</th><th>Pack</th><th>Montant</th><th>Commission (10 %)</th><th>Paiement</th></tr></thead><tbody>{recentOrders.map((order) => <tr key={order.id}><td>{date(order.createdAt)}</td><td>{packLabels[order.packType]}</td><td>{money(order.amountXaf)} FCFA</td><td>{order.commission ? `${money(order.commission.amountXaf)} FCFA · ${commissionLabels[order.commission.status]}` : "En attente du paiement"}</td><td>{order.paymentStatus === "PAID" ? "Payée" : order.paymentStatus === "REFUNDED" ? "Remboursée" : order.paymentStatus === "FAILED" ? "Échouée" : "À vérifier"}</td></tr>)}</tbody></table></div>}
        </section>
      </section>
      <SiteFooter />
    </main>
  );
}
