import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandMark, SiteFooter } from "../components/site-chrome";
import { signOutOwner } from "../auth/actions";
import { inviteAffiliate, markAffiliateCommissionPaid, updateOrderPayment } from "./actions";
import { requireSuperAdminSession } from "@/lib/super-admin-session";

export const metadata: Metadata = { title: "Administration globale — RetrouveMoi", robots: { index: false, follow: false } };
type Props = { searchParams: Promise<{ status?: string }> };

const messages: Record<string, { tone: "success" | "error"; text: string }> = {
  "bootstrap-complete": { tone: "success", text: "Le compte est maintenant Super Admin. Supprime les variables temporaires d’amorçage." },
  "affiliate-invited": { tone: "success", text: "L’invitation affiliée a été envoyée." },
  "affiliate-invite-failed": { tone: "error", text: "L’invitation n’a pas abouti. Vérifie l’adresse e-mail et la configuration Supabase." },
  "affiliate-invite-configuration": { tone: "error", text: "L’invitation nécessite l’URL du site, la configuration Supabase et SUPABASE_SERVICE_ROLE_KEY." },
  "affiliate-email-in-use": { tone: "error", text: "Cette adresse est déjà associée à un compte RetrouveMoi." },
  "invalid-affiliate": { tone: "error", text: "Vérifie le nom, l’e-mail et le numéro WhatsApp de l’affilié." },
  "payment-updated": { tone: "success", text: "Le paiement a été mis à jour. La commission de 10 % a été recalculée." },
  "invalid-payment": { tone: "error", text: "Le statut de paiement sélectionné n’est pas valide." },
  "commission-paid": { tone: "success", text: "La commission a été marquée comme versée." },
  "commission-not-found": { tone: "error", text: "Cette commission n’est plus en attente." },
};
const packLabels = { SOLO: "Solo", STUDENT: "Étudiant", MOTO_TAXI: "Moto / Taxi", FAMILY: "Famille", CUSTOM: "Personnalisé" } as const;
const paymentLabels = { PENDING: "À vérifier", PAID: "Payée", FAILED: "Échouée", REFUNDED: "Remboursée" } as const;
const affiliateLabels = { INVITED: "Invitation envoyée", ACTIVE: "Actif", SUSPENDED: "Suspendu" } as const;
const commissionLabels = { PENDING: "À verser", PAID: "Versée", VOID: "Annulée" } as const;
const money = (amount: number) => new Intl.NumberFormat("fr-FR").format(amount);
const date = (value: Date) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(value);

function Feedback({ status }: { status?: string }) {
  const entry = status ? messages[status] : undefined;
  return entry ? <p className={`admin-feedback admin-feedback-${entry.tone}`} role={entry.tone === "error" ? "alert" : "status"}>{entry.text}</p> : null;
}

export default function AdministrationPage({ searchParams }: Props) {
  return <main className="auth-page admin-app">
    <header className="owner-header section-wrap">
      <Link className="brand" href="/" aria-label="RetrouveMoi, accueil"><BrandMark /><span>Retrouve<span className="brand-accent">Moi</span></span></Link>
      <div className="owner-header-actions"><span className="admin-role-label">Administration globale</span><form action={signOutOwner}><button className="owner-signout" type="submit">Se déconnecter</button></form></div>
    </header>
    <Suspense fallback={<p className="owner-loading">Chargement de l’administration…</p>}><Dashboard searchParams={searchParams} /></Suspense>
    <SiteFooter />
  </main>;
}

