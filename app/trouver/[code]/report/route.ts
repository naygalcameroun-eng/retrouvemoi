import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  createSupabaseAdminClient,
  getSupabaseServiceRoleKey,
} from "@/lib/supabase-admin";
import { verifyFinderChallenge } from "@/lib/finder-captcha";
import { isValidPublicQrCode } from "@/lib/qr-code-format";
import { getPrismaClient } from "@/lib/prisma";

const PHOTO_BUCKET = "finder-reports";
const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
const REPORT_WINDOW_MS = 10 * 60 * 1000;
const MAX_REPORTS_PER_WINDOW = 3;

function getField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function redirectWithStatus(request: NextRequest, code: string, status: string) {
  const destination = new URL(`/trouver/${code}?status=${status}#finder`, request.url);
  return NextResponse.redirect(destination, 303);
}

async function removeUploadedPhoto(
  storage: ReturnType<typeof createSupabaseAdminClient>,
  objectKey: string,
) {
  const { error } = await storage.storage.from(PHOTO_BUCKET).remove([objectKey]);
  if (error) {
    throw new Error("Could not remove the unneeded finder photo.", { cause: error });
  }
}

function getImageType(bytes: Uint8Array): { mimeType: string; extension: string } | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: "image/jpeg", extension: "jpg" };
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mimeType: "image/png", extension: "png" };
  }

  if (
    bytes.length >= 12 &&
    new TextDecoder().decode(bytes.subarray(0, 4)) === "RIFF" &&
    new TextDecoder().decode(bytes.subarray(8, 12)) === "WEBP"
  ) {
    return { mimeType: "image/webp", extension: "webp" };
  }

  return null;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  if (!isValidPublicQrCode(code)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_PHOTO_BYTES + 128 * 1024) {
    return new NextResponse("Payload too large", { status: 413 });
  }

  const formData = await request.formData();
  if (getField(formData, "company")) {
    return redirectWithStatus(request, code, "invalid");
  }

  const challengeIsValid = verifyFinderChallenge(
    getField(formData, "challengeToken"),
    getField(formData, "challengeAnswer"),
    getSupabaseServiceRoleKey(),
  );
  if (!challengeIsValid) {
    return redirectWithStatus(request, code, "invalid");
  }

  const locationDescription = getField(formData, "location");
  const message = getField(formData, "message");
  const foundAtValue = getField(formData, "foundAt");
  const contactConsent = formData.get("contactConsent") === "on";
  const contactValue = getField(formData, "contact");
  const gpsConsent = formData.get("gpsConsent") === "on";
  const latitudeValue = getField(formData, "latitude");
  const longitudeValue = getField(formData, "longitude");
  const foundAt = new Date(foundAtValue);
  const now = Date.now();

  if (
    locationDescription.length < 3 ||
    locationDescription.length > 500 ||
    message.length < 10 ||
    message.length > 2000 ||
    !Number.isFinite(foundAt.getTime()) ||
    foundAt.getTime() < now - 366 * 24 * 60 * 60 * 1000 ||
    foundAt.getTime() > now + 2 * 60 * 60 * 1000 ||
    (contactConsent && !/^\+?[\d\s()-]{7,32}$/.test(contactValue)) ||
    (!contactConsent && contactValue !== "") ||
    ((latitudeValue !== "" || longitudeValue !== "") &&
      (!gpsConsent || latitudeValue === "" || longitudeValue === ""))
  ) {
    return redirectWithStatus(request, code, "invalid");
  }

  const hasCoordinates = latitudeValue !== "" && longitudeValue !== "";
  const latitude = hasCoordinates ? Number(latitudeValue) : null;
  const longitude = hasCoordinates ? Number(longitudeValue) : null;
  if (
    hasCoordinates &&
    (!Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Number(latitude) < -90 ||
      Number(latitude) > 90 ||
      Number(longitude) < -180 ||
      Number(longitude) > 180)
  ) {
    return redirectWithStatus(request, code, "invalid");
  }

  const photo = formData.get("photo");
  if (
    typeof File === "undefined" ||
    !(photo instanceof File) ||
    photo.size === 0 ||
    photo.size > MAX_PHOTO_BYTES
  ) {
    return redirectWithStatus(request, code, "invalid");
  }

  const photoBytes = new Uint8Array(await photo.arrayBuffer());
  const image = getImageType(photoBytes);
  if (!image) {
    return redirectWithStatus(request, code, "invalid");
  }

  const prisma = getPrismaClient();
  const qrCode = await prisma.qrCode.findUnique({
    where: { publicCode: code },
    select: {
      id: true,
      tenantId: true,
      status: true,
      pack: { select: { status: true } },
    },
  });
  if (
    !qrCode ||
    qrCode.status === "BLOCKED" ||
    qrCode.pack.status === "CANCELLED"
  ) {
    return new NextResponse("Not found", { status: 404 });
  }

  const recentReportCount = await prisma.report.count({
    where: {
      tenantId: qrCode.tenantId,
      qrCodeId: qrCode.id,
      createdAt: { gte: new Date(now - REPORT_WINDOW_MS) },
    },
  });
  if (recentReportCount >= MAX_REPORTS_PER_WINDOW) {
    return redirectWithStatus(request, code, "limited");
  }

  const objectKey = `${qrCode.tenantId}/${qrCode.id}/${randomUUID()}.${image.extension}`;
  const storage = createSupabaseAdminClient();
  const { error: uploadError } = await storage.storage
    .from(PHOTO_BUCKET)
    .upload(objectKey, photoBytes, {
      contentType: image.mimeType,
      upsert: false,
    });

  if (uploadError) {
    return redirectWithStatus(request, code, "unavailable");
  }

  let reportCreated: boolean;
  try {
    reportCreated = await prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${qrCode.id}))`;
      const recentCount = await transaction.report.count({
        where: {
          tenantId: qrCode.tenantId,
          qrCodeId: qrCode.id,
          createdAt: { gte: new Date(now - REPORT_WINDOW_MS) },
        },
      });
      if (recentCount >= MAX_REPORTS_PER_WINDOW) {
        return false;
      }

      await transaction.report.create({
        data: {
          tenantId: qrCode.tenantId,
          qrCodeId: qrCode.id,
          photoObjectKey: objectKey,
          locationDescription,
          foundAt,
          message,
          contactFinder: contactConsent ? contactValue : null,
          contactConsent,
          gpsConsent: hasCoordinates && gpsConsent,
          latitude,
          longitude,
        },
      });
      return true;
    });
  } catch (databaseError) {
    try {
      await removeUploadedPhoto(storage, objectKey);
    } catch (removeError) {
      throw new AggregateError([databaseError, removeError], "Could not save the report or remove its photo.");
    }
    throw databaseError;
  }

  if (!reportCreated) {
    await removeUploadedPhoto(storage, objectKey);
    return redirectWithStatus(request, code, "limited");
  }

  return redirectWithStatus(request, code, "received");
}
