const OWNER_ORIGIN = "https://retrouvemoi.invalid";
const PUBLIC_CODE_PATTERN = /^[A-Za-z0-9_-]{32}$/;

export function getSafeOwnerReturnPath(value: unknown): string | null {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(value, OWNER_ORIGIN);
  } catch {
    return null;
  }

  if (url.origin !== OWNER_ORIGIN) {
    return null;
  }

  const activationMatch = url.pathname.match(/^\/activation\/([A-Za-z0-9_-]{32})$/);
  if (activationMatch && PUBLIC_CODE_PATTERN.test(activationMatch[1])) {
    return `/activation/${activationMatch[1]}`;
  }

  if (url.pathname === "/espace-proprietaire") {
    const activationCode = url.searchParams.get("activationCode");
    if (activationCode && PUBLIC_CODE_PATTERN.test(activationCode)) {
      return `/espace-proprietaire?activationCode=${encodeURIComponent(activationCode)}#activation`;
    }

    return "/espace-proprietaire";
  }

  return null;
}
