import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteFooter, SiteHeader } from "../components/site-chrome";
import { createShopOrder } from "./actions";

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

type BoutiquePageProps = { searchParams: Promise<{ status?: string }> };

export default function BoutiquePage({ searchParams }: BoutiquePageProps) {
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
            <strong>Paiement confirmé par notre équipe.</strong>
            <span>Après votre demande, nous vous contactons pour convenir du règlement et de la livraison.</span>
          </p>
          <Link href="/">En savoir plus <span aria-hidden="true">→</span></Link>
        </aside>

        <section aria-labelledby="shop-order-title" className="shop-order-panel" id="commander">
          <div>
            <p className="section-kicker">Commande directe</p>
            <h2 id="shop-order-title">Commander un pack</h2>
            <p>Choisissez votre pack et laissez vos coordonnées. Notre équipe vous contactera pour confirmer le paiement et la livraison.</p>
          </div>
          <div>
          <Suspense fallback={null}><ShopOrderFeedback searchParams={searchParams} /></Suspense>
          <form action={createShopOrder} className="shop-order-form">
            <label>Votre nom<input autoComplete="name" maxLength={160} name="customerName" required /></label>
            <label>WhatsApp<input autoComplete="tel" maxLength={32} name="customerWhatsapp" required type="tel" /></label>
            <label>Adresse e-mail (facultatif)<input autoComplete="email" maxLength={320} name="customerEmail" type="email" /></label>
            <label>Code promo / affiliation (facultatif)<input autoCapitalize="characters" maxLength={24} name="affiliateCode" /></label>
            <label>Pack<select defaultValue="SOLO" name="packType">
              <option value="SOLO">Pack Solo — 1 000 FCFA</option>
              <option value="STUDENT">Pack Étudiant — 2 000 FCFA</option>
              <option value="MOTO_TAXI">Pack Moto / Taxi — 3 000 FCFA</option>
              <option value="FAMILY">Pack Famille — 5 000 FCFA</option>
            </select></label>
            <label>Quantité<input defaultValue="1" max="10" min="1" name="quantity" required type="number" /></label>
            <button className="button button-primary" type="submit">Envoyer ma commande <span aria-hidden="true">→</span></button>
          </form>
          </div>
        </section>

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

async function ShopOrderFeedback({ searchParams }: BoutiquePageProps) {
  const { status } = await searchParams;
  const feedback = status === "order-created"
    ? { tone: "success", text: "La commande a été reçue. Notre équipe vous contactera pour le paiement et la livraison." }
    : status === "invalid-affiliate-code"
      ? { tone: "error", text: "Ce code d’affiliation n’est pas valide." }
      : status === "invalid-order"
        ? { tone: "error", text: "Vérifie les coordonnées, le pack et la quantité demandée." }
        : null;

  return feedback
    ? <p className={`shop-order-feedback shop-order-feedback-${feedback.tone}`} role={feedback.tone === "error" ? "alert" : "status"}>{feedback.text}</p>
    : null;
}
