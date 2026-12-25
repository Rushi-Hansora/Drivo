-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'KYC_PENDING_APPROVAL';
ALTER TYPE "NotificationType" ADD VALUE 'KYC_RESUBMITTED';
ALTER TYPE "NotificationType" ADD VALUE 'BOOKING_KYC_FLAGGED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SecurityEventType" ADD VALUE 'KYC_SUBMITTED';
ALTER TYPE "SecurityEventType" ADD VALUE 'KYC_RESUBMITTED';
ALTER TYPE "SecurityEventType" ADD VALUE 'KYC_APPROVED';
ALTER TYPE "SecurityEventType" ADD VALUE 'KYC_CHANGES_REQUESTED';
ALTER TYPE "SecurityEventType" ADD VALUE 'KYC_REJECTED';
ALTER TYPE "SecurityEventType" ADD VALUE 'KYC_DOC_VIEWED';
ALTER TYPE "SecurityEventType" ADD VALUE 'BOOKING_KYC_VERIFIED';
ALTER TYPE "SecurityEventType" ADD VALUE 'BOOKING_KYC_FLAGGED';
