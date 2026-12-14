-- CreateEnum
CREATE TYPE "CatalogPlaceStatus" AS ENUM ('lead', 'contatado', 'parceiro', 'descartado');

-- AlterTable
ALTER TABLE "vendors" ADD COLUMN     "google_place_id" TEXT,
ADD COLUMN     "vendor_partner_id" TEXT;

-- CreateTable
CREATE TABLE "catalog_places" (
    "id" TEXT NOT NULL,
    "google_place_id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "status" "CatalogPlaceStatus" NOT NULL DEFAULT 'lead',
    "notes" TEXT,
    "vendor_partner_id" TEXT,
    "first_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "catalog_places_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "catalog_places_google_place_id_key" ON "catalog_places"("google_place_id");

-- CreateIndex
CREATE INDEX "catalog_places_category_city_idx" ON "catalog_places"("category", "city");

-- CreateIndex
CREATE INDEX "catalog_places_status_idx" ON "catalog_places"("status");

-- CreateIndex
CREATE UNIQUE INDEX "vendors_event_id_google_place_id_key" ON "vendors"("event_id", "google_place_id");

-- CreateIndex
CREATE UNIQUE INDEX "vendors_event_id_vendor_partner_id_key" ON "vendors"("event_id", "vendor_partner_id");

-- AddForeignKey
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_vendor_partner_id_fkey" FOREIGN KEY ("vendor_partner_id") REFERENCES "vendor_partners"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_places" ADD CONSTRAINT "catalog_places_vendor_partner_id_fkey" FOREIGN KEY ("vendor_partner_id") REFERENCES "vendor_partners"("id") ON DELETE SET NULL ON UPDATE CASCADE;

