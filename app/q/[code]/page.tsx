import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BrandMark, SiteFooter } from "../../components/site-chrome";
import { getPublicQrCodeState } from "@/lib/qr-codes";

export const metadata: Metadata = {
  title: "Badge QR — RetrouveMoi",
  description: "Page de vérification d’un badge QR RetrouveMoi.",
  robots: { index: false, follow: false },
};

function LoadingCard() {
  return (
    <section className="qr-scan-card qr-scan-card-loading" aria-live="polite" aria-busy="true">
      <Link className="brand qr-scan-brand" href="/" aria-label="RetrouveMoi, accueil">
        <BrandMark />
        <span>
          Retrouve<span className="brand-accent">Moi</span>
        </span>
      </Link>
      <div className="qr-scan-icon qr-scan-icon-loading" aria-hidden="true">
        <span className="qr-loading-dot" />
      </div>
      <p className="section-kicker">Vérification</p>
      <h1>Nous vérifions ce badge.</h1>
      <p className="qr-scan-description">Cela ne prend qu’un instant.</p>
    </section>
  );
}

async function ResolvedQrPage({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<never> {
  const { code } = await params;
  const state = await getPublicQrCodeState(code);

  if (state === "ACTIVE") {
    redirect(`/trouver/${code}`);
  }

  if (state === "INACTIVE") {
    redirect(`/activation/${code}`);
  }

  notFound();
}

export default function PublicQrPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <main className="qr-scan-page">
      <div className="qr-scan-content">
        <Suspense fallback={<LoadingCard />}>
          <ResolvedQrPage params={params} />
        </Suspense>
      </div>
      <SiteFooter />
    </main>
  );
}
