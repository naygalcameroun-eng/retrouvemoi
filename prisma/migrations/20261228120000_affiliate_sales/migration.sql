ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'AFFILIATE';

CREATE TYPE "AffiliateStatus" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED');
CREATE TYPE "CommissionStatus" AS ENUM ('PENDING', 'PAID', 'VOID');

ALTER TABLE "commandes" ALTER COLUMN "tenant_id" DROP NOT NULL;
ALTER TABLE "commandes" ADD COLUMN "affiliate_id" UUID;

CREATE TABLE "affiliates" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "code" VARCHAR(24) NOT NULL,
    "status" "AffiliateStatus" NOT NULL DEFAULT 'INVITED',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "affiliates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "affiliate_commissions" (
    "id" UUID NOT NULL,
    "affiliate_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "rate_bps" INTEGER NOT NULL DEFAULT 1000,
    "amount_xaf" INTEGER NOT NULL,
    "status" "CommissionStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paid_at" TIMESTAMPTZ(3),
    CONSTRAINT "affiliate_commissions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "affiliates_user_id_key" ON "affiliates"("user_id");
CREATE UNIQUE INDEX "affiliates_code_key" ON "affiliates"("code");
CREATE INDEX "affiliates_status_created_at_idx" ON "affiliates"("status", "created_at");
CREATE UNIQUE INDEX "affiliate_commissions_order_id_key" ON "affiliate_commissions"("order_id");
CREATE INDEX "affiliate_commissions_affiliate_id_status_created_at_idx" ON "affiliate_commissions"("affiliate_id", "status", "created_at");
CREATE INDEX "commandes_affiliate_id_idx" ON "commandes"("affiliate_id");

ALTER TABLE "affiliates" ADD CONSTRAINT "affiliates_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "affiliate_commissions" ADD CONSTRAINT "affiliate_commissions_affiliate_id_fkey" FOREIGN KEY ("affiliate_id") REFERENCES "affiliates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "affiliate_commissions" ADD CONSTRAINT "affiliate_commissions_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "commandes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_affiliate_id_fkey" FOREIGN KEY ("affiliate_id") REFERENCES "affiliates"("id") ON DELETE SET NULL ON UPDATE CASCADE;
