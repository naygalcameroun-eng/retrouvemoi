import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BrandMark, SiteFooter } from "../../components/site-chrome";
import OwnerPackActivation from "../../espace-proprietaire/owner-pack-activation";
import { getPublicQrCodeState } from "@/lib/qr-codes";
import { isValidPublicQrCode } from "@/lib/qr-code-format";

export const metadata: Metadata = {
  title: "Activer un pack — RetrouveMoi",
  description: "Activez votre pack de badges RetrouveMoi.",
  robots: { index: false, follow: false },
};

async function ActivationContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  if (!isValidPublicQrCode(code)) {
    notFound();
  }

  const state = await getPublicQrCodeState(code);
  if (state === "UNAVAILABLE") {
    notFound();
  }
  if (state === "ACTIVE") {
    redirect(`/trouver/${code}`);
  }

  return (
    <section className="public-flow-card">
      <Link className="brand qr-scan-brand" href="/" aria-label="RetrouveMoi, accueil">
        <BrandMark />
        <span>
          Retrouve<span className="brand-accent">Moi</span>
        </span>
      </Link>
      <p className="section-kicker">Activation du pack</p>
      <h1>Activez tous les badges de votre pack.</h1>
      <p className="public-flow-description">
        Scannez un badge du pack depuis votre espace propriétaire ou saisissez son
        code secret pour activer le pack entier.
      </p>
      <OwnerPackActivation initialPublicCode={code} />
      <p className="public-flow-alternate">
        Vous avez trouvé cet objet ?{" "}
        <Link href={`/trouver/${code}`}>Signaler l’objet, même avant son activation</Link>
      </p>
    </section>
  );
}

export default function PackActivationPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <main className="qr-scan-page">
      <div className="qr-scan-content">
        <Suspense fallback={<p className="public-flow-loading">Chargement…</p>}>
          <ActivationContent params={params} />
        </Suspense>
      </div>
      <SiteFooter />
    </main>
  );
}
