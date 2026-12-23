import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrandMark, SiteFooter } from "../../components/site-chrome";
import { createFinderChallenge } from "@/lib/finder-captcha";
import { getPublicQrCodeState } from "@/lib/qr-codes";
import { isValidPublicQrCode } from "@/lib/qr-code-format";
import { getSupabaseServiceRoleKey } from "@/lib/supabase-admin";

export const metadata: Metadata = {
  title: "Signaler un objet retrouvé — RetrouveMoi",
  description: "Envoyez un signalement privé pour aider à rendre un objet à son propriétaire.",
  robots: { index: false, follow: false },
};

const finderMessages: Record<string, { tone: "success" | "error"; text: string }> = {
  received: {
    tone: "success",
    text: "Votre signalement a été envoyé au propriétaire. Merci de votre aide.",
  },
  invalid: {
    tone: "error",
    text: "Vérifiez les informations saisies, la photo et la réponse au contrôle anti-robot.",
  },
  limited: {
    tone: "error",
    text: "La limite de signalements est atteinte pour ce badge ou cette connexion. Réessayez plus tard.",
  },
  blocked: {
    tone: "error",
    text: "Ce numéro ne peut plus envoyer de signalements.",
  },
  unavailable: {
    tone: "error",
    text: "Le formulaire de signalement est temporairement indisponible. Réessayez plus tard.",
  },
};

async function FinderContent({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const [{ code }, { status }] = await Promise.all([params, searchParams]);
  if (!isValidPublicQrCode(code)) {
    notFound();
  }

  const state = await getPublicQrCodeState(code);
  if (state === "UNAVAILABLE") {
    notFound();
  }

  const message = status ? finderMessages[status] : undefined;
  const configured =
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim());
  const challenge = configured
    ? createFinderChallenge(getSupabaseServiceRoleKey())
    : null;

  return (
    <section className="public-flow-card" id="finder">
      <Link className="brand qr-scan-brand" href="/" aria-label="RetrouveMoi, accueil">
        <BrandMark />
        <span>
          Retrouve<span className="brand-accent">Moi</span>
        </span>
      </Link>
      <p className="section-kicker">Objet retrouvé</p>
      <h1>Aidez-nous à le rendre à son propriétaire.</h1>
      <p className="public-flow-description">
        Décrivez où vous avez trouvé l’objet et joignez une photo. Ces informations
        seront envoyées au propriétaire en privé.
      </p>

      {message && (
        <p className={`finder-feedback finder-feedback-${message.tone}`} role={message.tone === "error" ? "alert" : "status"}>
          {message.text}
        </p>
      )}

      {challenge ? (
        <form
          action={`/trouver/${code}/report`}
          className="finder-form"
          encType="multipart/form-data"
          method="post"
        >
          <label className="finder-field">
            Photo de l’objet <span aria-hidden="true">*</span>
            <input accept="image/jpeg,image/png,image/webp" name="photo" required type="file" />
            <small>JPG, PNG ou WebP, 3 Mo maximum. La photo n’est visible que par le propriétaire.</small>
          </label>

          <label className="finder-field">
            Où l’avez-vous trouvé ? <span aria-hidden="true">*</span>
            <textarea maxLength={500} minLength={3} name="location" required rows={3} />
          </label>

          <label className="finder-field">
            Message au propriétaire <span aria-hidden="true">*</span>
            <textarea maxLength={2000} minLength={10} name="message" required rows={4} />
          </label>

          <label className="finder-field">
            Date et heure de découverte <span aria-hidden="true">*</span>
            <input name="foundAt" required type="datetime-local" />
          </label>

          <label className="finder-field">
            Votre numéro WhatsApp ou téléphone <span aria-hidden="true">*</span>
            <input
              autoComplete="tel"
              maxLength={32}
              name="contact"
              placeholder="+237 6XX XXX XXX"
              required
              type="tel"
            />
          </label>
          <label className="finder-consent">
            <input name="contactConsent" required type="checkbox" />
            J’accepte que le propriétaire utilise ce numéro pour me contacter au sujet de l’objet.
          </label>

          <fieldset className="finder-gps-fields">
            <legend>Position GPS (facultative)</legend>
            <div>
              <label className="finder-field">
                Latitude
                <input max="90" min="-90" name="latitude" step="any" type="number" />
              </label>
              <label className="finder-field">
                Longitude
                <input max="180" min="-180" name="longitude" step="any" type="number" />
              </label>
            </div>
            <label className="finder-consent">
              <input name="gpsConsent" type="checkbox" />
              J’accepte de partager ces coordonnées avec le propriétaire.
            </label>
          </fieldset>

          <label className="finder-field finder-challenge">
            Contrôle anti-robot : {challenge.question}
            <input autoComplete="off" inputMode="numeric" maxLength={2} name="challengeAnswer" required />
          </label>
          <input name="challengeToken" type="hidden" value={challenge.token} />
          <label className="finder-honeypot" aria-hidden="true">
            Société
            <input autoComplete="off" name="company" tabIndex={-1} />
          </label>

          <button className="button button-primary finder-submit" type="submit">
            Envoyer le signalement <span aria-hidden="true">→</span>
          </button>
          <p className="finder-privacy">
            Votre photo, votre message et vos coordonnées ne sont pas publiés. Le propriétaire
            pourra consulter la photo après s’être connecté.
          </p>
        </form>
      ) : (
        <p className="finder-feedback finder-feedback-error" role="alert">
          Le signalement est momentanément indisponible. L’équipe doit configurer le stockage privé.
        </p>
      )}

      {state === "INACTIVE" && (
        <p className="public-flow-alternate">
          Propriétaire de ce pack ?{" "}
          <Link href={`/activation/${code}`}>Accéder à son activation</Link>
        </p>
      )}
    </section>
  );
}

export default function FinderPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  return (
    <main className="qr-scan-page">
      <div className="qr-scan-content">
        <Suspense fallback={<p className="public-flow-loading">Chargement…</p>}>
          <FinderContent params={params} searchParams={searchParams} />
        </Suspense>
      </div>
      <SiteFooter />
    </main>
  );
}
