const PUBLIC_CODE_PATTERN = /^[A-Za-z0-9_-]{32}$/;

export function isValidPublicQrCode(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length === 32 &&
    PUBLIC_CODE_PATTERN.test(value)
  );
}

export function getPublicQrCodeFromManualInput(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const code = value.trim();
  return isValidPublicQrCode(code) ? code : null;
}

export function getPublicQrCodeFromScan(
  value: unknown,
  appOrigin: string,
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmedValue = value.trim();
  if (isValidPublicQrCode(trimmedValue)) {
    return trimmedValue;
  }

  try {
    const origin = new URL(appOrigin).origin;
    const scannedUrl = new URL(trimmedValue, origin);

    if (scannedUrl.origin !== origin) {
      return null;
    }

    const match = scannedUrl.pathname.match(/^\/q\/([A-Za-z0-9_-]{32})\/?$/);
    return match && isValidPublicQrCode(match[1]) ? match[1] : null;
  } catch {
    return null;
  }
}
