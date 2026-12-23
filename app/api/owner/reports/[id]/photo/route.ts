import { NextResponse } from "next/server";
import { notFound } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { requireOwnerSession } from "@/lib/owner-session";

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }

  const { profile, prisma } = await requireOwnerSession();
  const report = await prisma.report.findFirst({
    where: {
      id,
      tenantId: profile.tenantId,
      status: { not: "FALSE" },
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
    select: { photoObjectKey: true },
  });
  if (!report) {
    notFound();
  }

  const { data, error } = await createSupabaseAdminClient()
    .storage.from("finder-reports")
    .createSignedUrl(report.photoObjectKey, 60);
  if (error || !data?.signedUrl) {
    throw new Error("Could not create a temporary private photo link.", {
      cause: error,
    });
  }

  return NextResponse.redirect(data.signedUrl, 302);
}
