import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

type FinderChallengePayload = {
  answer: number;
  expiresAt: number;
  nonce: string;
};

const TOKEN_TTL_MS = 20 * 60 * 1000;

function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
}

export function createFinderChallenge(secret: string): { question: string; token: string } {
  const left = randomInt(2, 10);
  const right = randomInt(2, 10);
  const payload: FinderChallengePayload = {
    answer: left + right,
    expiresAt: Date.now() + TOKEN_TTL_MS,
    nonce: randomInt(0, 0x7fffffff).toString(36),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");

  return {
    question: `Combien font ${left} + ${right} ?`,
    token: `${encodedPayload}.${signPayload(encodedPayload, secret)}`,
  };
}

export function verifyFinderChallenge(
  token: unknown,
  answer: unknown,
  secret: string,
): boolean {
  if (
    typeof token !== "string" ||
    token.length > 512 ||
    typeof answer !== "string" ||
    !/^\d{1,2}$/.test(answer)
  ) {
    return false;
  }

  const [encodedPayload, signature, extra] = token.split(".");
  if (!encodedPayload || !signature || extra !== undefined) {
    return false;
  }

  const expectedSignature = Buffer.from(signPayload(encodedPayload, secret));
  const suppliedSignature = Buffer.from(signature);
  if (
    expectedSignature.length !== suppliedSignature.length ||
    !timingSafeEqual(expectedSignature, suppliedSignature)
  ) {
    return false;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as FinderChallengePayload;
    return (
      Number.isInteger(payload.answer) &&
      Number.isInteger(payload.expiresAt) &&
      payload.expiresAt > Date.now() &&
      typeof payload.nonce === "string" &&
      payload.nonce.length > 0 &&
      Number(answer) === payload.answer
    );
  } catch {
    return false;
  }
}
