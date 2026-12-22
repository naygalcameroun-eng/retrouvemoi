import Link from "next/link";

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        <path
          d="M16 3.5 27 8v7.7c0 6.3-4.3 10.8-11 13.1C9.3 26.5 5 22 5 15.7V8l11-4.5Z"
          fill="currentColor"
        />
        <path
          d="m10.5 16.2 3.6 3.6 7.5-8"
          stroke="#142E35"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.8"
        />
      </svg>
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="RetrouveMoi, accueil">
        <BrandMark />
        <span>
          Retrouve<span className="brand-accent">Moi</span>
        </span>
      </Link>
      <nav className="desktop-nav" aria-label="Navigation principale">
        <Link href="/#fonctionnement">Comment ça marche</Link>
        <Link href="/#confidentialite">Confidentialité</Link>
        <Link href="/boutique">Boutique</Link>
        <Link href="/scanner">Scanner un QR</Link>
      </nav>
      <nav className="header-actions" aria-label="Espace propriétaire">
        <Link className="header-login" href="/connexion">
          Se connecter
        </Link>
        <Link className="header-link" href="/inscription">
          Créer un compte <span aria-hidden="true">↗</span>
        </Link>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link className="brand footer-brand" href="/">
        <BrandMark />
        <span>
          Retrouve<span className="brand-accent">Moi</span>
        </span>
      </Link>
      <p>Un projet NAYGAL · Service en préparation</p>
    </footer>
  );
}
