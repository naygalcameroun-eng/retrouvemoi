-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "TenantStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('SUPER_ADMIN', 'TENANT_ADMIN', 'OWNER');

-- CreateEnum
CREATE TYPE "PackType" AS ENUM ('SOLO', 'STUDENT', 'MOTO_TAXI', 'FAMILY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "PackStatus" AS ENUM ('IN_STOCK', 'ACTIVATED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "QrCodeStatus" AS ENUM ('IN_STOCK', 'LINKED', 'ACTIVE', 'BLOCKED');

-- CreateEnum
CREATE TYPE "ObjectType" AS ENUM ('CNI', 'PASSPORT', 'STUDENT_CARD', 'VEHICLE_DOCUMENTS', 'HELMET', 'PHONE', 'SUITCASE', 'KEYS', 'COMPUTER', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('PENDING', 'CONFIRMED', 'FALSE');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('MTN_MOMO', 'ORANGE_MONEY', 'CASH', 'OTHER');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'PREPARING', 'SHIPPED', 'READY_FOR_PICKUP', 'DELIVERED', 'CANCELLED');

-- CreateTable
CREATE TABLE "tenants" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "prefix" VARCHAR(12) NOT NULL,
    "logo_key" VARCHAR(512),
    "subscription_plan" VARCHAR(64),
    "subscription_status" VARCHAR(32),
    "status" "TenantStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "whatsapp" VARCHAR(32) NOT NULL,
    "email" VARCHAR(320),
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'OWNER',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "packs" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "owner_id" UUID,
    "order_id" UUID,
    "type" "PackType" NOT NULL,
    "secret_hash" VARCHAR(255) NOT NULL,
    "status" "PackStatus" NOT NULL DEFAULT 'IN_STOCK',
    "activated_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "packs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qr_codes" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "pack_id" UUID NOT NULL,
    "public_code" VARCHAR(64) NOT NULL,
    "status" "QrCodeStatus" NOT NULL DEFAULT 'IN_STOCK',
    "object_type" "ObjectType",
    "object_label" VARCHAR(120),
    "secret_detail" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "qr_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "signalements" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "qr_code_id" UUID NOT NULL,
    "photo_object_key" VARCHAR(512) NOT NULL,
    "location_description" VARCHAR(500) NOT NULL,
    "found_at" TIMESTAMPTZ(3) NOT NULL,
    "message" TEXT NOT NULL,
    "contact_finder" VARCHAR(32),
    "contact_consent" BOOLEAN NOT NULL DEFAULT false,
    "gps_consent" BOOLEAN NOT NULL DEFAULT false,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "status" "ReportStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "signalements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commandes" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "customer_name" VARCHAR(160) NOT NULL,
    "customer_whatsapp" VARCHAR(32) NOT NULL,
    "customer_email" VARCHAR(320),
    "pack_type" "PackType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "amount_xaf" INTEGER NOT NULL,
    "payment_method" "PaymentMethod",
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "delivery_status" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "custom_logo_key" VARCHAR(512),
    "primary_color" VARCHAR(7),
    "secondary_color" VARCHAR(7),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "commandes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_prefix_key" ON "tenants"("prefix");

-- CreateIndex
CREATE INDEX "users_tenant_id_role_idx" ON "users"("tenant_id", "role");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_id_key" ON "users"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_whatsapp_key" ON "users"("tenant_id", "whatsapp");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_email_key" ON "users"("tenant_id", "email");

-- CreateIndex
CREATE INDEX "packs_tenant_id_status_idx" ON "packs"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "packs_tenant_id_id_key" ON "packs"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "qr_codes_public_code_key" ON "qr_codes"("public_code");

-- CreateIndex
CREATE INDEX "qr_codes_tenant_id_pack_id_status_idx" ON "qr_codes"("tenant_id", "pack_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "qr_codes_tenant_id_id_key" ON "qr_codes"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "signalements_tenant_id_status_created_at_idx" ON "signalements"("tenant_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "signalements_tenant_id_qr_code_id_created_at_idx" ON "signalements"("tenant_id", "qr_code_id", "created_at");

-- CreateIndex
CREATE INDEX "commandes_tenant_id_delivery_status_created_at_idx" ON "commandes"("tenant_id", "delivery_status", "created_at");

-- CreateIndex
CREATE INDEX "commandes_tenant_id_payment_status_idx" ON "commandes"("tenant_id", "payment_status");

-- CreateIndex
CREATE UNIQUE INDEX "commandes_tenant_id_id_key" ON "commandes"("tenant_id", "id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "packs" ADD CONSTRAINT "packs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "packs" ADD CONSTRAINT "packs_tenant_id_owner_id_fkey" FOREIGN KEY ("tenant_id", "owner_id") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "packs" ADD CONSTRAINT "packs_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "commandes"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_codes" ADD CONSTRAINT "qr_codes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_codes" ADD CONSTRAINT "qr_codes_tenant_id_pack_id_fkey" FOREIGN KEY ("tenant_id", "pack_id") REFERENCES "packs"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "signalements" ADD CONSTRAINT "signalements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "signalements" ADD CONSTRAINT "signalements_tenant_id_qr_code_id_fkey" FOREIGN KEY ("tenant_id", "qr_code_id") REFERENCES "qr_codes"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Keep finder contact and GPS data consistent with explicit consent.
ALTER TABLE "signalements"
ADD CONSTRAINT "signalements_contact_consent_check"
CHECK (
    ("contact_consent" AND "contact_finder" IS NOT NULL)
    OR (NOT "contact_consent" AND "contact_finder" IS NULL)
);

ALTER TABLE "signalements"
ADD CONSTRAINT "signalements_gps_consent_check"
CHECK (
    ("latitude" IS NULL AND "longitude" IS NULL)
    OR (
        "gps_consent"
        AND "latitude" IS NOT NULL
        AND "longitude" IS NOT NULL
        AND "latitude" BETWEEN -90 AND 90
        AND "longitude" BETWEEN -180 AND 180
    )
);

ALTER TABLE "qr_codes"
ADD CONSTRAINT "qr_codes_public_code_min_length_check"
CHECK (char_length("public_code") >= 12);

ALTER TABLE "commandes"
ADD CONSTRAINT "commandes_quantity_positive_check"
CHECK ("quantity" > 0);

ALTER TABLE "commandes"
ADD CONSTRAINT "commandes_amount_nonnegative_check"
CHECK ("amount_xaf" >= 0);

INSERT INTO "tenants" ("id", "name", "prefix", "status", "created_at", "updated_at")
VALUES (
    '00000000-0000-4000-8000-000000000001',
    'NAYGAL',
    'NAYGAL',
    'ACTIVE',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);
