import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandMark, SiteFooter } from "../components/site-chrome";
import { signOutOwner } from "../auth/actions";
import {
  claimOwnerPack,
  updateOwnerBadge,
  updateOwnerProfile,
  reviewOwnerReport,
} from "./actions";
import OwnerBadgeActivation from "./owner-badge-activation";
import { OWNER_OBJECT_TYPE_OPTIONS, getOwnerObjectTypeLabel } from "@/lib/owner-dashboard-validation";
import { requireOwnerSession } from "@/lib/owner-session";

export const metadata: Metadata = {
  title: "Espace propriétaire — RetrouveMoi",
  robots: { index: false, follow: false },
};

type OwnerSpacePageProps = {
  searchParams: Promise<{ status?: string }>;
};

const feedbackMessages: Record<string, { tone: "success" | "error"; text: string }> = {
  "pack-claimed": { tone: "success", text: "Votre pack est maintenant rattaché à votre espace. Vous pouvez activer ses badges en scannant leurs QR." },
  "pack-code-invalid": { tone: "error", text: "Le code du pack doit contenir 32 caractères hexadécimaux." },
  "pack-claim-unavailable": { tone: "error", text: "Ce code ne correspond pas à un pack disponible pour votre espace." },
  "profile-saved": { tone: "success", text: "Vos coordonnées ont été mises à jour." },
  "profile-name": { tone: "error", text: "Le nom doit contenir entre 2 et 160 caractères." },
  "profile-whatsapp": { tone: "error", text: "Saisissez un numéro WhatsApp valide, avec 7 à 15 chiffres." },
  "profile-save-failed": { tone: "error", text: "Les coordonnées n’ont pas pu être enregistrées. Réessayez." },
  "badge-saved": { tone: "success", text: "Les informations du badge ont été enregistrées." },
  "badge-activated": { tone: "success", text: "Votre badge est activé. Sa page est maintenant accessible après scan." },
  "activation-already-active": { tone: "success", text: "Ce badge est déjà activé." },
  "activation-invalid": { tone: "error", text: "Le code du QR est invalide. Scannez le badge ou saisissez les 32 caractères imprimés dessous." },
  "activation-unavailable": { tone: "error", text: "Ce badge n’est pas attribué à votre compte ou ne peut pas être activé." },
  "badge-not-found": { tone: "error", text: "Ce badge ne vous est pas attribué ou n’est plus disponible." },
  "object-type": { tone: "error", text: "Choisissez un type d’objet dans la liste." },
  "object-label": { tone: "error", text: "Le nom de l’objet ne peut pas dépasser 120 caractères." },
  "object-detail": { tone: "error", text: "Le détail privé ne peut pas dépasser 500 caractères." },
  "report-updated": { tone: "success", text: "Votre décision sur le signalement a été enregistrée." },
  "report-not-found": { tone: "error", text: "Ce signalement n’est pas disponible dans votre espace." },
  "report-unavailable": { tone: "error", text: "Ce signalement a déjà été traité ou n’est plus disponible." },
};

const badgeStatusLabels = {
  IN_STOCK: "À activer",
  LINKED: "En attente d’activation",
  ACTIVE: "Actif",
  BLOCKED: "Suspendu",
} as const;

const reportStatusLabels = {
  PENDING: "À traiter",
  CONFIRMED: "Confirmé",
  FALSE: "Non retenu",
} as const;

const packTypeLabels = {
  SOLO: "Solo",
  STUDENT: "Étudiant",
  MOTO_TAXI: "Moto / Taxi",
  FAMILY: "Famille",
  CUSTOM: "Personnalisé",
} as const;

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(date);
}

function OwnerFeedback({ status }: { status?: string }) {
  const message = status ? feedbackMessages[status] : undefined;
  if (!message) {
    return null;
  }

  return (
    <p
      className={`owner-feedback owner-feedback-${message.tone}`}
      role={message.tone === "error" ? "alert" : "status"}
    >
      {message.text}
    </p>
  );
}

export default function OwnerSpacePage({ searchParams }: OwnerSpacePageProps) {
  return (
    <main className="auth-page owner-app">
      <header className="owner-header section-wrap">
        <Link className="brand" href="/" aria-label="RetrouveMoi, accueil">
          <BrandMark />
          <span>
            Retrouve<span className="brand-accent">Moi</span>
          </span>
        </Link>
        <div className="owner-header-actions">
          <Link className="owner-home-link" href="/">Retour au site</Link>
          <form action={signOutOwner}>
            <button className="owner-signout" type="submit">Se déconnecter</button>
          </form>
        </div>
      </header>
      <Suspense fallback={<p className="owner-loading">Chargement de votre espace…</p>}>
        <OwnerDashboard searchParams={searchParams} />
      </Suspense>
      <SiteFooter />
    </main>
  );
}

