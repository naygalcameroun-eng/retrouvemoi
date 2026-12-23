"use client";

import { useState } from "react";
import QrScanner from "../scanner/qr-scanner";
import { activateOwnerBadge } from "./actions";

export default function OwnerBadgeActivation() {
  const [scannedCode, setScannedCode] = useState<string | null>(null);

  return (
    <div className="owner-activation-layout">
      <div className="owner-activation-copy">
        <p className="section-kicker">Activation sécurisée</p>
        <h3>Préparez votre badge</h3>
        <ol>
          <li>Scannez le QR code imprimé sur le badge.</li>
          <li>Vérifiez que vous avez le bon badge, puis confirmez son activation.</li>
          <li>Ajoutez ensuite le type et le nom de l’objet dans « Mes badges ».</li>
        </ol>
        <p>
          Vous pouvez aussi saisir les 32 caractères imprimés sous le QR code.
          Seuls les badges d’un pack attribué à votre compte peuvent être activés.
        </p>
      </div>

      <div className="owner-activation-tool">
        <QrScanner onCodeScanned={setScannedCode} />
        {scannedCode && (
          <form action={activateOwnerBadge} className="owner-activation-confirmation">
            <input name="publicCode" type="hidden" value={scannedCode} />
            <p role="status">QR code reconnu. Confirmez pour activer ce badge.</p>
            <div>
              <button className="owner-button owner-button-primary" type="submit">
                Activer ce badge
              </button>
              <button
                className="owner-button owner-button-quiet"
                onClick={() => setScannedCode(null)}
                type="button"
              >
                Scanner un autre
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
