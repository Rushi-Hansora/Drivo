// Added 2026-12-29 (Ticket KYC-04)
import type { BookingStatus, KycDocumentSlot, KycStatus, Prisma } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/appError';
import { type RequestMeta, truncateUserAgent } from '../auth/session.service';
import {
  sendAdminBookingKycFlaggedEmail,
  sendAdminKycSubmittedEmail,
  sendCustomerKycApprovedEmail,
  sendCustomerKycChangesRequestedEmail,
  sendCustomerKycRejectedEmail,
} from '../mail/mail.service';
import { decryptPii, encryptPii, hashLicenseForLookup, maskLicenseNumber } from './kyc.crypto';
import { buildKycStorageKey, sanitizeKycDocumentBuffer } from './kyc-media.service';
import {
  KYC_DOCUMENT_SLOTS,
  type AdminApproveKycInput,
  type AdminListKycQuery,
  type AdminRejectKycInput,
  type AdminRequestKycChangesInput,
  type OwnerVerifyBookingKycInput,
  type SubmitKycInput,
} from './kyc.schemas';
import {
  analyzeImageForensics,
  assertDistinctSlotImage,
  assertDocumentQualityPassed,
} from './prahari-forensics';
import {
  defaultKycOcrProvider,
  runPrahariKycOcrCheck,
  type KycOcrProvider,
  type PrahariKycReport,
} from './prahari-ocr.service';
import { resolveDefaultPrivateKycStorage, type PrivateMediaStorage } from './private-media-storage';

const OPEN_HANDOVER_STATUSES = new Set<BookingStatus>(['PENDING_PAYMENT', 'CONFIRMED', 'ACTIVE']);

function getStorage(override?: PrivateMediaStorage): PrivateMediaStorage {
  return override ?? resolveDefaultPrivateKycStorage();
}

function getEffectiveLicenseNumber(
  licenseNumberEnc: string | null,
  licenseNumberMasked: string | null,
): string | null {
  if (!licenseNumberEnc) {
    return null;
  }
  try {
    return decryptPii(licenseNumberEnc);
  } catch {
    return licenseNumberMasked;
  }
}

function serializeDocumentMeta(doc: {
  slot: KycDocumentSlot;
  width: number;
  height: number;
  blurVariance: number;
  glareRatio: number;
  blurDataUrl: string;
  updatedAt: Date;
}) {
  return {
    slot: doc.slot,
    width: doc.width,
    height: doc.height,
    blurVariance: doc.blurVariance,
    glareRatio: doc.glareRatio,
    blurDataUrl: doc.blurDataUrl,
    updatedAt: doc.updatedAt,
  };
}

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 'P2002'
  );
}

async function readPrivateBytesForOcr(
  storage: PrivateMediaStorage,
  storageKey: string,
): Promise<Buffer | null> {
  if (storage.readLocalBytes) {
    return storage.readLocalBytes(storageKey).catch(() => null);
  }
  try {
    const signedUrl = storage.getSignedReadUrl(storageKey, 60);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(signedUrl, { signal: controller.signal });
      if (!res.ok) {
        return null;
      }
      return Buffer.from(await res.arrayBuffer());
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

async function getActiveAdminRecipients(
  tx: Prisma.TransactionClient,
): Promise<Array<{ id: string; email: string }>> {
  return tx.user.findMany({
    where: { role: 'ADMIN', status: 'ACTIVE', isActive: true },
    select: { id: true, email: true },
  });
}

function buildFallbackOcrReport(reason: string): PrahariKycReport {
  return {
    generatedAt: new Date().toISOString(),
    verdict: 'unverified',
    ocrAvailable: false,
    ocrConfidence: 0,
    durationMs: 0,
    claims: [
      {
        id: 'kyc-claim-dl',
        field: 'licenseNumber',
        label: 'Driving License Number',
        status: 'unverifiable',
        expectedMasked: '—',
      },
      {
        id: 'kyc-claim-expiry',
        field: 'licenseExpiry',
        label: 'License Validity / Expiry',
        status: 'unverifiable',
        expectedMasked: '—',
      },
      {
        id: 'kyc-claim-dob',
        field: 'dateOfBirth',
        label: 'Date of Birth',
        status: 'unverifiable',
        expectedMasked: '—',
      },
      {
        id: 'kyc-claim-name',
        field: 'fullNameOnLicense',
        label: 'Legal Name Match',
        status: 'unverifiable',
        expectedMasked: '—',
      },
    ],
    notes: reason,
  };
}

/** Ensures a customer profile row exists and returns the safe customer-facing KYC view. */
export async function getCustomerKyc(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      customerProfile: {
        include: {
          documents: { orderBy: { slot: 'asc' } },
        },
      },
    },
  });

  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  const profile = user.customerProfile;
  if (!profile) {
    return {
      profile: null,
      phone: user.phone,
      fullName: user.fullName,
      email: user.email,
      kycStatus: 'NOT_SUBMITTED' as KycStatus,
      isExpired: false,
      documents: [],
      missingSlots: [...KYC_DOCUMENT_SLOTS],
    };
  }

  const uploadedSlots = new Set(profile.documents.map((d) => d.slot));
  const missingSlots = KYC_DOCUMENT_SLOTS.filter((slot) => !uploadedSlots.has(slot));
  const isExpired = profile.licenseExpiry !== null && profile.licenseExpiry <= new Date();

  return {
    profile: {
      id: profile.id,
      fullNameOnLicense: profile.fullNameOnLicense,
      dateOfBirth: profile.dateOfBirth,
      phone: user.phone,
      addressLine: profile.addressLine,
      city: profile.city,
      state: profile.state,
      postalCode: profile.postalCode,
      licenseNumber: getEffectiveLicenseNumber(
        profile.licenseNumberEnc,
        profile.licenseNumberMasked,
      ),
      licenseNumberMasked: profile.licenseNumberMasked,
      licenseIssuingState: profile.licenseIssuingState,
      licenseVehicleClass: profile.licenseVehicleClass,
      licenseIssueDate: profile.licenseIssueDate,
      licenseExpiry: profile.licenseExpiry,
      secondaryIdType: profile.secondaryIdType,
      secondaryIdLast4: profile.secondaryIdLast4,
      emergencyContactName: profile.emergencyContactName,
      emergencyContactPhone: profile.emergencyContactPhone,
      emergencyContactRel: profile.emergencyContactRel,
      consentAcceptedAt: profile.consentAcceptedAt,
      kycStatus: profile.kycStatus,
      reviewMessage: profile.reviewMessage,
      rejectionReason: profile.rejectionReason,
      flaggedFields: profile.flaggedFields,
      submittedAt: profile.submittedAt,
      verifiedAt: profile.verifiedAt,
      version: profile.version,
      updatedAt: profile.updatedAt,
    },
    phone: user.phone,
    fullName: user.fullName,
    email: user.email,
    kycStatus: profile.kycStatus,
    isExpired,
    documents: profile.documents.map(serializeDocumentMeta),
    missingSlots,
  };
}

