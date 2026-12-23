import "server-only";
import { getPrismaClient } from "@/lib/prisma";
import { generatePublicQrCode } from "@/lib/qr-code";
import { isValidPublicQrCode } from "@/lib/qr-code-format";

type CreateQrCodeInput = {
  tenantId: string;
  packId: string;
};

export async function createQrCode({ tenantId, packId }: CreateQrCodeInput) {
  return getPrismaClient().qrCode.create({
    data: {
      tenantId,
      packId,
      publicCode: generatePublicQrCode(),
    },
    select: {
      id: true,
      publicCode: true,
    },
  });
}

export type PublicQrCodeState = "ACTIVE" | "INACTIVE" | "UNAVAILABLE";

export async function getPublicQrCodeState(
  publicCode: unknown,
): Promise<PublicQrCodeState> {
  if (!isValidPublicQrCode(publicCode)) {
    return "UNAVAILABLE";
  }

  const qrCode = await getPrismaClient().qrCode.findUnique({
    where: { publicCode },
    select: {
      status: true,
      pack: { select: { status: true } },
    },
  });

  if (
    !qrCode ||
    qrCode.status === "BLOCKED" ||
    qrCode.pack.status === "CANCELLED"
  ) {
    return "UNAVAILABLE";
  }

  if (qrCode.pack.status !== "ACTIVATED") {
    return "INACTIVE";
  }

  return qrCode.status === "ACTIVE" ? "ACTIVE" : "UNAVAILABLE";
}
