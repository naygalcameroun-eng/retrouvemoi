import Link from "next/link";
import { BrandMark, SiteFooter, SiteHeader } from "./components/site-chrome";

const steps = [
  {
    number: "01",
    title: "Équipez vos objets",
    description:
      "Associez un badge QR à un objet que vous souhaitez retrouver plus facilement.",
  },
  {
    number: "02",
    title: "Un proche le retrouve",
    description:
      "La personne qui le trouve scanne le badge avec l’appareil photo de son téléphone.",
  },
  {
    number: "03",
    title: "Vous êtes informé",
    description:
      "Un signalement avec photo vous aide à confirmer qu’il s’agit bien de votre objet.",
  },
];

function QrIllustration() {
  return (
    <div className="hero-visual" aria-label="Illustration d’un badge avec QR code">
      <div className="visual-orbit orbit-one" />
      <div className="visual-orbit orbit-two" />
      <div className="badge-card">
        <div className="badge-card-top">
          <span className="mini-brand">
            <BrandMark />
            RetrouveMoi
          </span>
          <span className="badge-dot" />
        </div>
        <svg
          className="qr-art"
          viewBox="0 0 132 132"
          role="img"
          aria-label="QR code décoratif"
        >
          <rect width="132" height="132" rx="8" fill="#fff" />
          <g fill="#142E35">
            <path d="M8 8h36v36H8zM14 14v24h24V14z" />
            <path d="M20 20h12v12H20zM88 8h36v36H88zM94 14v24h24V14z" />
            <path d="M100 20h12v12h-12zM8 88h36v36H8zM14 94v24h24V94zM20 100h12v12H20z" />
            <path d="M52 8h8v8h-8zM68 8h8v16h-8zM52 24h8v8h-8zM60 32h8v8h-8zM76 32h8v8h-8zM48 48h8v8h-8zM64 48h8v8h-8zM80 48h8v8h-8zM96 48h8v8h-8zM112 48h8v8h-8z" />
            <path d="M8 52h8v8H8zM24 52h8v8h-8zM40 52h8v8h-8zM16 64h8v8h-8zM32 64h8v8h-8zM48 64h8v8h-8zM56 56h8v8h-8zM72 64h8v8h-8zM88 64h8v8h-8zM104 64h8v8h-8zM120 64h4v8h-4z" />
            <path d="M52 80h8v8h-8zM68 80h8v8h-8zM84 80h8v8h-8zM100 80h8v8h-8zM116 80h8v8h-8zM48 96h8v8h-8zM64 96h8v8h-8zM80 96h8v8h-8zM96 96h8v8h-8zM112 96h8v8h-8zM52 112h8v8h-8zM68 112h8v8h-8zM84 112h8v8h-8zM100 112h8v8h-8zM116 112h8v8h-8z" />
          </g>
        </svg>
        <div className="badge-caption">
          <span className="badge-caption-line" />
          <span className="badge-caption-line short" />
        </div>
      </div>
      <div className="floating-note">
        <span className="note-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <circle cx="12" cy="9" r="2.3" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        </span>
        <span>
          <strong>Un lien, pas vos coordonnées</strong>
          <small>Votre vie privée reste la vôtre</small>
        </span>
      </div>
      <span className="visual-spark spark-one" aria-hidden="true">✳</span>
      <span className="visual-spark spark-two" aria-hidden="true">✳</span>
    </div>
  );
}

export default function Home() {
  return (
    <main>
      <SiteHeader />

      <section className="hero section-wrap" id="accueil">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            Bientôt disponible
          </div>
          <h1>
            Les objets perdus
            <br />
            <span>retrouvent leur chemin.</span>
          </h1>
          <p className="hero-description">
            Un badge QR, un scan avec un téléphone, et une façon plus simple
            d’être prévenu quand quelqu’un retrouve votre objet.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/boutique">
              Voir les packs
              <span aria-hidden="true">→</span>
            </Link>
            <a className="hero-secondary" href="#fonctionnement">
              Comprendre le principe <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="trust-row">
            <span className="trust-icon" aria-hidden="true">✓</span>
            <span>Vos coordonnées ne sont pas affichées publiquement</span>
          </div>
        </div>
        <QrIllustration />
      </section>

      <section className="steps-section" id="fonctionnement">
        <div className="section-wrap">
          <div className="section-heading">
            <p className="section-kicker">Simple comme un scan</p>
            <h2>Un petit geste peut tout changer.</h2>
            <p>
              RetrouveMoi est conçu pour faciliter le premier contact, sans
              compliquer la vie de la personne qui retrouve votre objet.
            </p>
          </div>
          <div className="steps-grid">
            {steps.map((step) => (
              <article className="step-card" key={step.number}>
                <span className="step-number">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="privacy-section section-wrap" id="confidentialite">
        <div className="privacy-symbol" aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none">
            <path
              d="M24 5 40 11v11.2c0 9.2-6.2 15.7-16 20.1C14.2 37.9 8 31.4 8 22.2V11l16-6Z"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="m17.5 23.5 4.3 4.3 9-9.6"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div className="privacy-copy">
          <p className="section-kicker">La confiance d’abord</p>
          <h2>Retrouver un objet ne devrait pas exposer votre vie privée.</h2>
          <p>
            Le principe est de vous permettre d’être mis en relation sans
            afficher vos coordonnées personnelles. Les informations de contact
            et de localisation restent sous votre contrôle.
          </p>
          <div className="privacy-points">
            <span><b>✓</b> Contact soumis à votre accord</span>
            <span><b>✓</b> Localisation facultative</span>
          </div>
        </div>
      </section>

      <section className="closing-section">
        <div className="section-wrap closing-content">
          <div>
            <p className="section-kicker">RetrouveMoi</p>
            <h2>Le bon réflexe, quand un objet s’égare.</h2>
          </div>
          <Link className="button button-light" href="/boutique">
            Découvrir la boutique <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