/** Validates, EXIF-strips, quality-checks, deduplicates, and stores one private KYC document slot. */
export async function uploadCustomerKycDocument(
  userId: string,
  slot: KycDocumentSlot,
  rawBuffer: Buffer,
  meta: RequestMeta,
  storageOverride?: PrivateMediaStorage,
) {
  const storage = getStorage(storageOverride);
  const sanitized = await sanitizeKycDocumentBuffer(slot, rawBuffer);
  const forensics = await analyzeImageForensics(sanitized.buffer);
  assertDocumentQualityPassed(slot, forensics);

  const existingProfile = await prisma.customerProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      kycStatus: true,
      documents: {
        select: { id: true, slot: true, storageKey: true, sha256: true, dHash: true },
      },
    },
  });

  if (existingProfile) {
    if (existingProfile.kycStatus === 'PENDING') {
      throw new AppError(
        'Documents cannot be replaced while KYC review is pending.',
        409,
        'INVALID_STATUS_TRANSITION',
      );
    }
    assertDistinctSlotImage({
      targetSlot: slot,
      newSha256: sanitized.sha256,
      newDHash: forensics.dHash,
      existingDocs: existingProfile.documents,
    });
  }

  const storageKey = buildKycStorageKey(userId, slot);
  await storage.putPrivate(storageKey, sanitized.buffer);

  let oldStorageKey: string | null = null;
  let demotedFromApproved = false;
  let savedDoc;

  try {
    const txResult = await prisma.$transaction(async (tx) => {
      const profile = await tx.customerProfile.upsert({
        where: { userId },
        create: {
          userId,
          kycStatus: 'NOT_SUBMITTED',
          version: 1,
        },
        update: {},
        select: { id: true, kycStatus: true },
      });

      const previousDoc = await tx.kycDocument.findUnique({
        where: { profileId_slot: { profileId: profile.id, slot } },
        select: { storageKey: true },
      });

      const doc = await tx.kycDocument.upsert({
        where: { profileId_slot: { profileId: profile.id, slot } },
        create: {
          profileId: profile.id,
          slot,
          storageKey,
          sha256: sanitized.sha256,
          dHash: forensics.dHash,
          width: sanitized.width,
          height: sanitized.height,
          blurVariance: forensics.blurVariance,
          glareRatio: forensics.glareRatio,
          blurDataUrl: sanitized.blurDataUrl,
        },
        update: {
          storageKey,
          sha256: sanitized.sha256,
          dHash: forensics.dHash,
          width: sanitized.width,
          height: sanitized.height,
          blurVariance: forensics.blurVariance,
          glareRatio: forensics.glareRatio,
          blurDataUrl: sanitized.blurDataUrl,
        },
      });

      let demoted = false;
      if (profile.kycStatus === 'APPROVED') {
        await tx.customerProfile.update({
          where: { id: profile.id },
          data: {
            kycStatus: 'PENDING',
            verifiedById: null,
            verifiedAt: null,
            licenseFrontUrl: null,
            licenseBackUrl: null,
            submittedAt: new Date(),
            version: { increment: 1 },
          },
        });
        await tx.kycReviewEvent.create({
          data: {
            profileId: profile.id,
            actorId: userId,
            action: 'RESUBMITTED',
            message: `Replaced ${slot}; re-verification required.`,
            fields: [slot],
          },
        });
        await tx.securityEvent.create({
          data: {
            userId,
            type: 'KYC_RESUBMITTED',
            ipAddress: meta.ipAddress ?? null,
            userAgent: truncateUserAgent(meta.userAgent),
            metadata: { slot, reason: 'doc_replaced_after_approval' },
          },
        });
        demoted = true;
      }

      return { doc, prevKey: previousDoc?.storageKey ?? null, demoted };
    });

    savedDoc = txResult.doc;
    oldStorageKey = txResult.prevKey;
    demotedFromApproved = txResult.demoted;
  } catch (err) {
    await storage.deletePrivate([storageKey]).catch(() => undefined);
    throw err;
  }

  if (oldStorageKey && oldStorageKey !== storageKey) {
    await storage.deletePrivate([oldStorageKey]).catch(() => undefined);
  }

  return {
    document: serializeDocumentMeta(savedDoc),
    demotedFromApproved,
  };
}

