"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";
import {
  getPublicQrCodeFromManualInput,
  getPublicQrCodeFromScan,
} from "@/lib/qr-code-format";

const RETRYABLE_SCAN_ERRORS = new Set([
  "NotFoundException",
  "ChecksumException",
  "FormatException",
]);

type QrScannerProps = {
  onCodeScanned?: (code: string) => void;
};

function getCameraErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      return "Autorisez l’accès à la caméra dans votre navigateur, ou saisissez le code manuellement.";
    }

    if (error.name === "NotFoundError") {
      return "Aucune caméra n’a été détectée. Saisissez le code manuellement.";
    }
  }

  return "La caméra n’a pas pu démarrer. Vérifiez les permissions ou saisissez le code manuellement.";
}

export default function QrScanner({ onCodeScanned }: QrScannerProps = {}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const scanRequestRef = useRef(0);
  const [manualValue, setManualValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  function stopCamera() {
    scanRequestRef.current += 1;
    controlsRef.current?.stop();
    controlsRef.current = null;
    setIsScanning(false);
  }

  function openBadge(value: string) {
    const code = getPublicQrCodeFromScan(value, window.location.origin);

    if (!code) {
      stopCamera();
      setError("Ce QR code ne correspond pas à un badge RetrouveMoi. Vérifiez le code ou le lien.");
      return;
    }

    stopCamera();
    if (onCodeScanned) {
      onCodeScanned(code);
    } else {
      router.push(`/q/${code}`);
    }
  }

  async function startCamera() {
    setError(null);

    if (!window.isSecureContext) {
      setError("La caméra nécessite une connexion sécurisée (HTTPS). Saisissez le code manuellement.");
      return;
    }

    const video = videoRef.current;
    if (!video) {
      setError("L’aperçu caméra n’est pas disponible. Saisissez le code manuellement.");
      return;
    }

    const requestId = scanRequestRef.current + 1;
    scanRequestRef.current = requestId;
    setIsScanning(true);

    let scanCompleted = false;
    try {
      const reader = new BrowserQRCodeReader();
      const controls = await reader.decodeFromVideoDevice(
        undefined,
        video,
        (result, scanError, callbackControls) => {
          if (result && !scanCompleted) {
            scanCompleted = true;
            controlsRef.current = callbackControls;
            openBadge(result.getText());
            return;
          }

          if (scanError && !RETRYABLE_SCAN_ERRORS.has(scanError.name)) {
            controlsRef.current = callbackControls;
            stopCamera();
            setError("La caméra n’a pas pu lire ce QR code. Réessayez ou saisissez le code manuellement.");
          }
        },
      );

      if (scanRequestRef.current !== requestId || scanCompleted) {
        controls.stop();
        return;
      }

      controlsRef.current = controls;
    } catch (cameraError) {
      if (scanRequestRef.current === requestId) {
        stopCamera();
        setError(getCameraErrorMessage(cameraError));
      }
    }
  }

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const code = getPublicQrCodeFromManualInput(manualValue);

    if (!code) {
      setError("Saisissez les 32 caractères imprimés sous le QR code, sans l’adresse web.");
      return;
    }

    openBadge(code);
  }

  useEffect(() => {
    return () => {
      scanRequestRef.current += 1;
      controlsRef.current?.stop();
    };
  }, []);

  return (
    <section className="scanner-panel" aria-label="Scanner ou saisir un code QR">
      <div className={`scanner-camera${isScanning ? " scanner-camera-active" : ""}`}>
        <video ref={videoRef} autoPlay muted playsInline aria-label="Aperçu de la caméra" />
        {!isScanning ? (
          <div className="scanner-camera-placeholder">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.2-2h6.6l1.2 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9Z"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12.5" r="3.2" stroke="currentColor" strokeWidth="1.7" />
            </svg>
            <span>L’aperçu s’affichera après autorisation</span>
          </div>
        ) : (
          <p>Placez le QR code dans le cadre.</p>
        )}
      </div>

      {isScanning ? (
        <button className="scanner-stop" onClick={stopCamera} type="button">
          Arrêter le scan
        </button>
      ) : (
        <button className="button button-primary scanner-start" onClick={startCamera} type="button">
          Scanner avec la caméra
        </button>
      )}

      {error && (
        <p className="scanner-error" role="alert">
          {error}
        </p>
      )}

      <div className="scanner-divider">
        <span>ou saisissez le code</span>
      </div>

      <form className="scanner-manual-form" onSubmit={handleManualSubmit}>
        <label htmlFor="qr-code-value">
          Saisissez le code imprimé sous le QR code
        </label>
        <input
          autoCapitalize="none"
          autoComplete="off"
          id="qr-code-value"
          maxLength={32}
          onChange={(event) => setManualValue(event.target.value)}
          placeholder="Code du badge (32 caractères)"
          spellCheck={false}
          value={manualValue}
        />
        <button className="button button-primary" disabled={!manualValue.trim()} type="submit">
          {onCodeScanned ? "Préparer l’activation" : "Ouvrir le badge"}{" "}
          <span aria-hidden="true">→</span>
        </button>
      </form>

      <p className="scanner-privacy">
        L’image de la caméra est lue sur votre appareil et n’est pas envoyée.
      </p>
    </section>
  );
}
