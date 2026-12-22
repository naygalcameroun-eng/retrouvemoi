import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark, SiteFooter } from "../components/site-chrome";
import QrScanner from "./qr-scanner";

export const metadata: Metadata = {
  title: "Scanner un QR — RetrouveMoi",
  description:
    "Scannez un badge RetrouveMoi avec la caméra de votre téléphone ou saisissez son code.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ScannerPage() {
  return (
    <main className="scanner-page">
      <header className="scanner-header section-wrap">
        <Link className="brand" href="/" aria-label="RetrouveMoi, accueil">
          <BrandMark />
          <span>
            Retrouve<span className="brand-accent">Moi</span>
          </span>
        </Link>
        <Link className="scanner-back-link" href="/boutique">
          Retour à la boutique
        </Link>
      </header>

      <section className="scanner-content section-wrap">
        <div className="scanner-intro">
          <p className="section-kicker">Scanner un badge</p>
          <h1>Un objet retrouvé ? Le bon réflexe commence ici.</h1>
          <p>
            Scannez le QR code pour ouvrir directement le badge. Si vous ne
            pouvez pas utiliser la caméra, saisissez le code imprimé dessous.
          </p>
        </div>
        <QrScanner />
      </section>

      <SiteFooter />
    </main>
  );
}
