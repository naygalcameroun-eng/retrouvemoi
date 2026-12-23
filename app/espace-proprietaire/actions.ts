"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { validateOwnerContact } from "@/lib/auth-validation";
import {
  hashFinderPhone,
  normalizeFinderPhone,
} from "@/lib/finder-abuse";
import { validateOwnerBadgeDetails } from "@/lib/owner-dashboard-validation";
import { isValidPublicQrCode } from "@/lib/qr-code-format";
import { verifyPackSecretCode } from "@/lib/pack-secret-code";
import { requireOwnerSession } from "@/lib/owner-session";
import {
  createSupabaseAdminClient,
  getSupabaseServiceRoleKey,
} from "@/lib/supabase-admin";

function getFormValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

export async function activateOwnerPack(formData: FormData) {
  const publicCode = getFormValue(formData, "publicCode");
  const secretCode = getFormValue(formData, "secretCode").trim();
  if (!isValidPublicQrCode(publicCode) || secretCode.length < 12 || secretCode.length > 72) {
    redirect("/espace-proprietaire?status=pack-activation-invalid#activation");
  }

  const { profile, prisma } = await requireOwnerSession({
    redirectTo: `/activation/${publicCode}`,
  });
  const qrCode = await prisma.qrCode.findFirst({
    where: { tenantId: profile.tenantId, publicCode },
    select: {
      status: true,
      packId: true,
      pack: {
        select: {
          ownerId: true,
          secretHash: true,
          status: true,
        },
      },
    },
  });

  if (
    !qrCode ||
    qrCode.status === "BLOCKED" ||
    qrCode.pack.status === "CANCELLED" ||
    (qrCode.pack.ownerId !== null && qrCode.pack.ownerId !== profile.id)
  ) {
    redirect("/espace-proprietaire?status=pack-activation-unavailable#activation");
  }

  if (qrCode.pack.status === "ACTIVATED") {
    redirect("/espace-proprietaire?status=pack-already-active#activation");
  }

  if (!(await verifyPackSecretCode(secretCode, qrCode.pack.secretHash))) {
    redirect("/espace-proprietaire?status=pack-secret-invalid#activation");
  }

  const activationStatus = await prisma.$transaction(async (transaction) => {
    const result = await transaction.pack.updateMany({
      where: {
        id: qrCode.packId,
        tenantId: profile.tenantId,
        status: "IN_STOCK",
        OR: [{ ownerId: null }, { ownerId: profile.id }],
      },
      data: {
        ownerId: profile.id,
        status: "ACTIVATED",
        activatedAt: new Date(),
      },
    });

    if (result.count !== 1) {
      const currentPack = await transaction.pack.findFirst({
        where: { id: qrCode.packId, tenantId: profile.tenantId },
        select: { ownerId: true, status: true },
      });

      return currentPack?.ownerId === profile.id && currentPack.status === "ACTIVATED"
        ? "already-active"
        : "unavailable";
    }

    await transaction.qrCode.updateMany({
      where: {
        tenantId: profile.tenantId,
        packId: qrCode.packId,
        status: { in: ["IN_STOCK", "LINKED"] },
      },
      data: { status: "ACTIVE" },
    });

    return "activated";
  });

  if (activationStatus === "unavailable") {
    redirect("/espace-proprietaire?status=pack-activation-unavailable#activation");
  }

  revalidatePath("/espace-proprietaire");
  redirect(
    activationStatus === "already-active"
      ? "/espace-proprietaire?status=pack-already-active#activation"
      : "/espace-proprietaire?status=pack-activated#badges",
  );
}

export async function updateOwnerProfile(formData: FormData) {
  const contact = validateOwnerContact({
    name: getFormValue(formData, "name"),
    whatsapp: getFormValue(formData, "whatsapp"),
  });

  if (!contact.ok) {
    redirect(`/espace-proprietaire?status=profile-${contact.reason}#profil`);
  }

  const { authUser, profile, prisma } = await requireOwnerSession();
  const result = await prisma.user.updateMany({
    where: {
      id: profile.id,
      tenantId: profile.tenantId,
      authUserId: authUser.id,
      role: "OWNER",
    },
    data: contact.value,
  });

  if (result.count !== 1) {
    redirect("/espace-proprietaire?status=profile-save-failed#profil");
  }

  revalidatePath("/espace-proprietaire");
  redirect("/espace-proprietaire?status=profile-saved#profil");
}

export async function updateOwnerBadge(formData: FormData) {
  const qrCodeId = getFormValue(formData, "qrCodeId");
  if (!isUuid(qrCodeId)) {
    redirect("/espace-proprietaire?status=badge-not-found#badges");
  }

  const details = validateOwnerBadgeDetails({
    objectType: getFormValue(formData, "objectType"),
    objectLabel: getFormValue(formData, "objectLabel"),
    secretDetail: getFormValue(formData, "secretDetail"),
  });
  if (!details.ok) {
    redirect(`/espace-proprietaire?status=${details.reason}#badges`);
  }

  const { profile, prisma } = await requireOwnerSession();
  const badge = await prisma.qrCode.findFirst({
    where: {
      id: qrCodeId,
      tenantId: profile.tenantId,
      pack: {
        is: {
          tenantId: profile.tenantId,
          ownerId: profile.id,
        },
      },
    },
    select: { status: true },
  });

  if (!badge) {
    redirect("/espace-proprietaire?status=badge-not-found#badges");
  }
  if (badge.status === "ACTIVE" && !details.value.objectType) {
    redirect("/espace-proprietaire?status=object-type-required#badges");
  }
  if (badge.status === "ACTIVE" && !details.value.secretDetail) {
    redirect("/espace-proprietaire?status=object-detail-required#badges");
  }

  const result = await prisma.qrCode.updateMany({
    where: {
      id: qrCodeId,
      tenantId: profile.tenantId,
      status: badge.status,
      pack: {
        is: {
          tenantId: profile.tenantId,
          ownerId: profile.id,
        },
      },
    },
    data: details.value,
  });

  if (result.count !== 1) {
    redirect("/espace-proprietaire?status=badge-not-found#badges");
  }

  revalidatePath("/espace-proprietaire");
  redirect("/espace-proprietaire?status=badge-saved#badges");
}

