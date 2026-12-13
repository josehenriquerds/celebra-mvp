-- AlterEnum
ALTER TYPE "ConsentSource" ADD VALUE 'portal';

-- AlterTable
ALTER TABLE "guests" ADD COLUMN     "invite_sent_at" TIMESTAMP(3),
ADD COLUMN     "portal_opened_at" TIMESTAMP(3),
ADD COLUMN     "portal_token" TEXT,
ADD COLUMN     "rsvp_at" TIMESTAMP(3),
ADD COLUMN     "rsvp_message" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "guests_portal_token_key" ON "guests"("portal_token");