/** Removes one private document slot and demotes APPROVED profiles back to PENDING. */
export async function deleteCustomerKycDocument(
  userId: string,
  slot: KycDocumentSlot,
  meta: RequestMeta,
  storageOverride?: PrivateMediaStorage,
) {
  const storage = getStorage(storageOverride);
  const profile = await prisma.customerProfile.findUnique({
    where: { userId },
    select: { id: true, kycStatus: true },
  });

  if (!profile) {
    throw new AppError('KYC profile not found', 404, 'NOT_FOUND');
  }

  if (profile.kycStatus === 'PENDING') {
    throw new AppError(
      'Documents cannot be deleted while KYC review is pending.',
      409,
      'INVALID_STATUS_TRANSITION',
    );
  }

  const deletedKey = await prisma.$transaction(async (tx) => {
    const existing = await tx.kycDocument.findUnique({
      where: { profileId_slot: { profileId: profile.id, slot } },
      select: { id: true, storageKey: true },
    });

    if (!existing) {
      throw new AppError(`${slot} document not found`, 404, 'NOT_FOUND');
    }

    await tx.kycDocument.delete({ where: { id: existing.id } });

    if (profile.kycStatus === 'APPROVED') {
      await tx.customerProfile.update({
        where: { id: profile.id },
        data: {
          kycStatus: 'PENDING',
          verifiedById: null,
          verifiedAt: null,
          version: { increment: 1 },
        },
      });
      await tx.securityEvent.create({
        data: {
          userId,
          type: 'KYC_RESUBMITTED',
          ipAddress: meta.ipAddress ?? null,
          userAgent: truncateUserAgent(meta.userAgent),
          metadata: { slot, reason: 'doc_deleted_after_approval' },
        },
      });
    }

    return existing.storageKey;
  });

  await storage.deletePrivate([deletedKey]).catch(() => undefined);
  return { deleted: true, slot };
}

/** Returns a short-lived signed read URL for one of the customer's own private KYC documents. */
export async function getCustomerKycDocumentUrl(
  userId: string,
  slot: KycDocumentSlot,
  storageOverride?: PrivateMediaStorage,
) {
  const storage = getStorage(storageOverride);
  const profile = await prisma.customerProfile.findUnique({
    where: { userId },
    select: {
      documents: {
        where: { slot },
        select: { slot: true, storageKey: true },
      },
    },
  });

  const doc = profile?.documents[0];
  if (!doc) {
    throw new AppError(`${slot} document not found`, 404, 'NOT_FOUND');
  }

  return {
    slot: doc.slot,
    url: storage.getSignedReadUrl(doc.storageKey, env.KYC_SIGNED_URL_TTL_SECONDS),
    expiresInSeconds: env.KYC_SIGNED_URL_TTL_SECONDS,
  };
}

