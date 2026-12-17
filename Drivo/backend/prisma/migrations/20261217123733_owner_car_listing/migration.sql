-- CreateEnum
CREATE TYPE "VehicleBodyCategory" AS ENUM ('HATCHBACK', 'SEDAN', 'SUV', 'MUV', 'LUXURY', 'OTHER');

-- CreateEnum
CREATE TYPE "EfficiencyUnit" AS ENUM ('KMPL', 'KM_PER_KG', 'RANGE_KM');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'LIVE', 'PAUSED', 'REJECTED', 'SUSPENDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "VehiclePhotoSlot" AS ENUM ('FRONT', 'REAR', 'SIDE', 'INTERIOR');

-- CreateEnum
CREATE TYPE "VehicleDiscountType" AS ENUM ('PERCENT', 'FLAT');

-- AlterEnum
ALTER TYPE "FuelType" ADD VALUE 'CNG';

-- AlterEnum
ALTER TYPE "OwnerApprovalStatus" ADD VALUE 'SUSPENDED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SecurityEventType" ADD VALUE 'VEHICLE_APPROVED';
ALTER TYPE "SecurityEventType" ADD VALUE 'VEHICLE_REJECTED';
ALTER TYPE "SecurityEventType" ADD VALUE 'VEHICLE_TAKEDOWN';
ALTER TYPE "SecurityEventType" ADD VALUE 'VEHICLE_REINSTATED';

-- AlterTable
ALTER TABLE "branches" ADD COLUMN     "area" TEXT,
ADD COLUMN     "business_id" UUID,
ALTER COLUMN "state" SET DEFAULT '',
ALTER COLUMN "phone" SET DEFAULT '',
ALTER COLUMN "email" SET DEFAULT '',
ALTER COLUMN "opening_time" SET DEFAULT '08:00',
ALTER COLUMN "closing_time" SET DEFAULT '20:00';

-- AlterTable
ALTER TABLE "vehicles" ADD COLUMN     "battery_kwh" DECIMAL(6,2),
ADD COLUMN     "body_category" "VehicleBodyCategory",
ADD COLUMN     "business_id" UUID,
ADD COLUMN     "color" TEXT,
ADD COLUMN     "daily_rate_paise" INTEGER,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "efficiency_unit" "EfficiencyUnit",
ADD COLUMN     "efficiency_value" DECIMAL(6,2),
ADD COLUMN     "extra_km_rate_paise" INTEGER,
ADD COLUMN     "insurance_valid_until" TIMESTAMP(3),
ADD COLUMN     "km_limit_per_day" INTEGER,
ADD COLUMN     "listing_status" "ListingStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "luggage_bags" INTEGER,
ADD COLUMN     "max_rental_days" INTEGER,
ADD COLUMN     "min_rental_days" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "odometer_km" INTEGER,
ADD COLUMN     "published_at" TIMESTAMP(3),
ADD COLUMN     "puc_valid_until" TIMESTAMP(3),
ADD COLUMN     "registration_number" TEXT,
ADD COLUMN     "rejection_reason" TEXT,
ADD COLUMN     "security_deposit_paise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "variant" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1,
ALTER COLUMN "branch_id" DROP NOT NULL,
ALTER COLUMN "category_id" DROP NOT NULL,
ALTER COLUMN "make" DROP NOT NULL,
ALTER COLUMN "model" DROP NOT NULL,
ALTER COLUMN "year" DROP NOT NULL,
ALTER COLUMN "license_plate" DROP NOT NULL,
ALTER COLUMN "vin" DROP NOT NULL,
ALTER COLUMN "transmission" DROP NOT NULL,
ALTER COLUMN "fuel_type" DROP NOT NULL,
ALTER COLUMN "seats" DROP NOT NULL;

-- CreateTable
CREATE TABLE "vehicle_photos" (
    "id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "slot" "VehiclePhotoSlot" NOT NULL,
    "storage_key" TEXT NOT NULL,
    "variants" JSONB NOT NULL,
    "blur_data_url" TEXT NOT NULL,
    "original_bytes" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_discounts" (
    "id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "type" "VehicleDiscountType" NOT NULL,
    "value" INTEGER NOT NULL,
    "min_rental_days" INTEGER NOT NULL DEFAULT 1,
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_discounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_status_events" (
    "id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "from_status" "ListingStatus",
    "to_status" "ListingStatus" NOT NULL,
    "actor_id" UUID NOT NULL,
    "actor_role" "UserRole" NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_status_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_photos_vehicle_id_slot_key" ON "vehicle_photos"("vehicle_id", "slot");

-- CreateIndex
CREATE INDEX "vehicle_discounts_vehicle_id_is_active_idx" ON "vehicle_discounts"("vehicle_id", "is_active");

-- CreateIndex
CREATE INDEX "vehicle_status_events_vehicle_id_created_at_idx" ON "vehicle_status_events"("vehicle_id", "created_at");

-- CreateIndex
CREATE INDEX "branches_business_id_idx" ON "branches"("business_id");

-- CreateIndex
CREATE INDEX "vehicles_listing_status_fuel_type_idx" ON "vehicles"("listing_status", "fuel_type");

-- CreateIndex
CREATE INDEX "vehicles_listing_status_daily_rate_paise_idx" ON "vehicles"("listing_status", "daily_rate_paise");

-- CreateIndex
CREATE INDEX "vehicles_business_id_listing_status_idx" ON "vehicles"("business_id", "listing_status");

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "owner_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "owner_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_photos" ADD CONSTRAINT "vehicle_photos_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_discounts" ADD CONSTRAINT "vehicle_discounts_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_status_events" ADD CONSTRAINT "vehicle_status_events_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_status_events" ADD CONSTRAINT "vehicle_status_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Partial unique index: one non-archived vehicle per normalized registration number
CREATE UNIQUE INDEX "vehicles_active_registration_unique"
  ON "vehicles" ("registration_number")
  WHERE "listing_status" <> 'ARCHIVED' AND "registration_number" IS NOT NULL;

-- Domain check constraints
ALTER TABLE "vehicles"
  ADD CONSTRAINT "vehicles_daily_rate_paise_check" CHECK ("daily_rate_paise" IS NULL OR "daily_rate_paise" > 0),
  ADD CONSTRAINT "vehicles_security_deposit_paise_check" CHECK ("security_deposit_paise" >= 0),
  ADD CONSTRAINT "vehicles_seats_check" CHECK ("seats" IS NULL OR ("seats" BETWEEN 2 AND 12)),
  ADD CONSTRAINT "vehicles_year_check" CHECK ("year" IS NULL OR ("year" BETWEEN 1990 AND 2027));