export async function reviewOwnerReport(formData: FormData) {
  const reportId = getFormValue(formData, "reportId");
  const statusValue = getFormValue(formData, "status");

  if (!isUuid(reportId) || (statusValue !== "CONFIRMED" && statusValue !== "FALSE")) {
    redirect("/espace-proprietaire?status=report-not-found#signalements");
  }

  const { profile, prisma } = await requireOwnerSession();
  const reportWhere = {
    where: {
      id: reportId,
      tenantId: profile.tenantId,
      status: "PENDING",
      qrCode: {
        is: {
          tenantId: profile.tenantId,
          pack: {
            is: {
              tenantId: profile.tenantId,
              ownerId: profile.id,
            },
          },
        },
      },
    },
  } as const;

  if (statusValue === "CONFIRMED") {
    const result = await prisma.report.updateMany({
      ...reportWhere,
      data: { status: "CONFIRMED", reviewedAt: new Date() },
    });

    if (result.count !== 1) {
      redirect("/espace-proprietaire?status=report-unavailable#signalements");
    }

    revalidatePath("/espace-proprietaire");
    redirect("/espace-proprietaire?status=report-updated#signalements");
  }

  const report = await prisma.report.findFirst({
    ...reportWhere,
    select: { photoObjectKey: true, contactFinder: true },
  });
  if (!report) {
    redirect("/espace-proprietaire?status=report-unavailable#signalements");
  }

  const finderPhone = normalizeFinderPhone(report.contactFinder);
  const phoneHash = finderPhone
    ? hashFinderPhone(finderPhone, getSupabaseServiceRoleKey())
    : null;
  const reviewResult = await prisma.$transaction(async (transaction) => {
    const lockKeys = [`report:${reportId}`, ...(phoneHash ? [`phone:${phoneHash}`] : [])].sort();
    for (const lockKey of lockKeys) {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
    }

    const result = await transaction.report.updateMany({
      ...reportWhere,
      data: {
        status: "FALSE",
        reviewedAt: new Date(),
        locationDescription: "",
        message: "",
        contactFinder: null,
        contactConsent: false,
        gpsConsent: false,
        latitude: null,
        longitude: null,
        finderAccessTokenHash: null,
        finderAccessExpiresAt: null,
      },
    });
    if (result.count !== 1) {
      return null;
    }

    await transaction.reportMessage.deleteMany({ where: { reportId } });

    let finderBanned = false;
    if (phoneHash) {
      const reputation = await transaction.finderReputation.upsert({
        where: { phoneHash },
        create: { phoneHash, falseReportCount: 1 },
        update: { falseReportCount: { increment: 1 } },
        select: { falseReportCount: true, bannedAt: true },
      });

      finderBanned = reputation.falseReportCount >= 3;
      if (finderBanned && !reputation.bannedAt) {
        await transaction.finderReputation.update({
          where: { phoneHash },
          data: { bannedAt: new Date() },
        });
      }
    }

    return { photoObjectKey: report.photoObjectKey, finderBanned };
  });

  if (!reviewResult) {
    redirect("/espace-proprietaire?status=report-unavailable#signalements");
  }

  const { error: photoDeleteError } = await createSupabaseAdminClient()
    .storage.from("finder-reports")
    .remove([reviewResult.photoObjectKey]);
  if (photoDeleteError) {
    revalidatePath("/espace-proprietaire");
    redirect("/espace-proprietaire?status=report-photo-delete-failed#signalements");
  }

  revalidatePath("/espace-proprietaire");
  redirect(
    reviewResult.finderBanned
      ? "/espace-proprietaire?status=report-finder-banned#signalements"
      : "/espace-proprietaire?status=report-declined#signalements",
  );
}

export async function sendOwnerReportMessage(formData: FormData) {
  const reportId = getFormValue(formData, "reportId");
  const message = getFormValue(formData, "message").trim();
  if (!isUuid(reportId) || message.length < 1 || message.length > 2000) {
    redirect("/espace-proprietaire?status=message-invalid#signalements");
  }

  const { profile, prisma } = await requireOwnerSession();
  const report = await prisma.$transaction(async (transaction) => {
    const reportLockKey = `report:${reportId}`;
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${reportLockKey}))`;
    const availableReport = await transaction.report.findFirst({
      where: {
        id: reportId,
        tenantId: profile.tenantId,
        status: { not: "FALSE" },
        finderAccessExpiresAt: { gt: new Date() },
        finderAccessTokenHash: { not: null },
        qrCode: {
          is: {
            tenantId: profile.tenantId,
            pack: {
              is: {
                tenantId: profile.tenantId,
                ownerId: profile.id,
              },
            },
          },
        },
      },
      select: { id: true, qrCode: { select: { publicCode: true } } },
    });
    if (!availableReport) {
      return null;
    }

    await transaction.reportMessage.create({
      data: { reportId, sender: "OWNER", message },
    });
    return availableReport;
  });
  if (!report) {
    redirect("/espace-proprietaire?status=chat-unavailable#signalements");
  }

  revalidatePath("/espace-proprietaire");
  revalidatePath(`/trouver/${report.qrCode.publicCode}/suivi/${report.id}`);
  redirect("/espace-proprietaire?status=message-sent#signalements");
}