/** Submits or resubmits full customer KYC details, runs free Prahari OCR, and notifies Admins. */
export async function submitCustomerKyc(
  userId: string,
  input: SubmitKycInput,
  meta: RequestMeta,
  deps?: { storage?: PrivateMediaStorage; ocrProvider?: KycOcrProvider },
) {
  const storage = getStorage(deps?.storage);
  const ocrProvider = deps?.ocrProvider ?? defaultKycOcrProvider;

  const existing = await prisma.customerProfile.findUnique({
    where: { userId },
    include: {
      documents: { select: { slot: true, storageKey: true } },
      user: { select: { id: true, fullName: true, phone: true } },
    },
  });

  if (!existing) {
    throw new AppError(
      'Upload all 4 required KYC documents before submitting.',
      422,
      'KYC_DOCUMENTS_INCOMPLETE',
    );
  }

  if (existing.kycStatus === 'PENDING') {
    throw new AppError(
      'Your KYC submission is already pending administrator review.',
      409,
      'INVALID_STATUS_TRANSITION',
    );
  }

  if (input.expectedVersion !== undefined && input.expectedVersion !== existing.version) {
    throw new AppError('KYC profile state changed. Please refresh and retry.', 409, 'CONFLICT');
  }

  const uploadedSlots = new Set(existing.documents.map((d) => d.slot));
  const missingSlots = KYC_DOCUMENT_SLOTS.filter((slot) => !uploadedSlots.has(slot));
  if (missingSlots.length > 0) {
    throw new AppError(
      `Missing required KYC document(s): ${missingSlots.join(', ')}`,
      422,
      'KYC_DOCUMENTS_INCOMPLETE',
    );
  }

  const licenseHash = hashLicenseForLookup(input.licenseNumber);
  const licenseNumberEnc = encryptPii(input.licenseNumber);
  const licenseNumberMasked = maskLicenseNumber(input.licenseNumber);

  const duplicate = await prisma.customerProfile.findFirst({
    where: {
      licenseHash,
      userId: { not: userId },
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new AppError(
      'This driving license number is already registered with another account.',
      409,
      'LICENSE_ALREADY_USED',
    );
  }

  const frontDoc = existing.documents.find((d) => d.slot === 'LICENSE_FRONT')!;
  const frontBytes = await readPrivateBytesForOcr(storage, frontDoc.storageKey);
  const prahariReport = frontBytes
    ? await runPrahariKycOcrCheck(
        frontBytes,
        {
          fullNameOnLicense: input.fullNameOnLicense,
          licenseNumber: input.licenseNumber,
          dateOfBirth: input.dateOfBirth,
          licenseExpiry: input.licenseExpiry,
        },
        ocrProvider,
      )
    : buildFallbackOcrReport('OCR_SOURCE_UNAVAILABLE');

  const isResubmission = existing.kycStatus !== 'NOT_SUBMITTED';
  const now = new Date();
  let adminEmails: string[] = [];

  try {
    await prisma.$transaction(async (tx) => {
      const updateRes = await tx.customerProfile.updateMany({
        where: {
          id: existing.id,
          version: existing.version,
          kycStatus: { in: ['NOT_SUBMITTED', 'CHANGES_REQUESTED', 'REJECTED', 'APPROVED'] },
        },
        data: {
          fullNameOnLicense: input.fullNameOnLicense.trim(),
          dateOfBirth: input.dateOfBirth,
          addressLine: input.addressLine.trim(),
          city: input.city.trim(),
          state: input.state.trim(),
          postalCode: input.postalCode.trim(),
          licenseNumber: null,
          licenseNumberEnc,
          licenseNumberMasked,
          licenseHash,
          licenseIssuingState: input.licenseIssuingState.trim(),
          licenseVehicleClass: input.licenseVehicleClass,
          licenseIssueDate: input.licenseIssueDate ?? null,
          licenseExpiry: input.licenseExpiry,
          licenseFrontUrl: null,
          licenseBackUrl: null,
          secondaryIdType: input.secondaryIdType,
          secondaryIdLast4: input.secondaryIdLast4.toUpperCase(),
          emergencyContactName: input.emergencyContactName.trim(),
          emergencyContactPhone: input.emergencyContactPhone.trim(),
          emergencyContactRel: input.emergencyContactRel,
          consentAcceptedAt: now,
          kycStatus: 'PENDING',
          reviewMessage: null,
          rejectionReason: null,
          flaggedFields: [],
          prahariReport: prahariReport as unknown as Prisma.InputJsonValue,
          submittedAt: now,
          verifiedById: null,
          verifiedAt: null,
          version: { increment: 1 },
        },
      });

      if (updateRes.count !== 1) {
        throw new AppError('KYC profile state changed. Please refresh and retry.', 409, 'CONFLICT');
      }

      if (!existing.user.phone) {
        await tx.user.update({
          where: { id: userId },
          data: { phone: input.phone.trim() },
        });
      }

      await tx.kycReviewEvent.create({
        data: {
          profileId: existing.id,
          actorId: userId,
          action: isResubmission ? 'RESUBMITTED' : 'SUBMITTED',
          message: isResubmission
            ? 'Customer resubmitted KYC details for review.'
            : 'Customer submitted KYC details for initial verification.',
          fields: isResubmission ? existing.flaggedFields : [],
        },
      });

      await tx.securityEvent.create({
        data: {
          userId,
          type: isResubmission ? 'KYC_RESUBMITTED' : 'KYC_SUBMITTED',
          ipAddress: meta.ipAddress ?? null,
          userAgent: truncateUserAgent(meta.userAgent),
          metadata: {
            profileId: existing.id,
            prahariVerdict: prahariReport.verdict,
            licenseMasked: licenseNumberMasked,
          },
        },
      });

      const admins = await getActiveAdminRecipients(tx);
      adminEmails = admins.map((a) => a.email);

      if (admins.length > 0) {
        await tx.notification.createMany({
          data: admins.map((admin) => ({
            recipientId: admin.id,
            type: isResubmission ? 'KYC_RESUBMITTED' : 'KYC_PENDING_APPROVAL',
            title: isResubmission
              ? `KYC resubmitted: ${existing.user.fullName}`
              : `New KYC pending: ${existing.user.fullName}`,
            body: `Driving license ${licenseNumberMasked} (Prahari: ${prahariReport.verdict}).`,
            businessId: null,
          })),
        });
      }
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new AppError(
        'This driving license number is already registered with another account.',
        409,
        'LICENSE_ALREADY_USED',
      );
    }
    throw err;
  }

  void sendAdminKycSubmittedEmail(adminEmails, {
    customerName: existing.user.fullName,
    licenseMasked: licenseNumberMasked,
    profileId: existing.id,
    resubmitted: isResubmission,
  });

  return getCustomerKyc(userId);
}

/** Reusable rental eligibility gate for Booking creation (checks APPROVED + non-expired DL). */
export async function assertCustomerKycEligibleForBooking(
  customerId: string,
  untilDate: Date = new Date(),
): Promise<void> {
  const profile = await prisma.customerProfile.findUnique({
    where: { userId: customerId },
    select: { kycStatus: true, licenseExpiry: true },
  });

  if (!profile || profile.kycStatus !== 'APPROVED') {
    throw new AppError(
      'Complete and pass KYC verification before booking a vehicle.',
      403,
      'KYC_REQUIRED',
    );
  }

  if (!profile.licenseExpiry || profile.licenseExpiry <= untilDate) {
    throw new AppError(
      'Your driving license expires before the rental return date. Renew and resubmit KYC.',
      403,
      'KYC_EXPIRED',
    );
  }
}

/** Tier-1 Admin queue with masked license numbers only (zero raw PII in lists). */
export async function listAdminKycProfiles(query: AdminListKycQuery) {
  const { status, page, limit } = query;
  const where: Prisma.CustomerProfileWhereInput = status ? { kycStatus: status } : {};

  const [rows, total, grouped] = await Promise.all([
    prisma.customerProfile.findMany({
      where,
      orderBy: [{ submittedAt: 'desc' }, { updatedAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        kycStatus: true,
        licenseNumberMasked: true,
        licenseExpiry: true,
        licenseVehicleClass: true,
        prahariReport: true,
        submittedAt: true,
        verifiedAt: true,
        version: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            emailVerifiedAt: true,
          },
        },
        _count: {
          select: { documents: true },
        },
      },
    }),
    prisma.customerProfile.count({ where }),
    prisma.customerProfile.groupBy({
      by: ['kycStatus'],
      _count: { _all: true },
    }),
  ]);

  const counts: Record<KycStatus, number> = {
    NOT_SUBMITTED: 0,
    PENDING: 0,
    CHANGES_REQUESTED: 0,
    APPROVED: 0,
    REJECTED: 0,
  };
  for (const row of grouped) {
    counts[row.kycStatus] = row._count._all;
  }

  return {
    profiles: rows.map((row) => ({
      id: row.id,
      kycStatus: row.kycStatus,
      licenseNumberMasked: row.licenseNumberMasked,
      licenseExpiry: row.licenseExpiry,
      licenseVehicleClass: row.licenseVehicleClass,
      prahariVerdict: (row.prahariReport as { verdict?: string } | null)?.verdict ?? 'unverified',
      documentCount: row._count.documents,
      submittedAt: row.submittedAt,
      verifiedAt: row.verifiedAt,
      version: row.version,
      customer: {
        id: row.user.id,
        fullName: row.user.fullName,
        email: row.user.email,
        emailVerified: row.user.emailVerifiedAt !== null,
      },
    })),
    counts,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/** Tier-1 Admin detail view including decrypted license number, Prahari report, and audit history. */
export async function getAdminKycDetail(profileId: string) {
  const row = await prisma.customerProfile.findUnique({
    where: { id: profileId },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          emailVerifiedAt: true,
          status: true,
          createdAt: true,
        },
      },
      verifiedBy: {
        select: { id: true, fullName: true, email: true },
      },
      documents: { orderBy: { slot: 'asc' } },
      reviewEvents: {
        orderBy: { createdAt: 'desc' },
        include: {
          actor: { select: { id: true, fullName: true, role: true } },
        },
      },
    },
  });

  if (!row) {
    throw new AppError('KYC profile not found', 404, 'NOT_FOUND');
  }

  return {
    profile: {
      id: row.id,
      kycStatus: row.kycStatus,
      fullNameOnLicense: row.fullNameOnLicense,
      dateOfBirth: row.dateOfBirth,
      addressLine: row.addressLine,
      city: row.city,
      state: row.state,
      postalCode: row.postalCode,
      licenseNumber: getEffectiveLicenseNumber(row.licenseNumberEnc, row.licenseNumberMasked),
      licenseNumberMasked: row.licenseNumberMasked,
      licenseIssuingState: row.licenseIssuingState,
      licenseVehicleClass: row.licenseVehicleClass,
      licenseIssueDate: row.licenseIssueDate,
      licenseExpiry: row.licenseExpiry,
      secondaryIdType: row.secondaryIdType,
      secondaryIdLast4: row.secondaryIdLast4,
      emergencyContactName: row.emergencyContactName,
      emergencyContactPhone: row.emergencyContactPhone,
      emergencyContactRel: row.emergencyContactRel,
      consentAcceptedAt: row.consentAcceptedAt,
      reviewMessage: row.reviewMessage,
      rejectionReason: row.rejectionReason,
      flaggedFields: row.flaggedFields,
      prahariReport: row.prahariReport,
      submittedAt: row.submittedAt,
      verifiedAt: row.verifiedAt,
      verifiedBy: row.verifiedBy,
      version: row.version,
      customer: {
        id: row.user.id,
        fullName: row.user.fullName,
        email: row.user.email,
        phone: row.user.phone,
        emailVerified: row.user.emailVerifiedAt !== null,
        status: row.user.status,
        createdAt: row.user.createdAt,
      },
      documents: row.documents.map(serializeDocumentMeta),
      reviewEvents: row.reviewEvents.map((ev) => ({
        id: ev.id,
        action: ev.action,
        message: ev.message,
        fields: ev.fields,
        bookingId: ev.bookingId,
        createdAt: ev.createdAt,
        actor: ev.actor,
      })),
    },
  };
}

/** Mints 120s signed document URLs for Admin review and writes a KYC_DOC_VIEWED security event. */
export async function getAdminKycSignedDocuments(
  adminUserId: string,
  profileId: string,
  meta: RequestMeta,
  storageOverride?: PrivateMediaStorage,
) {
  const storage = getStorage(storageOverride);
  const profile = await prisma.customerProfile.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      documents: { orderBy: { slot: 'asc' } },
    },
  });

  if (!profile) {
    throw new AppError('KYC profile not found', 404, 'NOT_FOUND');
  }

  await prisma.securityEvent.create({
    data: {
      userId: adminUserId,
      type: 'KYC_DOC_VIEWED',
      ipAddress: meta.ipAddress ?? null,
      userAgent: truncateUserAgent(meta.userAgent),
      metadata: {
        profileId: profile.id,
        viewerRole: 'ADMIN',
        slots: profile.documents.map((d) => d.slot),
      },
    },
  });

  return {
    expiresInSeconds: env.KYC_SIGNED_URL_TTL_SECONDS,
    documents: profile.documents.map((doc) => ({
      ...serializeDocumentMeta(doc),
      url: storage.getSignedReadUrl(doc.storageKey, env.KYC_SIGNED_URL_TTL_SECONDS),
    })),
  };
}