async function Dashboard({ searchParams }: Props) {
  await connection();
  const [{ status }, { profile, prisma }] = await Promise.all([searchParams, requireSuperAdminSession()]);
  const [affiliateCount, activeAffiliateCount, paidOrderCount, pendingTotal, affiliates, recentOrders, pendingCommissions, affiliateSales, affiliateCommissionTotals] = await Promise.all([
    prisma.affiliate.count(),
    prisma.affiliate.count({ where: { status: "ACTIVE" } }),
    prisma.order.count({ where: { paymentStatus: "PAID" } }),
    prisma.affiliateCommission.aggregate({ where: { status: "PENDING" }, _sum: { amountXaf: true } }),
    prisma.affiliate.findMany({ include: { user: { select: { name: true, email: true, whatsapp: true } }, _count: { select: { orders: true } } }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.order.findMany({ include: { affiliate: { include: { user: { select: { name: true } } } }, commission: true }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.affiliateCommission.findMany({ where: { status: "PENDING" }, include: { affiliate: { include: { user: { select: { name: true } } } }, order: { select: { customerName: true, amountXaf: true } } }, orderBy: { createdAt: "asc" }, take: 100 }),
    prisma.order.groupBy({ by: ["affiliateId"], where: { affiliateId: { not: null }, paymentStatus: "PAID" }, _sum: { amountXaf: true }, _count: { _all: true } }),
    prisma.affiliateCommission.groupBy({ by: ["affiliateId", "status"], _sum: { amountXaf: true } }),
  ]);
  const salesByAffiliate = new Map(affiliateSales.map((sale) => [sale.affiliateId ?? "", sale]));
  const commissionsByAffiliate = new Map<string, { earned: number; pending: number }>();
  for (const commission of affiliateCommissionTotals) {
    if (commission.status === "VOID") continue;
    const totals = commissionsByAffiliate.get(commission.affiliateId) ?? { earned: 0, pending: 0 };
    const amount = commission._sum.amountXaf ?? 0;
    totals.earned += amount;
    if (commission.status === "PENDING") totals.pending += amount;
    commissionsByAffiliate.set(commission.affiliateId, totals);
  }

  return <section className="admin-content section-wrap">
    <div className="admin-welcome"><div><p className="section-kicker">Pilotage de la plateforme</p><h1>Bonjour {profile.name}</h1><p>Invitez vos affiliés et suivez les ventes et commissions de 10 %.</p></div><span className="admin-secure-badge">Accès Super Admin</span></div>
    <nav className="owner-dashboard-nav admin-nav" aria-label="Administration"><a href="#overview">Vue d’ensemble</a><a href="#affiliates">Affiliés</a><a href="#commissions">Commissions</a><a href="#sales">Ventes</a></nav>
    <Feedback status={status} />
    <section aria-labelledby="overview-title" id="overview">
      <div className="admin-section-heading"><div><p className="section-kicker">Indicateurs globaux</p><h2 id="overview-title">Vue d’ensemble</h2></div><span className="admin-updated-label">Données en temps réel</span></div>
      <div className="owner-stats-grid admin-stats-grid">
        <article className="owner-stat-card"><span className="owner-stat-icon" aria-hidden="true">AFF</span><strong className="owner-stat-value">{money(affiliateCount)}</strong><span className="owner-stat-label">Comptes affiliés</span></article>
        <article className="owner-stat-card"><span className="owner-stat-icon" aria-hidden="true">✓</span><strong className="owner-stat-value">{money(activeAffiliateCount)}</strong><span className="owner-stat-label">Affiliés actifs</span></article>
        <article className="owner-stat-card"><span className="owner-stat-icon" aria-hidden="true">XAF</span><strong className="owner-stat-value">{money(pendingTotal._sum.amountXaf ?? 0)}</strong><span className="owner-stat-label">Commissions à verser</span></article>
        <article className="owner-stat-card"><span className="owner-stat-icon" aria-hidden="true">↗</span><strong className="owner-stat-value">{money(paidOrderCount)}</strong><span className="owner-stat-label">Commandes payées</span></article>
      </div>
    </section>

    <section aria-labelledby="affiliates-title" className="admin-section" id="affiliates">
      <div className="admin-section-heading"><div><p className="section-kicker">Réseau de vente</p><h2 id="affiliates-title">Affiliés</h2></div><span className="owner-section-count">{money(affiliateCount)} compte(s)</span></div>
      <p className="admin-section-description">Chaque affilié reçoit un lien personnel et touche 10 % sur les commandes payées qui lui sont attribuées.</p>
      <div className="admin-affiliate-invitation"><div><h3>Inviter un affilié</h3><p>La personne reçoit un e-mail pour activer son compte et accéder à son lien.</p></div>
        <form action={inviteAffiliate} className="admin-affiliate-form">
          <div className="admin-affiliate-field"><label htmlFor="affiliate-name">Nom complet</label><input autoComplete="name" id="affiliate-name" maxLength={160} name="name" required /></div>
          <div className="admin-affiliate-field"><label htmlFor="affiliate-email">Adresse e-mail</label><input autoComplete="email" id="affiliate-email" maxLength={320} name="email" required type="email" /></div>
          <div className="admin-affiliate-field"><label htmlFor="affiliate-whatsapp">WhatsApp</label><input autoComplete="tel" id="affiliate-whatsapp" maxLength={32} name="whatsapp" required type="tel" /></div>
          <button className="button button-primary admin-affiliate-submit" type="submit">Envoyer l’invitation</button>
        </form>
      </div>
      {affiliates.length === 0 ? <div className="admin-empty-state"><span aria-hidden="true">01</span><div><h3>Aucun affilié pour le moment</h3><p>Envoyez une invitation pour démarrer le programme.</p></div></div> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Affilié</th><th>Code et lien</th><th>Ventes générées</th><th>Commission acquise</th><th>Statut</th></tr></thead><tbody>{affiliates.map((affiliate) => { const sale = salesByAffiliate.get(affiliate.id); const commission = commissionsByAffiliate.get(affiliate.id) ?? { earned: 0, pending: 0 }; return <tr key={affiliate.id}><td><strong>{affiliate.user.name}</strong><span className="admin-table-secondary">{affiliate.user.email}</span><span className="admin-table-secondary">{affiliate.user.whatsapp}</span></td><td><strong>{affiliate.code}</strong><span className="admin-table-secondary">/r/{affiliate.code}</span></td><td><strong>{money(sale?._count._all ?? 0)} commande(s) payée(s)</strong><span className="admin-table-secondary">{money(sale?._sum.amountXaf ?? 0)} FCFA payés</span></td><td><strong>{money(commission.earned)} FCFA</strong><span className="admin-table-secondary">{money(commission.pending)} FCFA à verser</span></td><td><span className={`admin-status-pill admin-status-${affiliate.status.toLowerCase()}`}>{affiliateLabels[affiliate.status]}</span></td></tr>; })}</tbody></table></div>}
    </section>

    <section aria-labelledby="commissions-title" className="admin-section" id="commissions">
      <div className="admin-section-heading"><div><p className="section-kicker">Rémunération</p><h2 id="commissions-title">Commissions à verser</h2></div><span className="owner-section-count">{money(pendingCommissions.length)} en attente</span></div>
      {pendingCommissions.length === 0 ? <div className="admin-empty-state admin-empty-state-compact"><span aria-hidden="true">02</span><div><h3>Aucune commission en attente</h3><p>Les commissions apparaissent après confirmation du paiement d’une commande affiliée.</p></div></div> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Affilié</th><th>Commande</th><th>Base</th><th>Commission</th><th>Versement</th></tr></thead><tbody>{pendingCommissions.map((commission) => <tr key={commission.id}><td>{commission.affiliate.user.name}</td><td>{commission.order.customerName}</td><td>{money(commission.order.amountXaf)} FCFA</td><td><strong>{money(commission.amountXaf)} FCFA</strong></td><td><form action={markAffiliateCommissionPaid}><input name="commissionId" type="hidden" value={commission.id} /><button className="button button-primary admin-save-button" type="submit">Marquer versée</button></form></td></tr>)}</tbody></table></div>}
    </section>

    <section aria-labelledby="sales-title" className="admin-section" id="sales">
      <div className="admin-section-heading"><div><p className="section-kicker">Suivi des ventes</p><h2 id="sales-title">Commandes récentes</h2></div><span className="owner-section-count">{money(recentOrders.length)} affichée(s)</span></div>
      <p className="admin-section-description">Confirmez le statut après vérification du paiement. Une commission est créée ou annulée automatiquement en conséquence.</p>
      {recentOrders.length === 0 ? <div className="admin-empty-state admin-empty-state-compact"><span aria-hidden="true">03</span><div><h3>Aucune commande à afficher</h3><p>Les commandes de la boutique apparaîtront ici.</p></div></div> : <div className="admin-table-wrap"><table className="admin-table admin-payment-table"><thead><tr><th>Commande</th><th>Pack</th><th>Montant</th><th>Affilié</th><th>Paiement</th></tr></thead><tbody>{recentOrders.map((order) => <tr key={order.id}><td><strong>{order.customerName}</strong><span className="admin-table-secondary">{date(order.createdAt)} · {order.customerWhatsapp}</span></td><td>{packLabels[order.packType]}</td><td>{money(order.amountXaf)} FCFA</td><td>{order.affiliate?.user.name ?? "—"}{order.commission && <span className="admin-table-secondary">{money(order.commission.amountXaf)} FCFA · {commissionLabels[order.commission.status]}</span>}</td><td><form action={updateOrderPayment} className="admin-inline-form admin-payment-form"><input name="orderId" type="hidden" value={order.id} /><label className="admin-visually-hidden" htmlFor={`payment-${order.id}`}>Paiement pour {order.customerName}</label><select defaultValue={order.paymentStatus} id={`payment-${order.id}`} name="paymentStatus">{Object.entries(paymentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><button className="button button-primary admin-save-button" type="submit">Enregistrer</button></form></td></tr>)}</tbody></table></div>}
    </section>
  </section>;
}
