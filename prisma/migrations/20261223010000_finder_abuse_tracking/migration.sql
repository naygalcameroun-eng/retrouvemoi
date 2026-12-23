ALTER TABLE "signalements"
ADD COLUMN "finder_ip_hash" CHAR(64);

CREATE INDEX "signalements_finder_ip_hash_created_at_idx"
ON "signalements"("finder_ip_hash", "created_at");

CREATE TABLE "finder_reputation" (
    "phone_hash" CHAR(64) NOT NULL,
    "false_report_count" INTEGER NOT NULL DEFAULT 0,
    "banned_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "finder_reputation_pkey" PRIMARY KEY ("phone_hash"),
    CONSTRAINT "finder_reputation_false_report_count_check"
        CHECK ("false_report_count" >= 0)
);