/** Tier-1 Admin approval with optimistic version locking and email confirmation. */
export async function approveCustomerKyc(
  adminUserId: string,
  profileId: string,
  input: AdminApproveKycInput,
  meta: RequestMeta,
) {
  const existing = await prisma.customerProfile.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      userId: true,
      kycStatus: true,
      licenseExpiry: true,
      user: { select: { fullName: true, email: true } },
    },
  });

  if (!existing) {
    throw new AppError('KYC profile not found', 404, 'NOT_FOUND');
  }

  if (existing.kycStatus !== 'PENDING') {
    throw new AppError(
      'Only pending KYC profiles can be approved.',
      409,
      'INVALID_STATUS_TRANSITION',
    );
  }

  if (!existing.licenseExpiry || existing.licenseExpiry <= new Date()) {
    throw new AppError(
      'Cannot approve a profile with an expired driving license.',
      422,
      'KYC_EXPIRED',
    );
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const res = await tx.customerProfile.updateMany({
      where: {
        id: profileId,
        kycStatus: 'PENDING',
        version: input.version,
      },
      data: {
        kycStatus: 'APPROVED',
        verifiedById: adminUserId,
        verifiedAt: now,
        reviewMessage: null,
        rejectionReason: null,
        flaggedFields: [],
        version: { increment: 1 },
      },
    });

    if (res.count !== 1) {
      throw new AppError(
        'KYC application was modified concurrently. Please refresh.',
        409,
        'CONFLICT',
      );
    }

    await tx.kycReviewEvent.create({
      data: {
        profileId,
        actorId: adminUserId,
        action: 'APPROVED',
        message: input.note?.trim() || 'KYC verified and approved.',
        fields: [],
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: existing.userId,
        type: 'KYC_APPROVED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: { profileId, reviewedBy: adminUserId },
      },
    });
  });

  void sendCustomerKycApprovedEmail(existing.user.email, {
    customerName: existing.user.fullName,
    licenseExpiryIso: existing.licenseExpiry.toISOString().slice(0, 10),
  });

  return getAdminKycDetail(profileId);
}

