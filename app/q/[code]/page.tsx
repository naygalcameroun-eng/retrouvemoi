import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BrandMark, SiteFooter } from "../../components/site-chrome";
import { isPublicQrCodeActive } from "@/lib/qr-codes";

export const metadata: Metadata = {
  title: "Badge QR — RetrouveMoi",
  description: "Page de vérification d’un badge QR RetrouveMoi.",
  robots: {
    index: false,
    follow: false,
  },
};

type ScanState = "active" | "unavailable" | "loading";

function ScanCard({ state }: { state: ScanState }) {
  const isActive = state === "active";
  const isLoading = state === "loading";

  return (
    <section
      className={`qr-scan-card qr-scan-card-${state}`}
      aria-live={isLoading ? "polite" : undefined}
      aria-busy={isLoading}
    >
      <Link className="brand qr-scan-brand" href="/" aria-label="RetrouveMoi, accueil">
        <BrandMark />
        <span>
          Retrouve<span className="brand-accent">Moi</span>
        </span>
      </Link>

      <div className={`qr-scan-icon qr-scan-icon-${state}`} aria-hidden="true">
        {isActive ? (
          <svg viewBox="0 0 32 32" fill="none">
            <path
              d="m8 16.5 5.2 5.2L24.5 10"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : isLoading ? (
          <span className="qr-loading-dot" />
        ) : (
          <span>!</span>
        )}
      </div>

      <p className="section-kicker">
        {isLoading
          ? "Vérification"
          : isActive
            ? "Badge RetrouveMoi actif"
            : "Badge indisponible"}
      </p>
      <h1>
        {isLoading
          ? "Nous vérifions ce badge."
          : isActive
            ? "Merci de l’avoir scanné."
            : "Ce badge ne peut pas être utilisé."}
      </h1>
      <p className="qr-scan-description">
        {isLoading
          ? "Cela ne prend qu’un instant."
          : isActive
            ? "Vous avez trouvé un objet équipé de RetrouveMoi. Le signalement sécurisé sera bientôt disponible."
            : "Le code est invalide, non activé ou désactivé. Vérifiez le lien. Aucune information sur l’objet ou son propriétaire n’est affichée."}
      </p>

      {!isLoading && (
        <div className="qr-privacy-note">
          <span aria-hidden="true">✓</span>
          Les coordonnées du propriétaire restent privées.
        </div>
      )}

      <Link className="button button-primary qr-home-link" href="/">
        Retour à RetrouveMoi <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}

async function ResolvedQrCard({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const isActive = await isPublicQrCodeActive(code);

  return <ScanCard state={isActive ? "active" : "unavailable"} />;
}

export default function PublicQrPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <main className="qr-scan-page">
      <div className="qr-scan-content">
        <Suspense fallback={<ScanCard state="loading" />}>
          <ResolvedQrCard params={params} />
        </Suspense>
      </div>
      <SiteFooter />
    </main>
  );
}
