"use client";

import { useState } from "react";
import QrScanner from "../scanner/qr-scanner";
import { activateOwnerPack } from "./actions";

type OwnerPackActivationProps = {
  initialPublicCode?: string;
};

export default function OwnerPackActivation({
  initialPublicCode,
}: OwnerPackActivationProps) {
  const [isOpen, setIsOpen] = useState(Boolean(initialPublicCode));
  const [publicCode, setPublicCode] = useState<string | null>(
    initialPublicCode ?? null,
  );

  function closeActivation() {
    setPublicCode(null);
    setIsOpen(false);
  }

  return (
    <div className="owner-pack-activation">
      {!isOpen ? (
        <button
          className="owner-button owner-button-primary owner-activate-pack-button"
          onClick={() => setIsOpen(true)}
          type="button"
        >
          Activer un pack
        </button>
      ) : (
        <div className="owner-pack-activation-panel">
          <p>
            Scannez le QR d’un badge du pack, puis saisissez le code secret fourni
            avec le pack. L’activation rendra tous ses badges utilisables.
          </p>
          {publicCode ? (
            <form action={activateOwnerPack} className="owner-form owner-pack-secret-form">
              <input name="publicCode" type="hidden" value={publicCode} />
              <label>
                Code secret du pack
                <input
                  autoComplete="off"
                  maxLength={72}
                  minLength={12}
                  name="secretCode"
                  required
                  type="password"
                />
              </label>
              <button className="owner-button owner-button-primary" type="submit">
                Activer tout le pack
              </button>
              <button
                className="owner-button owner-button-quiet"
                onClick={() => setPublicCode(null)}
                type="button"
              >
                Scanner un autre QR
              </button>
            </form>
          ) : (
            <QrScanner onCodeScanned={setPublicCode} />
          )}
          <button
            className="owner-button owner-button-quiet owner-activation-cancel"
            onClick={closeActivation}
            type="button"
          >
            Fermer
          </button>
        </div>
      )}
    </div>
  );
}
