import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandMark, SiteFooter } from "../components/site-chrome";
import { signOutOwner } from "../auth/actions";
import {
  updateOwnerBadge,
  updateOwnerProfile,
  reviewOwnerReport,
  sendOwnerReportMessage,
} from "./actions";
import OwnerPackActivation from "./owner-pack-activation";
import { OWNER_OBJECT_TYPE_OPTIONS, getOwnerObjectTypeLabel } from "@/lib/owner-dashboard-validation";
import { isValidPublicQrCode } from "@/lib/qr-code-format";
import { requireOwnerSession } from "@/lib/owner-session";

export const metadata: Metadata = {
  title: "Espace propriétaire — RetrouveMoi",
  robots: { index: false, follow: false },
};

type OwnerSpacePageProps = {
  searchParams: Promise<{ status?: string; activationCode?: string }>;
};

const feedbackMessages: Record<string, { tone: "success" | "error"; text: string }> = {
  "profile-saved": { tone: "success", text: "Vos coordonnées ont été mises à jour." },
  "profile-name": { tone: "error", text: "Le nom doit contenir entre 2 et 160 caractères." },
  "profile-whatsapp": { tone: "error", text: "Saisissez un numéro WhatsApp valide, avec 7 à 15 chiffres." },
  "profile-save-failed": { tone: "error", text: "Les coordonnées n’ont pas pu être enregistrées. Réessayez." },
  "badge-saved": { tone: "success", text: "Les informations du badge ont été enregistrées." },
  "object-type-required": { tone: "error", text: "Choisissez le type de chaque badge actif pour l’assigner à un objet." },
  "object-detail-required": { tone: "error", text: "Ajoutez un détail secret pour aider à vérifier l’objet retrouvé." },
  "pack-activated": { tone: "success", text: "Le pack est activé. Tous ses badges sont maintenant utilisables." },
  "pack-already-active": { tone: "success", text: "Ce pack est déjà activé." },
  "pack-activation-invalid": { tone: "error", text: "Scannez un QR valide et saisissez le code secret du pack (12 à 72 caractères)." },
  "pack-secret-invalid": { tone: "error", text: "Le code secret ne correspond pas à ce pack." },
  "pack-activation-unavailable": { tone: "error", text: "Ce pack n’est pas disponible pour ce compte ou ne peut pas être activé." },
  "badge-not-found": { tone: "error", text: "Ce badge ne vous est pas attribué ou n’est plus disponible." },
  "object-type": { tone: "error", text: "Choisissez un type d’objet dans la liste." },
  "object-label": { tone: "error", text: "Le nom de l’objet ne peut pas dépasser 120 caractères." },
  "object-detail": { tone: "error", text: "Le détail privé ne peut pas dépasser 500 caractères." },
  "report-updated": { tone: "success", text: "Votre décision sur le signalement a été enregistrée." },
  "report-declined": { tone: "success", text: "Signalement refusé. Son message, ses coordonnées et sa photo ont été supprimés." },
  "report-finder-banned": { tone: "success", text: "Signalement refusé; son contenu a été supprimé et ce numéro ne peut plus soumettre de signalement." },
  "report-photo-delete-failed": { tone: "error", text: "Le signalement a été refusé, mais sa photo n’a pas pu être supprimée. Contactez l’assistance." },
  "message-sent": { tone: "success", text: "Votre message a été ajouté à la conversation avec le Finder." },
  "message-invalid": { tone: "error", text: "Le message doit contenir au maximum 2 000 caractères." },
  "chat-unavailable": { tone: "error", text: "Cette conversation a expiré ou n’est plus disponible." },
  "report-not-found": { tone: "error", text: "Ce signalement n’est pas disponible dans votre espace." },
  "report-unavailable": { tone: "error", text: "Ce signalement a déjà été traité ou n’est plus disponible." },
};

