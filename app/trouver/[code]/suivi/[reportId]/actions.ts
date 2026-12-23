"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getFinderChatCookieName, verifyFinderAccessToken } from "@/lib/finder-chat";
import { isValidPublicQrCode } from "@/lib/qr-code-format";
import { getPrismaClient } from "@/lib/prisma";

const MAX_FINDER_MESSAGES_PER_HOUR = 20;

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function getFormValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function sendFinderChatMessage(formData: FormData) {
  const code = getFormValue(formData, "code");
  const reportId = getFormValue(formData, "reportId");
  const message = getFormValue(formData, "message").trim();
  if (
    !isValidPublicQrCode(code) ||
    !isUuid(reportId)
  ) {
    notFound();
  }
  if (message.length < 1 || message.length > 2000) {
    redirect(`/trouver/${code}/suivi/${reportId}?status=invalid#conversation`);
  }

  const cookieStore = await cookies();
  const accessToken = cookieStore.get(getFinderChatCookieName(reportId))?.value;
  const prisma = getPrismaClient();
  const messageResult = await prisma.$transaction(async (transaction) => {
    const reportLockKey = `report:${reportId}`;
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${reportLockKey}))`;
    const report = await transaction.report.findFirst({
      where: {
        id: reportId,
        status: { not: "FALSE" },
        finderAccessExpiresAt: { gt: new Date() },
        finderAccessTokenHash: { not: null },
        qrCode: { is: { publicCode: code } },
      },
      select: { id: true, finderAccessTokenHash: true },
    });

    if (!report || !verifyFinderAccessToken(accessToken, report.finderAccessTokenHash)) {
      return "invalid";
    }

    const recentMessages = await transaction.reportMessage.count({
      where: {
        reportId,
        sender: "FINDER",
        createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
      },
    });
    if (recentMessages >= MAX_FINDER_MESSAGES_PER_HOUR) {
      return "limited";
    }

    await transaction.reportMessage.create({
      data: { reportId, sender: "FINDER", message },
    });
    return "sent";
  });

  if (messageResult === "invalid") {
    notFound();
  }

  const followupPath = `/trouver/${code}/suivi/${reportId}`;
  revalidatePath(followupPath);
  revalidatePath("/espace-proprietaire");
  redirect(
    messageResult === "limited"
      ? `${followupPath}?status=limited#conversation`
      : `${followupPath}?status=message-sent#conversation`,
  );
}