/** Tier-1 Admin change request flagging exact fields for customer resubmission. */
export async function requestCustomerKycChanges(
  adminUserId: string,
  profileId: string,
  input: AdminRequestKycChangesInput,
  meta: RequestMeta,
) {
  const existing = await prisma.customerProfile.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      userId: true,
      kycStatus: true,
      user: { select: { fullName: true, email: true } },
    },
  });

  if (!existing) {
    throw new AppError('KYC profile not found', 404, 'NOT_FOUND');
  }

  if (existing.kycStatus !== 'PENDING') {
    throw new AppError(
      'Changes can only be requested on pending KYC submissions.',
      409,
      'INVALID_STATUS_TRANSITION',
    );
  }

  const message = input.message.trim();
  const uniqueFields = Array.from(new Set(input.flaggedFields));

  await prisma.$transaction(async (tx) => {
    const res = await tx.customerProfile.updateMany({
      where: {
        id: profileId,
        kycStatus: 'PENDING',
        version: input.version,
      },
      data: {
        kycStatus: 'CHANGES_REQUESTED',
        reviewMessage: message,
        flaggedFields: uniqueFields,
        verifiedById: null,
        verifiedAt: null,
        version: { increment: 1 },
      },
    });

    if (res.count !== 1) {
      throw new AppError(
        'KYC application was modified concurrently. Please refresh.',
        409,
        'CONFLICT',
      );
    }

    await tx.kycReviewEvent.create({
      data: {
        profileId,
        actorId: adminUserId,
        action: 'CHANGES_REQUESTED',
        message,
        fields: uniqueFields,
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: existing.userId,
        type: 'KYC_CHANGES_REQUESTED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: { profileId, reviewedBy: adminUserId, flaggedFields: uniqueFields },
      },
    });
  });

  void sendCustomerKycChangesRequestedEmail(existing.user.email, {
    customerName: existing.user.fullName,
    message,
    fields: uniqueFields,
  });

  return getAdminKycDetail(profileId);
}