const badgeStatusLabels = {
  IN_STOCK: "Pack à activer",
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
  const [{ status, activationCode }, { profile, prisma }] = await Promise.all([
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
            finderAccessExpiresAt: true,
            qrCode: {
              select: { objectType: true, objectLabel: true, secretDetail: true },
            },
            messages: {
              select: { id: true, sender: true, message: true, createdAt: true },
              orderBy: { createdAt: "desc" },
              take: 30,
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
  const unassignedBadgeCount = badges.filter(
    (badge) => badge.status === "ACTIVE" && (!badge.objectType || !badge.secretDetail),
  ).length;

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
        {unassignedBadgeCount > 0 && (
          <p className="owner-assignment-reminder">
            {unassignedBadgeCount} badge{unassignedBadgeCount === 1 ? "" : "s"} à assigner :
            choisissez l’objet et ajoutez un détail secret pour chaque badge.{" "}
            <a href="#badges">Compléter maintenant</a>
          </p>
        )}
      </section>

      <section id="activation" className="owner-pack-activation-entry" aria-labelledby="owner-activation-heading">
        <div className="owner-section-heading">
          <div>
            <p className="section-kicker">Après votre achat</p>
            <h2 id="owner-activation-heading">Activer un pack</h2>
            <p>Scannez un badge et entrez le code secret du pack. Un seul QR active tous les badges du pack.</p>
          </div>
        </div>
        <OwnerPackActivation
          initialPublicCode={
            isValidPublicQrCode(activationCode) ? activationCode : undefined
          }
        />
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
              Aucun badge n’est encore attribué à votre espace. Après l’achat,
              scannez un QR du pack et saisissez son code secret pour l’activer.
            </p>
          </div>
        ) : (
          <div className="owner-badge-grid">
            {badges.map((badge) => {
              const badgeName =
                badge.objectLabel || getOwnerObjectTypeLabel(badge.objectType);
              const needsAssignment =
                badge.status === "ACTIVE" && (!badge.objectType || !badge.secretDetail);

              return (
                <article className="owner-badge-card" key={badge.id}>
                  <div className="owner-badge-card-top">
                    <div className="owner-badge-symbol" aria-hidden="true">⌑</div>
                    <span
                      className={`owner-pill ${
                        needsAssignment
                          ? "owner-pill-unassigned"
                          : `owner-pill-${badge.status.toLowerCase()}`
                      }`}
                    >
                      {needsAssignment ? "À configurer" : badgeStatusLabels[badge.status]}
                    </span>
                  </div>
                  <p className="owner-badge-pack">{packTypeLabels[badge.pack.type]} · {getOwnerObjectTypeLabel(badge.objectType)}</p>
                  <h3>
                    {badge.status === "ACTIVE" && !badge.objectType
                      ? "Objet à identifier"
                      : badgeName}
                  </h3>
                  {badge.status === "ACTIVE" ? (
                    <Link className="owner-badge-public-link" href={`/q/${badge.publicCode}`}>
                      Voir la page du badge <span aria-hidden="true">↗</span>
                    </Link>
                  ) : badge.status === "BLOCKED" ? (
                    <p className="owner-badge-note">Ce badge est suspendu et ne peut pas être activé.</p>
                  ) : (
                    <p className="owner-badge-note">Activez le pack pour rendre ses badges utilisables.</p>
                  )}

                  <details className="owner-edit-details">
                    <summary>
                      {needsAssignment ? "Assigner cet objet" : "Modifier les informations"}
                    </summary>
                    <form action={updateOwnerBadge} className="owner-form owner-badge-form">
                      <input name="qrCodeId" type="hidden" value={badge.id} />
                      <label>
                        Type d’objet
                        <select
                          defaultValue={badge.objectType ?? ""}
                          name="objectType"
                          required={badge.status === "ACTIVE"}
                        >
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
                        Détail secret pour reconnaître l’objet
                        <textarea
                          defaultValue={badge.secretDetail ?? ""}
                          maxLength={500}
                          name="secretDetail"
                          placeholder="Ex. une petite marque rouge à l’intérieur"
                          required={badge.status === "ACTIVE"}
                          rows={3}
                        />
                        <span>Ce détail reste privé et sert à vérifier les signalements.</span>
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
                  {report.status === "FALSE" ? (
                    <p className="owner-report-received">
                      Les informations et la photo de ce signalement ont été supprimées.
                    </p>
                  ) : (
                    <dl className="owner-report-details">
                      <div>
                        <dt>Lieu décrit</dt>
                        <dd>{report.locationDescription}</dd>
                      </div>
                      <div>
                        <dt>Message</dt>
                        <dd>{report.message}</dd>
                      </div>
                      {report.qrCode.secretDetail && (
                        <div>
                          <dt>Détail secret de l’objet</dt>
                          <dd>{report.qrCode.secretDetail}</dd>
                        </div>
                      )}
                      {report.gpsConsent && report.latitude !== null && report.longitude !== null && (
                        <div>
                          <dt>Position partagée</dt>
                          <dd>{Number(report.latitude).toFixed(5)}, {Number(report.longitude).toFixed(5)}</dd>
                        </div>
                      )}
                      {report.contactConsent && report.contactFinder && (
                        <div>
                          <dt>Téléphone communiqué par le Finder</dt>
                          <dd>{report.contactFinder}</dd>
                        </div>
                      )}
                    </dl>
                  )}
                  {report.status !== "FALSE" && (
                    <Link
                      className="owner-report-photo-link"
                      href={`/api/owner/reports/${report.id}/photo`}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Voir la photo privée
                    </Link>
                  )}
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
                  {report.status !== "FALSE" &&
                    report.finderAccessExpiresAt &&
                    report.finderAccessExpiresAt > new Date() && (
                      <details className="owner-report-conversation">
                        <summary>
                          Conversation avec le Finder ({report.messages.length})
                        </summary>
                        <div className="owner-chat-list">
                          <article className="owner-chat-message owner-chat-message-finder">
                            <strong>Signalement initial · {formatDate(report.foundAt)}</strong>
                            <p>{report.message}</p>
                          </article>
                          {[...report.messages].reverse().map((entry) => (
                            <article
                              className={`owner-chat-message owner-chat-message-${entry.sender.toLowerCase()}`}
                              key={entry.id}
                            >
                              <strong>
                                {entry.sender === "OWNER" ? "Vous" : "Finder"} · {formatDate(entry.createdAt)}
                              </strong>
                              <p>{entry.message}</p>
                            </article>
                          ))}
                        </div>
                        <form action={sendOwnerReportMessage} className="owner-form owner-chat-form">
                          <input name="reportId" type="hidden" value={report.id} />
                          <label>
                            Votre message
                            <textarea
                              maxLength={2000}
                              name="message"
                              placeholder="Répondez au Finder; vous pouvez lui partager votre numéro si vous le souhaitez."
                              required
                              rows={3}
                            />
                          </label>
                          <button className="owner-button owner-button-primary" type="submit">
                            Envoyer au Finder
                          </button>
                        </form>
                      </details>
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
