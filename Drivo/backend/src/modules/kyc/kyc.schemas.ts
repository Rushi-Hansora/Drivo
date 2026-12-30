// Added 2026-12-25 (Ticket KYC-01)
import { z } from 'zod';
import { env } from '../../config/env';

const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;
const POSTAL_CODE_REGEX = /^[A-Za-z0-9\s-]{4,12}$/;
const LICENSE_INPUT_REGEX = /^[A-Za-z0-9\s-]{6,28}$/;
const SECONDARY_LAST4_REGEX = /^[A-Za-z0-9]{4}$/;

export const LICENSE_VEHICLE_CLASSES = ['LMV', 'LMV_NT', 'MCWG_LMV', 'HMV_LMV'] as const;
export const SECONDARY_ID_TYPES = ['AADHAAR_MASKED', 'PAN', 'PASSPORT', 'VOTER_ID'] as const;
export const KYC_DOCUMENT_SLOTS = [
  'LICENSE_FRONT',
  'LICENSE_BACK',
  'SECONDARY_ID',
  'SELFIE',
] as const;
export const EMERGENCY_RELATIONS = [
  'PARENT',
  'SPOUSE',
  'SIBLING',
  'FRIEND',
  'COLLEAGUE',
  'OTHER',
] as const;

export const KYC_FLAGGABLE_FIELDS = [
  'fullNameOnLicense',
  'dateOfBirth',
  'phone',
  'addressLine',
  'city',
  'state',
  'postalCode',
  'licenseNumber',
  'licenseIssuingState',
  'licenseVehicleClass',
  'licenseIssueDate',
  'licenseExpiry',
  'secondaryIdType',
  'secondaryIdLast4',
  'emergencyContactName',
  'emergencyContactPhone',
  'emergencyContactRel',
  'licenseFront',
  'licenseBack',
  'secondaryId',
  'selfie',
] as const;

/** Strips non-digits and compares last 10 digits when available to catch country-code duplicates. */
export function normalizePhoneComparable(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/** Exact calendar-year age calculation using UTC date parts (no leap-year drift). */
export function computeCompletedYears(dob: Date, referenceDate = new Date()): number {
  let age = referenceDate.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = referenceDate.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

function utcDayTimestamp(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

const isoDateField = (label: string) =>
  z.coerce.date({
    required_error: `${label} is required`,
    invalid_type_error: `${label} must be a valid ISO date`,
  });

export const submitKycSchema = z
  .object({
    fullNameOnLicense: z
      .string()
      .trim()
      .min(2, 'Full legal name on license is required')
      .max(120, 'Full legal name is too long'),
    dateOfBirth: isoDateField('Date of birth'),
    phone: z.string().trim().regex(PHONE_REGEX, 'Enter a valid mobile number'),
    addressLine: z
      .string()
      .trim()
      .min(5, 'Residential address must be at least 5 characters')
      .max(250, 'Address is too long'),
    city: z.string().trim().min(2, 'City is required').max(80),
    state: z.string().trim().min(2, 'State is required').max(80),
    postalCode: z.string().trim().regex(POSTAL_CODE_REGEX, 'Enter a valid postal / PIN code'),
    licenseNumber: z
      .string()
      .trim()
      .regex(LICENSE_INPUT_REGEX, 'Enter a valid driving license number (6-28 chars)'),
    licenseIssuingState: z.string().trim().min(2, 'Issuing state is required').max(60),
    licenseVehicleClass: z.enum(LICENSE_VEHICLE_CLASSES),
    licenseIssueDate: isoDateField('License issue date').optional(),
    licenseExpiry: isoDateField('License expiry date'),
    secondaryIdType: z.enum(SECONDARY_ID_TYPES),
    secondaryIdLast4: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        SECONDARY_LAST4_REGEX,
        'Provide only the last 4 characters (never enter a full Aadhaar or ID number)',
      ),
    emergencyContactName: z.string().trim().min(2, 'Emergency contact name is required').max(100),
    emergencyContactPhone: z
      .string()
      .trim()
      .regex(PHONE_REGEX, 'Enter a valid emergency contact phone number'),
    emergencyContactRel: z.enum(EMERGENCY_RELATIONS),
    consentAccepted: z.literal(true, {
      errorMap: () => ({ message: 'You must confirm identity verification consent' }),
    }),
    expectedVersion: z.number().int().positive().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const now = new Date();
    const todayUtc = utcDayTimestamp(now);
    const dobUtc = utcDayTimestamp(data.dateOfBirth);
    const expiryUtc = utcDayTimestamp(data.licenseExpiry);

    if (dobUtc >= todayUtc) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dateOfBirth'],
        message: 'Date of birth must be in the past',
      });
    } else if (computeCompletedYears(data.dateOfBirth, now) < env.KYC_MIN_DRIVER_AGE) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dateOfBirth'],
        message: `Applicant must be at least ${env.KYC_MIN_DRIVER_AGE} years old to rent`,
      });
    }

    // Require expiry strictly after today (at least tomorrow UTC)
    if (expiryUtc <= todayUtc) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['licenseExpiry'],
        message: 'Driving license must not be expired or expire today',
      });
    }

    if (data.licenseIssueDate) {
      const issueUtc = utcDayTimestamp(data.licenseIssueDate);
      if (issueUtc > todayUtc) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['licenseIssueDate'],
          message: 'License issue date cannot be in the future',
        });
      }
      if (issueUtc >= expiryUtc) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['licenseExpiry'],
          message: 'License expiry date must be after issue date',
        });
      }
    }

    const compactLicense = data.licenseNumber.replace(/[\s-]+/g, '');
    if (compactLicense.length < 6 || compactLicense.length > 24) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['licenseNumber'],
        message: 'Driving license number must contain 6 to 24 alphanumeric characters',
      });
    }

    if (
      normalizePhoneComparable(data.phone) === normalizePhoneComparable(data.emergencyContactPhone)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['emergencyContactPhone'],
        message: 'Emergency contact phone must differ from your primary phone number',
      });
    }
  });

