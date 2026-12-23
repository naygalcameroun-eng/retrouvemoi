import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandMark, SiteFooter } from "../../../../components/site-chrome";
import { getFinderChatCookieName, verifyFinderAccessToken } from "@/lib/finder-chat";
import { isValidPublicQrCode } from "@/lib/qr-code-format";
import { getPrismaClient } from "@/lib/prisma";
import { sendFinderChatMessage } from "./actions";

export const metadata: Metadata = {
  title: "Conversation sur un objet retrouvé — RetrouveMoi",
  robots: { index: false, follow: false },
};

function formatMessageDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

async function FinderConversation({
  params,
  searchParams,
}: {
  params: Promise<{ code: string; reportId: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  await connection();
  const [{ code, reportId }, { status }] = await Promise.all([params, searchParams]);
  if (!isValidPublicQrCode(code) || !/^[0-9a-f-]{36}$/i.test(reportId)) {
    notFound();
  }

  const cookieStore = await cookies();
  const accessToken = cookieStore.get(getFinderChatCookieName(reportId))?.value;
  const report = await getPrismaClient().report.findFirst({
    where: {
      id: reportId,
      status: { not: "FALSE" },
      finderAccessExpiresAt: { gt: new Date() },
      finderAccessTokenHash: { not: null },
      qrCode: { is: { publicCode: code } },
    },
    select: {
      id: true,
      message: true,
      status: true,
      createdAt: true,
      finderAccessTokenHash: true,
      messages: {
        select: { id: true, sender: true, message: true, createdAt: true },
        orderBy: { createdAt: "asc" },
        take: 30,
      },
    },
  });

  if (
    !report ||
    !verifyFinderAccessToken(accessToken, report.finderAccessTokenHash)
  ) {
    notFound();
  }

  const followupPath = `/trouver/${code}/suivi/${reportId}`;

  return (
    <section className="public-flow-card" id="conversation">
      <Link className="brand qr-scan-brand" href="/" aria-label="RetrouveMoi, accueil">
        <BrandMark />
        <span>
          Retrouve<span className="brand-accent">Moi</span>
        </span>
      </Link>
      <p className="section-kicker">Signalement envoyé</p>
      <h1>Conversation avec le propriétaire</h1>
      <p className="public-flow-description">
        Garde cette page pour lire les réponses. Elle fonctionne sur cet appareil
        pendant 30 jours. Tu peux partager ton numéro ou convenir d’un échange ici.
      </p>
      {report.status === "CONFIRMED" && (
        <p className="finder-feedback finder-feedback-success" role="status">
          Le propriétaire a confirmé le signalement. Vous pouvez poursuivre l’échange ici.
        </p>
      )}
      {status === "message-sent" && (
        <p className="finder-feedback finder-feedback-success" role="status">
          Ton message a été envoyé.
        </p>
      )}
      {status === "invalid" && (
        <p className="finder-feedback finder-feedback-error" role="alert">
          Le message doit contenir au maximum 2 000 caractères.
        </p>
      )}
      {status === "limited" && (
        <p className="finder-feedback finder-feedback-error" role="alert">
          Trop de messages ont été envoyés. Réessaie dans une heure.
        </p>
      )}
      <div className="finder-chat-list" aria-live="polite">
        <article className="finder-chat-message finder-chat-message-finder">
          <div>
            <strong>Ton signalement</strong>
            <time dateTime={report.createdAt.toISOString()}>
              {formatMessageDate(report.createdAt)}
            </time>
          </div>
          <p>{report.message}</p>
        </article>
        {report.messages.map((entry) => (
          <article
            className={`finder-chat-message finder-chat-message-${entry.sender.toLowerCase()}`}
            key={entry.id}
          >
            <div>
              <strong>{entry.sender === "OWNER" ? "Propriétaire" : "Toi"}</strong>
              <time dateTime={entry.createdAt.toISOString()}>
                {formatMessageDate(entry.createdAt)}
              </time>
            </div>
            <p>{entry.message}</p>
          </article>
        ))}
      </div>
      {report.messages.length === 30 && (
        <p className="finder-privacy">Les 30 derniers messages sont affichés.</p>
      )}
      <Link className="finder-refresh-link" href={followupPath}>
        Actualiser la conversation
      </Link>
      <form action={sendFinderChatMessage} className="finder-chat-form">
        <input name="code" type="hidden" value={code} />
        <input name="reportId" type="hidden" value={reportId} />
        <label className="finder-field">
          Écrire au propriétaire
          <textarea maxLength={2000} name="message" required rows={3} />
        </label>
        <button className="button button-primary finder-submit" type="submit">
          Envoyer le message <span aria-hidden="true">→</span>
        </button>
      </form>
      <p className="finder-privacy">
        Seuls toi et le propriétaire connecté pouvez lire cette conversation. Si tu
        partages un numéro, il sera visible par le propriétaire.
      </p>
    </section>
  );
}

export default function FinderFollowupPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string; reportId: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  return (
    <main className="qr-scan-page">
      <div className="qr-scan-content">
        <Suspense fallback={<p className="public-flow-loading">Chargement…</p>}>
          <FinderConversation params={params} searchParams={searchParams} />
        </Suspense>
      </div>
      <SiteFooter />
    </main>
  );
}
