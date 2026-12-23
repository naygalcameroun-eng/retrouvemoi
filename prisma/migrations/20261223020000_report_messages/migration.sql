CREATE TYPE "ReportMessageSender" AS ENUM ('OWNER', 'FINDER');

ALTER TABLE "signalements"
ADD COLUMN "finder_access_token_hash" CHAR(64),
ADD COLUMN "finder_access_expires_at" TIMESTAMPTZ(3);

CREATE UNIQUE INDEX "signalements_finder_access_token_hash_key"
ON "signalements"("finder_access_token_hash");

CREATE TABLE "signalement_messages" (
    "id" UUID NOT NULL,
    "report_id" UUID NOT NULL,
    "sender" "ReportMessageSender" NOT NULL,
    "message" VARCHAR(2000) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "signalement_messages_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "signalement_messages_report_id_fkey"
        FOREIGN KEY ("report_id")
        REFERENCES "signalements"("id")
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE INDEX "signalement_messages_report_id_created_at_idx"
ON "signalement_messages"("report_id", "created_at");