export const kycSlotParamsSchema = z
  .object({
    slot: z.enum(KYC_DOCUMENT_SLOTS),
  })
  .strict();

export const kycProfileParamsSchema = z
  .object({
    profileId: z.string().uuid('Invalid KYC profile ID'),
  })
  .strict();

export const bookingKycParamsSchema = z
  .object({
    bookingId: z.string().uuid('Invalid booking ID'),
  })
  .strict();

export const adminApproveKycSchema = z
  .object({
    version: z.number().int().positive(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export const adminRequestKycChangesSchema = z
  .object({
    version: z.number().int().positive(),
    message: z.string().trim().min(10, 'Provide clear instructions (at least 10 chars)').max(500),
    flaggedFields: z
      .array(z.enum(KYC_FLAGGABLE_FIELDS))
      .min(1, 'Select at least one field to correct'),
  })
  .strict();

export const adminRejectKycSchema = z
  .object({
    version: z.number().int().positive(),
    reason: z.string().trim().min(10, 'Rejection reason must be at least 10 chars').max(500),
  })
  .strict();

export const ownerVerifyBookingKycSchema = z
  .object({
    decision: z.enum(['VERIFIED', 'FLAGGED']),
    notes: z.string().trim().max(500).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.decision === 'FLAGGED' && (!data.notes || data.notes.length < 10)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['notes'],
        message: 'Provide at least 10 characters explaining the mismatch when flagging',
      });
    }
  });

export type SubmitKycInput = z.infer<typeof submitKycSchema>;
export type KycDocumentSlotInput = z.infer<typeof kycSlotParamsSchema>['slot'];
export type OwnerVerifyBookingKycInput = z.infer<typeof ownerVerifyBookingKycSchema>;

// Added 2026-12-29 (Ticket KYC-04)
export const KYC_STATUS_VALUES = [
  'NOT_SUBMITTED',
  'PENDING',
  'CHANGES_REQUESTED',
  'APPROVED',
  'REJECTED',
] as const;

export const adminListKycQuerySchema = z
  .object({
    status: z.enum(KYC_STATUS_VALUES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const privateFileTokenParamsSchema = z
  .object({
    token: z.string().min(10, 'Invalid document token').max(1024, 'Invalid document token'),
  })
  .strict();

export type AdminListKycQuery = z.infer<typeof adminListKycQuerySchema>;
export type AdminApproveKycInput = z.infer<typeof adminApproveKycSchema>;
export type AdminRequestKycChangesInput = z.infer<typeof adminRequestKycChangesSchema>;
export type AdminRejectKycInput = z.infer<typeof adminRejectKycSchema>;
