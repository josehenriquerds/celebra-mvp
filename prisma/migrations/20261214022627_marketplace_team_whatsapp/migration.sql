-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('enviado', 'respondido', 'aceito', 'recusado', 'cancelado');

-- AlterTable
ALTER TABLE "hosts" ADD COLUMN     "business_name" TEXT,
ADD COLUMN     "is_planner" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "vendor_partners" ADD COLUMN     "access_token_expires_at" TIMESTAMP(3),
ADD COLUMN     "access_token_hash" TEXT,
ADD COLUMN     "last_login_at" TIMESTAMP(3),
ADD COLUMN     "password_hash" TEXT,
ADD COLUMN     "rating_avg" DOUBLE PRECISION,
ADD COLUMN     "rating_count" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "vendor_reviews" ADD COLUMN     "author_name" TEXT,
ADD COLUMN     "hidden" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "host_id" TEXT,
ADD COLUMN     "vendor_replied_at" TIMESTAMP(3),
ADD COLUMN     "vendor_reply" TEXT;

-- CreateTable
CREATE TABLE "quote_requests" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "vendor_partner_id" TEXT NOT NULL,
    "host_id" TEXT,
    "category" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "guest_count" INTEGER,
    "budget_cents" INTEGER,
    "event_date" TIMESTAMP(3) NOT NULL,
    "event_city" TEXT,
    "status" "QuoteStatus" NOT NULL DEFAULT 'enviado',
    "reply_message" TEXT,
    "price_cents" INTEGER,
    "valid_until" TIMESTAMP(3),
    "replied_at" TIMESTAMP(3),
    "decided_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quote_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_team_invites" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "role" "HostRole" NOT NULL DEFAULT 'STAFF',
    "label" TEXT,
    "created_by_host_id" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "accepted_at" TIMESTAMP(3),
    "accepted_by_host_id" TEXT,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_team_invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbound_messages" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "guest_id" TEXT,
    "channel" "Channel" NOT NULL,
    "template" TEXT,
    "to_phone" TEXT NOT NULL,
    "provider_message_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "outbound_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quote_requests_event_id_idx" ON "quote_requests"("event_id");

-- CreateIndex
CREATE INDEX "quote_requests_vendor_partner_id_status_idx" ON "quote_requests"("vendor_partner_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "event_team_invites_token_hash_key" ON "event_team_invites"("token_hash");

-- CreateIndex
CREATE INDEX "event_team_invites_event_id_idx" ON "event_team_invites"("event_id");

-- CreateIndex
CREATE UNIQUE INDEX "outbound_messages_provider_message_id_key" ON "outbound_messages"("provider_message_id");

-- CreateIndex
CREATE INDEX "outbound_messages_event_id_idx" ON "outbound_messages"("event_id");

-- CreateIndex
CREATE INDEX "outbound_messages_guest_id_idx" ON "outbound_messages"("guest_id");

-- CreateIndex
CREATE UNIQUE INDEX "vendor_partners_access_token_hash_key" ON "vendor_partners"("access_token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "vendor_reviews_vendor_id_event_id_key" ON "vendor_reviews"("vendor_id", "event_id");

-- AddForeignKey
ALTER TABLE "vendor_reviews" ADD CONSTRAINT "vendor_reviews_host_id_fkey" FOREIGN KEY ("host_id") REFERENCES "hosts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_vendor_partner_id_fkey" FOREIGN KEY ("vendor_partner_id") REFERENCES "vendor_partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_host_id_fkey" FOREIGN KEY ("host_id") REFERENCES "hosts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_team_invites" ADD CONSTRAINT "event_team_invites_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_team_invites" ADD CONSTRAINT "event_team_invites_created_by_host_id_fkey" FOREIGN KEY ("created_by_host_id") REFERENCES "hosts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outbound_messages" ADD CONSTRAINT "outbound_messages_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outbound_messages" ADD CONSTRAINT "outbound_messages_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

