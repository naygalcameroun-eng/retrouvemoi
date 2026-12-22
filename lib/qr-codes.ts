import "server-only";
import { prisma } from "@/lib/prisma";
import { generatePublicQrCode } from "@/lib/qr-code";
import { isValidPublicQrCode } from "@/lib/qr-code-format";

type CreateQrCodeInput = {
  tenantId: string;
  packId: string;
};

export async function createQrCode({ tenantId, packId }: CreateQrCodeInput) {
  return prisma.qrCode.create({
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

export async function isPublicQrCodeActive(publicCode: unknown): Promise<boolean> {
  if (!isValidPublicQrCode(publicCode)) {
    return false;
  }

  const qrCode = await prisma.qrCode.findUnique({
    where: { publicCode },
    select: { status: true },
  });

  return qrCode?.status === "ACTIVE";
}