/** Tier-1 Admin rejection with optimistic version locking and email notice. */
export async function rejectCustomerKyc(
  adminUserId: string,
  profileId: string,
  input: AdminRejectKycInput,
  meta: RequestMeta,
) {
  const existing = await prisma.customerProfile.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      userId: true,
      kycStatus: true,
      user: { select: { fullName: true, email: true } },
    },
  });

  if (!existing) {
    throw new AppError('KYC profile not found', 404, 'NOT_FOUND');
  }

  if (existing.kycStatus !== 'PENDING' && existing.kycStatus !== 'CHANGES_REQUESTED') {
    throw new AppError(
      'Only pending or changes-requested KYC profiles can be rejected.',
      409,
      'INVALID_STATUS_TRANSITION',
    );
  }

  const reason = input.reason.trim();

  await prisma.$transaction(async (tx) => {
    const res = await tx.customerProfile.updateMany({
      where: {
        id: profileId,
        kycStatus: { in: ['PENDING', 'CHANGES_REQUESTED'] },
        version: input.version,
      },
      data: {
        kycStatus: 'REJECTED',
        rejectionReason: reason,
        verifiedById: null,
        verifiedAt: null,
        version: { increment: 1 },
      },
    });

    if (res.count !== 1) {
      throw new AppError(
        'KYC application was modified concurrently. Please refresh.',
        409,
        'CONFLICT',
      );
    }

    await tx.kycReviewEvent.create({
      data: {
        profileId,
        actorId: adminUserId,
        action: 'REJECTED',
        message: reason,
        fields: [],
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: existing.userId,
        type: 'KYC_REJECTED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: { profileId, reviewedBy: adminUserId },
      },
    });
  });

  void sendCustomerKycRejectedEmail(existing.user.email, {
    customerName: existing.user.fullName,
    reason,
  });

  return getAdminKycDetail(profileId);
}

/** Tier-2 Owner handover KYC view scoped strictly to bookings on the Owner's own fleet. */
export async function getOwnerBookingKyc(
  ownerUserId: string,
  ownerBusinessId: string,
  bookingId: string,
  meta: RequestMeta,
  storageOverride?: PrivateMediaStorage,
) {
  const storage = getStorage(storageOverride);
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      bookingCode: true,
      status: true,
      pickupAt: true,
      returnAt: true,
      ownerKycStatus: true,
      ownerKycVerifiedAt: true,
      ownerKycNotes: true,
      vehicle: {
        select: {
          id: true,
          businessId: true,
          make: true,
          model: true,
          licensePlate: true,
        },
      },
      customer: {
        select: {
          id: true,
          fullName: true,
          customerProfile: {
            include: {
              documents: { orderBy: { slot: 'asc' } },
            },
          },
        },
      },
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404, 'NOT_FOUND');
  }

  if (booking.vehicle.businessId !== ownerBusinessId) {
    throw new AppError(
      'You are not authorized to inspect KYC details for this booking.',
      403,
      'FORBIDDEN',
    );
  }

  if (!OPEN_HANDOVER_STATUSES.has(booking.status)) {
    throw new AppError(
      'KYC document access closes after a booking is completed or cancelled.',
      403,
      'BOOKING_KYC_WINDOW_CLOSED',
    );
  }

  const profile = booking.customer.customerProfile;
  if (profile && profile.documents.length > 0) {
    await prisma.securityEvent.create({
      data: {
        userId: ownerUserId,
        type: 'KYC_DOC_VIEWED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: {
          profileId: profile.id,
          bookingId: booking.id,
          viewerRole: 'OWNER',
          slots: profile.documents.map((d) => d.slot),
        },
      },
    });
  }

  return {
    booking: {
      id: booking.id,
      bookingCode: booking.bookingCode,
      status: booking.status,
      pickupAt: booking.pickupAt,
      returnAt: booking.returnAt,
      ownerKycStatus: booking.ownerKycStatus,
      ownerKycVerifiedAt: booking.ownerKycVerifiedAt,
      ownerKycNotes: booking.ownerKycNotes,
      vehicle: {
        id: booking.vehicle.id,
        make: booking.vehicle.make,
        model: booking.vehicle.model,
        licensePlate: booking.vehicle.licensePlate,
      },
    },
    customer: {
      id: booking.customer.id,
      fullName: booking.customer.fullName,
    },
    kyc: profile
      ? {
          id: profile.id,
          kycStatus: profile.kycStatus,
          fullNameOnLicense: profile.fullNameOnLicense,
          licenseNumberMasked: profile.licenseNumberMasked,
          licenseVehicleClass: profile.licenseVehicleClass,
          licenseExpiry: profile.licenseExpiry,
          expiryCoversBooking:
            profile.licenseExpiry !== null && profile.licenseExpiry > booking.returnAt,
          secondaryIdType: profile.secondaryIdType,
          secondaryIdLast4: profile.secondaryIdLast4,
          verifiedAt: profile.verifiedAt,
        }
      : null,
    expiresInSeconds: env.KYC_SIGNED_URL_TTL_SECONDS,
    documents: profile
      ? profile.documents.map((doc) => ({
          ...serializeDocumentMeta(doc),
          url: storage.getSignedReadUrl(doc.storageKey, env.KYC_SIGNED_URL_TTL_SECONDS),
        }))
      : [],
  };
}