async function OwnerDashboard({ searchParams }: OwnerSpacePageProps) {
  await connection();
  const [{ status }, { profile, prisma }] = await Promise.all([
    searchParams,
    requireOwnerSession(),
  ]);
  const packs = await prisma.pack.findMany({
    where: { tenantId: profile.tenantId, ownerId: profile.id },
    select: { id: true },
  });
  const packIds = packs.map((pack) => pack.id);
  const badges = packIds.length
    ? await prisma.qrCode.findMany({
        where: { tenantId: profile.tenantId, packId: { in: packIds } },
        include: {
          pack: {
            select: { type: true },
          },
        },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const badgeIds = badges.map((badge) => badge.id);
  const reportWhere = { tenantId: profile.tenantId, qrCodeId: { in: badgeIds } };
  const [reports, reportCount, pendingReportCount] = badgeIds.length
    ? await Promise.all([
        prisma.report.findMany({
          where: reportWhere,
          select: {
            id: true,
            foundAt: true,
            locationDescription: true,
            message: true,
            contactFinder: true,
            contactConsent: true,
            gpsConsent: true,
            latitude: true,
            longitude: true,
            status: true,
            createdAt: true,
            qrCode: {
              select: { objectType: true, objectLabel: true },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 8,
        }),
        prisma.report.count({ where: reportWhere }),
        prisma.report.count({ where: { ...reportWhere, status: "PENDING" } }),
      ])
    : [[], 0, 0];

  const activeBadgeCount = badges.filter((badge) => badge.status === "ACTIVE").length;

  return (
    <section className="owner-content section-wrap">
      <div className="owner-welcome">
        <p className="section-kicker">Votre espace personnel</p>
        <h1>Bonjour {profile.name}.</h1>
        <p>Retrouvez ici vos badges, les signalements reçus et les informations de votre compte.</p>
      </div>

      <OwnerFeedback status={status} />

      <nav className="owner-dashboard-nav" aria-label="Navigation de l’espace propriétaire">
        <a href="#apercu">Vue d’ensemble</a>
        <a href="#rattacher-pack">Rattacher un pack</a>
        <a href="#activation">Activer un badge</a>
        <a href="#badges">Mes badges</a>
        <a href="#signalements">Signalements</a>
        <a href="#profil">Mon profil</a>
      </nav>

      <section id="apercu" className="owner-section" aria-labelledby="owner-overview-heading">
        <div className="owner-section-heading">
          <div>
            <p className="section-kicker">En un coup d’œil</p>
            <h2 id="owner-overview-heading">Votre activité</h2>
          </div>
          <span className="owner-tenant-label">{profile.tenant.name}</span>
        </div>
        <div className="owner-stats-grid">
          <article className="owner-stat-card">
            <span className="owner-stat-icon" aria-hidden="true">⌑</span>
            <span className="owner-stat-value">{badges.length}</span>
            <span className="owner-stat-label">Badge{badges.length === 1 ? "" : "s"} attribué{badges.length === 1 ? "" : "s"}</span>
          </article>
          <article className="owner-stat-card">
            <span className="owner-stat-icon" aria-hidden="true">✓</span>
            <span className="owner-stat-value">{activeBadgeCount}</span>
            <span className="owner-stat-label">Badge{activeBadgeCount === 1 ? "" : "s"} actif{activeBadgeCount === 1 ? "" : "s"}</span>
          </article>
          <article className="owner-stat-card">
            <span className="owner-stat-icon" aria-hidden="true">↗</span>
            <span className="owner-stat-value">{pendingReportCount}</span>
            <span className="owner-stat-label">Signalement{pendingReportCount === 1 ? "" : "s"} à traiter</span>
          </article>
          <article className="owner-stat-card">
            <span className="owner-stat-icon" aria-hidden="true">▤</span>
            <span className="owner-stat-value">{reportCount}</span>
            <span className="owner-stat-label">Signalement{reportCount === 1 ? "" : "s"} reçu{reportCount === 1 ? "" : "s"}</span>
          </article>
        </div>
      </section>

      <section id="rattacher-pack" className="owner-section" aria-labelledby="owner-claim-pack-heading">
        <div className="owner-section-heading">
          <div>
            <p className="section-kicker">Après votre achat</p>
            <h2 id="owner-claim-pack-heading">Rattacher un pack</h2>
          </div>
        </div>
        <div className="owner-pack-claim-panel">
          <div>
            <h3>Vous avez reçu un pack RetrouveMoi ?</h3>
            <p>
              Saisissez le code de rattachement fourni à l’intérieur du pack.
              Une fois rattachés, ses badges apparaîtront dans votre espace et
              vous pourrez les activer en scannant leurs QR.
            </p>
          </div>
          <form action={claimOwnerPack} className="owner-form owner-pack-claim-form">
            <label>
              Code de rattachement
              <input
                autoCapitalize="characters"
                autoComplete="off"
                maxLength={40}
                name="claimCode"
                placeholder="32 caractères"
                required
                spellCheck={false}
                type="text"
              />
            </label>
            <button className="owner-button owner-button-primary" type="submit">
              Rattacher mon pack
            </button>
          </form>
        </div>
      </section>

      <section id="activation" className="owner-section" aria-labelledby="owner-activation-heading">
        <div className="owner-section-heading">
          <div>
            <p className="section-kicker">Votre nouveau badge</p>
            <h2 id="owner-activation-heading">Activer un badge</h2>
          </div>
        </div>
        <OwnerBadgeActivation />
      </section>

      <section id="badges" className="owner-section" aria-labelledby="owner-badges-heading">
        <div className="owner-section-heading">
          <div>
            <p className="section-kicker">Vos objets protégés</p>
            <h2 id="owner-badges-heading">Mes badges</h2>
          </div>
          <span className="owner-section-count">{badges.length} au total</span>
        </div>
        {badges.length === 0 ? (
          <div className="owner-empty-state">
            <span className="owner-empty-icon" aria-hidden="true">⌑</span>
            <h3>Vos badges apparaîtront ici</h3>
            <p>
              Aucun badge n’est encore attribué à votre espace. Une fois votre pack
              rattaché à votre compte, vous pourrez scanner ses QR et activer vos badges ici.
            </p>
          </div>
        ) : (
          <div className="owner-badge-grid">
            {badges.map((badge) => {
              const badgeName =
                badge.objectLabel || getOwnerObjectTypeLabel(badge.objectType);

              return (
                <article className="owner-badge-card" key={badge.id}>
                  <div className="owner-badge-card-top">
                    <div className="owner-badge-symbol" aria-hidden="true">⌑</div>
                    <span className={`owner-pill owner-pill-${badge.status.toLowerCase()}`}>
                      {badgeStatusLabels[badge.status]}
                    </span>
                  </div>
                  <p className="owner-badge-pack">{packTypeLabels[badge.pack.type]} · {getOwnerObjectTypeLabel(badge.objectType)}</p>
                  <h3>{badgeName}</h3>
                  {badge.status === "ACTIVE" ? (
                    <Link className="owner-badge-public-link" href={`/q/${badge.publicCode}`}>
                      Voir la page du badge <span aria-hidden="true">↗</span>
                    </Link>
                  ) : badge.status === "BLOCKED" ? (
                    <p className="owner-badge-note">Ce badge est suspendu et ne peut pas être activé.</p>
                  ) : (
                    <Link className="owner-badge-public-link" href="#activation">
                      Scanner pour activer <span aria-hidden="true">↓</span>
                    </Link>
                  )}

                  <details className="owner-edit-details">
                    <summary>Modifier les informations</summary>
                    <form action={updateOwnerBadge} className="owner-form owner-badge-form">
                      <input name="qrCodeId" type="hidden" value={badge.id} />
                      <label>
                        Type d’objet
                        <select defaultValue={badge.objectType ?? ""} name="objectType">
                          <option value="">Non précisé</option>
                          {OWNER_OBJECT_TYPE_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Nom de l’objet
                        <input
                          defaultValue={badge.objectLabel ?? ""}
                          maxLength={120}
                          name="objectLabel"
                          placeholder="Ex. sac à dos bleu"
                        />
                      </label>
                      <label>
                        Détail privé
                        <textarea
                          defaultValue={badge.secretDetail ?? ""}
                          maxLength={500}
                          name="secretDetail"
                          placeholder="Un détail qui vous aidera à reconnaître l’objet"
                          rows={3}
                        />
                        <span>Visible uniquement dans votre espace.</span>
                      </label>
                      <button className="owner-button owner-button-secondary" type="submit">
                        Enregistrer
                      </button>
                    </form>
                  </details>
                </article>
              );
            })}
          </div>
        )}
        <p className="owner-privacy-note">
          Les informations de vos objets ne sont pas affichées aux personnes qui scannent le QR.
        </p>
      </section>

      <section id="signalements" className="owner-section" aria-labelledby="owner-reports-heading">
        <div className="owner-section-heading">
          <div>
            <p className="section-kicker">Objets retrouvés</p>
            <h2 id="owner-reports-heading">Signalements</h2>
          </div>
          <span className="owner-section-count">{reportCount} reçu{reportCount === 1 ? "" : "s"}</span>
        </div>
        {reports.length === 0 ? (
          <div className="owner-empty-state owner-empty-state-compact">
            <span className="owner-empty-icon" aria-hidden="true">↗</span>
            <h3>Aucun signalement pour le moment</h3>
            <p>Lorsqu’une personne signale avoir retrouvé l’un de vos objets, les informations apparaîtront ici.</p>
          </div>
        ) : (
          <div className="owner-report-list">
            {reports.map((report) => {
              const phoneDigits = report.contactFinder?.replace(/\D/g, "") ?? "";
              const canContactFinder =
                report.contactConsent && phoneDigits.length >= 7 && phoneDigits.length <= 15;
              const reportObject =
                report.qrCode.objectLabel || getOwnerObjectTypeLabel(report.qrCode.objectType);

              return (
                <article className="owner-report-card" key={report.id}>
                  <div className="owner-report-top">
                    <div>
                      <p className="owner-report-date">Trouvé le {formatDate(report.foundAt)}</p>
                      <h3>{reportObject}</h3>
                    </div>
                    <span className={`owner-pill owner-pill-report-${report.status.toLowerCase()}`}>
                      {reportStatusLabels[report.status]}
                    </span>
                  </div>
                  <dl className="owner-report-details">
                    <div>
                      <dt>Lieu décrit</dt>
                      <dd>{report.locationDescription}</dd>
                    </div>
                    <div>
                      <dt>Message</dt>
                      <dd>{report.message}</dd>
                    </div>
                    {report.gpsConsent && report.latitude !== null && report.longitude !== null && (
                      <div>
                        <dt>Position partagée</dt>
                        <dd>{Number(report.latitude).toFixed(5)}, {Number(report.longitude).toFixed(5)}</dd>
                      </div>
                    )}
                    {canContactFinder && (
                      <div>
                        <dt>Contacter la personne</dt>
                        <dd>
                          <a href={`https://wa.me/${phoneDigits}`} rel="noreferrer" target="_blank">
                            WhatsApp · {report.contactFinder}
                          </a>
                        </dd>
                      </div>
                    )}
                  </dl>
                  {report.status === "PENDING" && (
                    <form action={reviewOwnerReport} className="owner-report-actions">
                      <input name="reportId" type="hidden" value={report.id} />
                      <button className="owner-button owner-button-primary" name="status" value="CONFIRMED" type="submit">
                        Confirmer le signalement
                      </button>
                      <button className="owner-button owner-button-quiet" name="status" value="FALSE" type="submit">
                        Signaler comme incorrect
                      </button>
                    </form>
                  )}
                  <p className="owner-report-received">Reçu le {formatDate(report.createdAt)}</p>
                </article>
              );
            })}
          </div>
        )}
        {reportCount > reports.length && (
          <p className="owner-more-reports">
            Les {reports.length} signalements les plus récents sont affichés.
          </p>
        )}
      </section>

      <section id="profil" className="owner-section" aria-labelledby="owner-profile-heading">
        <div className="owner-section-heading">
          <div>
            <p className="section-kicker">Vos coordonnées</p>
            <h2 id="owner-profile-heading">Mon profil</h2>
          </div>
        </div>
        <div className="owner-profile-card">
          <form action={updateOwnerProfile} className="owner-form">
            <label>
              Nom complet
              <input defaultValue={profile.name} maxLength={160} name="name" required />
            </label>
            <label>
              Numéro WhatsApp
              <input
                autoComplete="tel"
                defaultValue={profile.whatsapp}
                maxLength={32}
                name="whatsapp"
                required
                type="tel"
              />
            </label>
            <div className="owner-readonly-field">
              <span>Adresse e-mail</span>
              <strong>{profile.email}</strong>
              <small>Pour modifier votre adresse e-mail, contactez l’assistance.</small>
            </div>
            <button className="owner-button owner-button-primary" type="submit">
              Enregistrer mes coordonnées
            </button>
          </form>
          <aside className="owner-profile-security">
            <span aria-hidden="true">✓</span>
            <div>
              <h3>Votre espace est privé</h3>
              <p>Seul votre compte connecté peut consulter ces informations et vos signalements.</p>
            </div>
          </aside>
        </div>
      </section>

    </section>
  );
}
