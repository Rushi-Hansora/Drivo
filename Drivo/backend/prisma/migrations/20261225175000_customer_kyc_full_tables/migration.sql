-- CreateEnum
CREATE TYPE "LicenseVehicleClass" AS ENUM ('LMV', 'LMV_NT', 'MCWG_LMV', 'HMV_LMV');

-- CreateEnum
CREATE TYPE "SecondaryIdType" AS ENUM ('AADHAAR_MASKED', 'PAN', 'PASSPORT', 'VOTER_ID');

-- CreateEnum
CREATE TYPE "KycDocumentSlot" AS ENUM ('LICENSE_FRONT', 'LICENSE_BACK', 'SECONDARY_ID', 'SELFIE');

-- CreateEnum
CREATE TYPE "KycReviewAction" AS ENUM ('SUBMITTED', 'RESUBMITTED', 'APPROVED', 'CHANGES_REQUESTED', 'REJECTED', 'OWNER_VERIFIED', 'OWNER_FLAGGED');

-- CreateEnum
CREATE TYPE "OwnerKycCheckStatus" AS ENUM ('NOT_REQUIRED', 'PENDING_CHECK', 'VERIFIED', 'FLAGGED');

-- Recreate KycStatus safely in a single ACID transaction before setting DEFAULT 'NOT_SUBMITTED'
CREATE TYPE "KycStatus_new" AS ENUM ('NOT_SUBMITTED', 'PENDING', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED');
ALTER TABLE "customer_profiles" ALTER COLUMN "kyc_status" DROP DEFAULT;
ALTER TABLE "customer_profiles" ALTER COLUMN "kyc_status" TYPE "KycStatus_new" USING ("kyc_status"::text::"KycStatus_new");
ALTER TYPE "KycStatus" RENAME TO "KycStatus_old";
ALTER TYPE "KycStatus_new" RENAME TO "KycStatus";
DROP TYPE "KycStatus_old";

-- DropIndex
DROP INDEX "customer_profiles_kyc_status_idx";

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "owner_kyc_notes" TEXT,
ADD COLUMN     "owner_kyc_status" "OwnerKycCheckStatus" NOT NULL DEFAULT 'PENDING_CHECK',
ADD COLUMN     "owner_kyc_verified_at" TIMESTAMP(3),
ADD COLUMN     "owner_kyc_verified_by_id" UUID;

-- AlterTable
ALTER TABLE "customer_profiles" ADD COLUMN     "address_line" TEXT,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "consent_accepted_at" TIMESTAMP(3),
ADD COLUMN     "date_of_birth" TIMESTAMP(3),
ADD COLUMN     "emergency_contact_name" TEXT,
ADD COLUMN     "emergency_contact_phone" TEXT,
ADD COLUMN     "emergency_contact_rel" TEXT,
ADD COLUMN     "flagged_fields" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "full_name_on_license" TEXT,
ADD COLUMN     "license_hash" TEXT,
ADD COLUMN     "license_issue_date" TIMESTAMP(3),
ADD COLUMN     "license_issuing_state" TEXT,
ADD COLUMN     "license_number_enc" TEXT,
ADD COLUMN     "license_number_masked" TEXT,
ADD COLUMN     "license_vehicle_class" "LicenseVehicleClass",
ADD COLUMN     "postal_code" TEXT,
ADD COLUMN     "prahari_report" JSONB,
ADD COLUMN     "review_message" TEXT,
ADD COLUMN     "secondary_id_last4" VARCHAR(4),
ADD COLUMN     "secondary_id_type" "SecondaryIdType",
ADD COLUMN     "state" TEXT,
ADD COLUMN     "submitted_at" TIMESTAMP(3),
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1,
ALTER COLUMN "kyc_status" SET DEFAULT 'NOT_SUBMITTED';

-- CreateTable
CREATE TABLE "kyc_documents" (
    "id" UUID NOT NULL,
    "profile_id" UUID NOT NULL,
    "slot" "KycDocumentSlot" NOT NULL,
    "storage_key" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "d_hash" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "blur_variance" DOUBLE PRECISION NOT NULL,
    "glare_ratio" DOUBLE PRECISION NOT NULL,
    "blur_data_url" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kyc_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kyc_review_events" (
    "id" UUID NOT NULL,
    "profile_id" UUID NOT NULL,
    "booking_id" UUID,
    "actor_id" UUID,
    "action" "KycReviewAction" NOT NULL,
    "message" TEXT,
    "fields" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kyc_review_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "kyc_documents_sha256_idx" ON "kyc_documents"("sha256");

-- CreateIndex
CREATE UNIQUE INDEX "kyc_documents_profile_id_slot_key" ON "kyc_documents"("profile_id", "slot");

-- CreateIndex
CREATE INDEX "kyc_review_events_profile_id_created_at_idx" ON "kyc_review_events"("profile_id", "created_at");

-- CreateIndex
CREATE INDEX "kyc_review_events_booking_id_created_at_idx" ON "kyc_review_events"("booking_id", "created_at");

-- CreateIndex
CREATE INDEX "bookings_owner_kyc_status_idx" ON "bookings"("owner_kyc_status");

-- CreateIndex
CREATE UNIQUE INDEX "customer_profiles_license_hash_key" ON "customer_profiles"("license_hash");

-- CreateIndex
CREATE INDEX "customer_profiles_kyc_status_submitted_at_idx" ON "customer_profiles"("kyc_status", "submitted_at");

-- AddForeignKey
ALTER TABLE "kyc_documents" ADD CONSTRAINT "kyc_documents_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "customer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kyc_review_events" ADD CONSTRAINT "kyc_review_events_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "customer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kyc_review_events" ADD CONSTRAINT "kyc_review_events_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kyc_review_events" ADD CONSTRAINT "kyc_review_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_owner_kyc_verified_by_id_fkey" FOREIGN KEY ("owner_kyc_verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