/** Tier-2 Owner handover decision: VERIFIED allows pickup; FLAGGED alerts Admin immediately. */
export async function verifyOwnerBookingKyc(
  ownerUserId: string,
  ownerBusinessId: string,
  bookingId: string,
  input: OwnerVerifyBookingKycInput,
  meta: RequestMeta,
) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      bookingCode: true,
      status: true,
      returnAt: true,
      ownerKycStatus: true,
      vehicle: { select: { businessId: true } },
      customer: {
        select: {
          id: true,
          fullName: true,
          customerProfile: {
            select: { id: true, kycStatus: true, licenseExpiry: true },
          },
        },
      },
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404, 'NOT_FOUND');
  }

  if (booking.vehicle.businessId !== ownerBusinessId) {
    throw new AppError('You are not authorized to verify KYC for this booking.', 403, 'FORBIDDEN');
  }

  if (!OPEN_HANDOVER_STATUSES.has(booking.status)) {
    throw new AppError(
      'Booking handover KYC check is only allowed on open bookings.',
      403,
      'BOOKING_KYC_WINDOW_CLOSED',
    );
  }

  if (booking.ownerKycStatus !== 'PENDING_CHECK') {
    throw new AppError(
      'Handover KYC check has already been completed for this booking.',
      409,
      'CONFLICT',
    );
  }

  const profile = booking.customer.customerProfile;
  if (!profile) {
    throw new AppError('Customer has not submitted a KYC profile.', 422, 'KYC_REQUIRED');
  }

  if (
    input.decision === 'VERIFIED' &&
    (profile.kycStatus !== 'APPROVED' ||
      !profile.licenseExpiry ||
      profile.licenseExpiry <= booking.returnAt)
  ) {
    throw new AppError(
      'Customer KYC must be admin-approved and valid through the rental return date.',
      422,
      'CUSTOMER_KYC_NOT_ELIGIBLE',
    );
  }

  const notes = input.notes?.trim() ?? null;
  const now = new Date();
  let adminEmails: string[] = [];

  await prisma.$transaction(async (tx) => {
    const res = await tx.booking.updateMany({
      where: {
        id: bookingId,
        ownerKycStatus: 'PENDING_CHECK',
      },
      data: {
        ownerKycStatus: input.decision,
        ownerKycVerifiedById: ownerUserId,
        ownerKycVerifiedAt: now,
        ownerKycNotes: notes,
      },
    });

    if (res.count !== 1) {
      throw new AppError(
        'Booking KYC state changed concurrently. Please refresh.',
        409,
        'CONFLICT',
      );
    }

    await tx.kycReviewEvent.create({
      data: {
        profileId: profile.id,
        bookingId: booking.id,
        actorId: ownerUserId,
        action: input.decision === 'VERIFIED' ? 'OWNER_VERIFIED' : 'OWNER_FLAGGED',
        message: notes,
        fields: [],
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: booking.customer.id,
        type: input.decision === 'VERIFIED' ? 'BOOKING_KYC_VERIFIED' : 'BOOKING_KYC_FLAGGED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: {
          bookingId: booking.id,
          profileId: profile.id,
          ownerBusinessId,
          verifiedBy: ownerUserId,
        },
      },
    });

    if (input.decision === 'FLAGGED') {
      const admins = await getActiveAdminRecipients(tx);
      adminEmails = admins.map((a) => a.email);
      if (admins.length > 0) {
        await tx.notification.createMany({
          data: admins.map((admin) => ({
            recipientId: admin.id,
            type: 'BOOKING_KYC_FLAGGED',
            title: `Booking KYC flagged: ${booking.bookingCode}`,
            body: `${booking.customer.fullName} was flagged during pickup verification.`,
            businessId: ownerBusinessId,
          })),
        });
      }
    }
  });

  if (input.decision === 'FLAGGED' && notes) {
    void sendAdminBookingKycFlaggedEmail(adminEmails, {
      bookingCode: booking.bookingCode,
      customerName: booking.customer.fullName,
      ownerNotes: notes,
      profileId: profile.id,
    });
  }

  return {
    bookingId: booking.id,
    ownerKycStatus: input.decision,
    ownerKycVerifiedAt: now,
    ownerKycNotes: notes,
  };
}
