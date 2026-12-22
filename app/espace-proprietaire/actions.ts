"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { validateOwnerContact } from "@/lib/auth-validation";
import { validateOwnerBadgeDetails } from "@/lib/owner-dashboard-validation";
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
