"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { validateOwnerContact } from "@/lib/auth-validation";
import { validateOwnerBadgeDetails } from "@/lib/owner-dashboard-validation";
import { hashPackClaimCode } from "@/lib/pack-claim-code";
import { isValidPublicQrCode } from "@/lib/qr-code-format";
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

export async function claimOwnerPack(formData: FormData) {
  const secretHash = hashPackClaimCode(getFormValue(formData, "claimCode"));
  if (!secretHash) {
    redirect("/espace-proprietaire?status=pack-code-invalid#rattacher-pack");
  }

  const { profile, prisma } = await requireOwnerSession();
  const claimed = await prisma.$transaction(async (transaction) => {
    const pack = await transaction.pack.findFirst({
      where: {
        tenantId: profile.tenantId,
        secretHash,
        ownerId: null,
        status: "IN_STOCK",
      },
      select: { id: true },
    });

    if (!pack) {
      return false;
    }

    const availableBadgeCount = await transaction.qrCode.count({
      where: {
        tenantId: profile.tenantId,
        packId: pack.id,
        status: { in: ["IN_STOCK", "LINKED"] },
      },
    });
    if (availableBadgeCount === 0) {
      return false;
    }

    const result = await transaction.pack.updateMany({
      where: {
        id: pack.id,
        tenantId: profile.tenantId,
        secretHash,
        ownerId: null,
        status: "IN_STOCK",
      },
      data: { ownerId: profile.id },
    });

    if (result.count !== 1) {
      return false;
    }

    await transaction.qrCode.updateMany({
      where: {
        tenantId: profile.tenantId,
        packId: pack.id,
        status: "IN_STOCK",
      },
      data: { status: "LINKED" },
    });

    return true;
  });

  if (!claimed) {
    redirect("/espace-proprietaire?status=pack-claim-unavailable#rattacher-pack");
  }

  revalidatePath("/espace-proprietaire");
  redirect("/espace-proprietaire?status=pack-claimed#rattacher-pack");
}

export async function activateOwnerBadge(formData: FormData) {
  const publicCode = getFormValue(formData, "publicCode");
  if (!isValidPublicQrCode(publicCode)) {
    redirect("/espace-proprietaire?status=activation-invalid#activation");
  }

  const { profile, prisma } = await requireOwnerSession();
  const activationStatus = await prisma.$transaction(async (transaction) => {
    const qrCode = await transaction.qrCode.findFirst({
      where: {
        tenantId: profile.tenantId,
        publicCode,
        status: { in: ["IN_STOCK", "LINKED"] },
        pack: {
          is: {
            tenantId: profile.tenantId,
            ownerId: profile.id,
            status: { in: ["IN_STOCK", "ACTIVATED"] },
          },
        },
      },
      select: { id: true, packId: true },
    });

    if (!qrCode) {
      const activeBadge = await transaction.qrCode.findFirst({
        where: {
          tenantId: profile.tenantId,
          publicCode,
          status: "ACTIVE",
          pack: {
            is: {
              tenantId: profile.tenantId,
              ownerId: profile.id,
            },
          },
        },
        select: { id: true },
      });

      return activeBadge ? "already-active" : "unavailable";
    }

    const result = await transaction.qrCode.updateMany({
      where: {
        id: qrCode.id,
        tenantId: profile.tenantId,
        status: { in: ["IN_STOCK", "LINKED"] },
        pack: {
          is: {
            tenantId: profile.tenantId,
            ownerId: profile.id,
            status: { in: ["IN_STOCK", "ACTIVATED"] },
          },
        },
      },
      data: { status: "ACTIVE" },
    });

    if (result.count !== 1) {
      return "unavailable";
    }

    await transaction.pack.updateMany({
      where: {
        id: qrCode.packId,
        tenantId: profile.tenantId,
        ownerId: profile.id,
        status: "IN_STOCK",
      },
      data: {
        status: "ACTIVATED",
        activatedAt: new Date(),
      },
    });

    return "activated";
  });

  if (activationStatus === "unavailable") {
    redirect("/espace-proprietaire?status=activation-unavailable#activation");
  }

  revalidatePath("/espace-proprietaire");
  redirect(
    activationStatus === "already-active"
      ? "/espace-proprietaire?status=activation-already-active#activation"
      : "/espace-proprietaire?status=badge-activated#activation",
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
