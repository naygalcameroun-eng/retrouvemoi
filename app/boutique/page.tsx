import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "../components/site-chrome";

export const metadata: Metadata = {
  title: "Boutique — RetrouveMoi",
  description:
    "Découvrez les packs de badges QR RetrouveMoi et leurs tarifs en FCFA.",
};

const packs = [
  {
    name: "Pack Solo",
    qrCodes: 1,
    price: "1 000",
    description: "Un premier badge QR pour l’objet que vous emportez partout.",
    items: ["1 QR code"],
  },
  {
    name: "Pack Étudiant",
    qrCodes: 3,
    price: "2 000",
    description: "Les essentiels pour garder vos affaires étudiantes identifiables.",
    items: ["CNI", "Téléphone", "Carte étudiant"],
  },
  {
    name: "Pack Moto / Taxi",
    qrCodes: 3,
    price: "3 000",
    description: "Les indispensables à garder avec vous sur la route.",
    items: ["Papiers moto", "Casque", "Téléphone"],
  },
  {
    name: "Pack Famille",
    qrCodes: 5,
    price: "5 000",
    description: "Cinq badges pour équiper les objets du foyer.",
    items: ["5 QR codes", "Pour vos objets du quotidien"],
  },
];

export default function BoutiquePage() {
  return (
    <main className="shop-page">
      <SiteHeader />

      <section className="shop-hero section-wrap">
        <div className="shop-eyebrow">
          <span className="eyebrow-dot" />
          La boutique RetrouveMoi
        </div>
        <h1>
          Le bon pack,
          <br />
          <span>pour vos objets importants.</span>
        </h1>
        <p>
          Des badges QR pensés pour vous aider à retrouver ce qui compte.
          Choisissez le pack adapté à votre quotidien.
        </p>
        <div className="shop-price-note">
          <span aria-hidden="true">✳</span> Prix affichés en FCFA
        </div>
      </section>

      <section className="shop-catalog section-wrap" id="packs">
        <div className="catalog-heading">
          <div>
            <p className="section-kicker">Nos packs</p>
            <h2>Choisissez votre pack</h2>
          </div>
          <span className="catalog-count">4 formules</span>
        </div>

        <div className="pack-grid">
          {packs.map((pack, index) => (
            <article className="pack-card" key={pack.name}>
              <div className="pack-card-top">
                <span className="pack-index">0{index + 1}</span>
                <span className="pack-quantity">
                  {pack.qrCodes} {pack.qrCodes === 1 ? "QR code" : "QR codes"}
                </span>
              </div>
              <h3>{pack.name}</h3>
              <p className="pack-description">{pack.description}</p>
              <ul className="pack-items">
                {pack.items.map((item) => (
                  <li key={item}>
                    <span aria-hidden="true">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
              <div className="pack-price">
                <span className="pack-price-value">{pack.price}</span>
                <span className="pack-price-currency">FCFA</span>
              </div>
            </article>
          ))}
        </div>

        <aside className="shop-status" aria-label="État de la boutique">
          <span className="shop-status-icon" aria-hidden="true">i</span>
          <p>
            <strong>Catalogue uniquement pour le moment.</strong>
            <span>La commande et le paiement en ligne ne sont pas encore disponibles.</span>
          </p>
          <Link href="/">En savoir plus <span aria-hidden="true">→</span></Link>
        </aside>

        <div className="shop-scan-cta">
          <div className="shop-scan-icon" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path
                d="M5 11V5h6M21 5h6v6M27 21v6h-6M11 27H5v-6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M11 11h10v10H11zM14 14h4v4h-4z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="shop-scan-copy">
            <p className="section-kicker">Vous avez déjà un badge ?</p>
            <h3>Scannez son QR code</h3>
            <p>Ouvrez le scanner pour vérifier un badge RetrouveMoi.</p>
          </div>
          <Link className="button button-primary shop-scan-link" href="/scanner">
            Scanner un QR <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <section className="shop-bottom">
        <div className="section-wrap shop-bottom-content">
          <p>Un badge discret. Un réflexe utile.</p>
          <Link className="button button-light" href="/#fonctionnement">
            Comment ça marche <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
