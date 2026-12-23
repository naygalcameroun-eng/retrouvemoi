"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { validateOwnerContact } from "@/lib/auth-validation";
import { validateOwnerBadgeDetails } from "@/lib/owner-dashboard-validation";
import { isValidPublicQrCode } from "@/lib/qr-code-format";
import { verifyPackSecretCode } from "@/lib/pack-secret-code";
import { requireOwnerSession } from "@/lib/owner-session";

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
  const result = await prisma.qrCode.updateMany({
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
  const result = await prisma.report.updateMany({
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
    data: {
      status: statusValue,
      reviewedAt: new Date(),
    },
  });

  if (result.count !== 1) {
    redirect("/espace-proprietaire?status=report-unavailable#signalements");
  }

  revalidatePath("/espace-proprietaire");
  redirect("/espace-proprietaire?status=report-updated#signalements");
}
