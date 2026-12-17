import { z } from 'zod';
import {
  DISCOUNT_BOUNDS,
  RATE_BOUNDS,
  VEHICLE_BODY_CATEGORIES,
  VEHICLE_FEATURES,
  VEHICLE_FUEL_TYPES,
  VEHICLE_TRANSMISSIONS,
} from './listing.constants';
import { isValidIndianRegistrationNumber, normalizeRegistrationNumber } from './registration';

const MAX_MODEL_YEAR = new Date().getFullYear() + 1;

const LISTING_STATUS_VALUES = [
  'DRAFT',
  'PENDING_REVIEW',
  'LIVE',
  'PAUSED',
  'REJECTED',
  'SUSPENDED',
  'ARCHIVED',
] as const;

const registrationNumberSchema = z
  .string()
  .trim()
  .min(6)
  .max(20)
  .transform((value) => normalizeRegistrationNumber(value))
  .refine((value) => isValidIndianRegistrationNumber(value), {
    message: 'Enter a valid Indian registration number (e.g. GJ05AB1234 or 22BH1234AA)',
  });

const optionalDateSchema = z.preprocess((value) => {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  return value;
}, z.coerce.date().nullable());

const vehicleFeatureListSchema = z
  .array(z.enum(VEHICLE_FEATURES))
  .max(VEHICLE_FEATURES.length)
  .transform((items) => Array.from(new Set(items)));

const vehicleBaseFields = {
  branchId: z.string().uuid().optional().nullable(),
  make: z.string().trim().min(1).max(60).optional(),
  model: z.string().trim().min(1).max(60).optional(),
  variant: z.string().trim().min(1).max(80).optional().nullable(),
  year: z.number().int().min(RATE_BOUNDS.minModelYear).max(MAX_MODEL_YEAR).optional(),
  registrationNumber: registrationNumberSchema.optional(),
  color: z.string().trim().min(1).max(40).optional(),
  bodyCategory: z.enum(VEHICLE_BODY_CATEGORIES).optional(),
  transmission: z.enum(VEHICLE_TRANSMISSIONS).optional(),
  fuelType: z.enum(VEHICLE_FUEL_TYPES).optional(),
  seats: z.number().int().min(RATE_BOUNDS.minSeats).max(RATE_BOUNDS.maxSeats).optional(),
  luggageBags: z
    .number()
    .int()
    .min(RATE_BOUNDS.minLuggageBags)
    .max(RATE_BOUNDS.maxLuggageBags)
    .optional(),
  efficiencyValue: z.number().positive().max(2000).optional(),
  batteryKwh: z.number().positive().max(250).optional().nullable(),
  odometerKm: z.number().int().min(0).max(2_000_000).optional(),
  insuranceValidUntil: optionalDateSchema.optional(),
  pucValidUntil: optionalDateSchema.optional(),
  dailyRatePaise: z
    .number()
    .int()
    .min(RATE_BOUNDS.minDailyRatePaise)
    .max(RATE_BOUNDS.maxDailyRatePaise)
    .optional(),
  securityDepositPaise: z
    .number()
    .int()
    .min(RATE_BOUNDS.minSecurityDepositPaise)
    .max(RATE_BOUNDS.maxSecurityDepositPaise)
    .optional(),
  kmLimitPerDay: z.number().int().min(50).max(5000).optional().nullable(),
  extraKmRatePaise: z
    .number()
    .int()
    .min(0)
    .max(RATE_BOUNDS.maxExtraKmRatePaise)
    .optional()
    .nullable(),
  minRentalDays: z.number().int().min(1).max(365).optional(),
  maxRentalDays: z.number().int().min(1).max(365).optional().nullable(),
  description: z.string().trim().max(RATE_BOUNDS.maxDescriptionLength).optional().nullable(),
  features: vehicleFeatureListSchema.optional(),
};

function validateRentalRange(
  data: { minRentalDays?: number; maxRentalDays?: number | null },
  ctx: z.RefinementCtx,
): void {
  if (
    data.minRentalDays !== undefined &&
    data.maxRentalDays !== undefined &&
    data.maxRentalDays !== null &&
    data.maxRentalDays < data.minRentalDays
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['maxRentalDays'],
      message: 'Maximum rental days cannot be less than minimum rental days',
    });
  }
}

export const vehicleIdParamsSchema = z.object({
  id: z.string().uuid('Invalid vehicle ID'),
});

export const discountIdParamsSchema = z.object({
  id: z.string().uuid('Invalid vehicle ID'),
  discountId: z.string().uuid('Invalid discount ID'),
});

export const vehiclePhotoIdParamsSchema = z.object({
  id: z.string().uuid('Invalid vehicle ID'),
  photoId: z.string().uuid('Invalid photo ID'),
});

export const createVehicleDraftSchema = z
  .object(vehicleBaseFields)
  .strict()
  .superRefine(validateRentalRange);

export const updateVehicleDraftSchema = z
  .object({
    version: z.number().int().positive('Version must be a positive integer'),
    ...vehicleBaseFields,
  })
  .strict()
  .superRefine(validateRentalRange);

export const ownerVehiclesQuerySchema = z.object({
  status: z.enum(LISTING_STATUS_VALUES).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const pricePreviewQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(3),
});

const discountBaseFields = {
  label: z.string().trim().min(2).max(60),
  type: z.enum(['PERCENT', 'FLAT']),
  value: z.number().int().positive(),
  minRentalDays: z.number().int().min(1).max(365).default(1),
  startsAt: optionalDateSchema.optional(),
  endsAt: optionalDateSchema.optional(),
  isActive: z.boolean().default(true),
};

function validateDiscountFields(
  data: {
    type?: 'PERCENT' | 'FLAT';
    value?: number;
    startsAt?: Date | null;
    endsAt?: Date | null;
  },
  ctx: z.RefinementCtx,
): void {
  if (
    data.type === 'PERCENT' &&
    data.value !== undefined &&
    (data.value < DISCOUNT_BOUNDS.minPercent || data.value > DISCOUNT_BOUNDS.maxPercent)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['value'],
      message: `Percent discount must be between ${DISCOUNT_BOUNDS.minPercent}% and ${DISCOUNT_BOUNDS.maxPercent}%`,
    });
  }
  if (data.startsAt && data.endsAt && data.endsAt.getTime() <= data.startsAt.getTime()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['endsAt'],
      message: 'Discount end date must be after start date',
    });
  }
}

export const createDiscountSchema = z
  .object(discountBaseFields)
  .strict()
  .superRefine(validateDiscountFields);

export const updateDiscountSchema = z
  .object({
    label: discountBaseFields.label.optional(),
    type: discountBaseFields.type.optional(),
    value: discountBaseFields.value.optional(),
    minRentalDays: z.number().int().min(1).max(365).optional(),
    startsAt: optionalDateSchema.optional(),
    endsAt: optionalDateSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one discount field must be provided',
  })
  .superRefine(validateDiscountFields);

export const createOwnerBranchSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    address: z.string().trim().min(5).max(200),
    area: z.string().trim().min(2).max(80).optional().nullable(),
    city: z.string().trim().min(2).max(60),
    state: z.string().trim().max(60).optional().default(''),
    postalCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9][A-Za-z0-9\s-]{2,11}$/, 'Enter a valid postal/PIN code'),
    phone: z.string().trim().max(24).optional().default(''),
    email: z.string().trim().email().optional().or(z.literal('')).default(''),
    openingTime: z.string().trim().min(4).max(16).optional().default('08:00'),
    closingTime: z.string().trim().min(4).max(16).optional().default('20:00'),
  })
  .strict();

export const adminVehiclesQuerySchema = z.object({
  status: z.enum(LISTING_STATUS_VALUES).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const approveVehicleSchema = z
  .object({
    expectedVersion: z.number().int().positive(),
  })
  .strict();

export const rejectVehicleSchema = z
  .object({
    reason: z.string().trim().min(10, 'Reason must be at least 10 characters').max(500),
    expectedVersion: z.number().int().positive(),
  })
  .strict();

export const takedownVehicleSchema = z
  .object({
    reason: z.string().trim().min(10, 'Reason must be at least 10 characters').max(500),
  })
  .strict();

export const reinstateVehicleSchema = z
  .object({
    reason: z.string().trim().min(5).max(500).optional(),
  })
  .strict();

export const publicVehiclesQuerySchema = z.object({
  city: z.string().trim().max(60).optional(),
  fuel: z.enum(VEHICLE_FUEL_TYPES).optional(),
  transmission: z.enum(VEHICLE_TRANSMISSIONS).optional(),
  seats: z.coerce.number().int().min(RATE_BOUNDS.minSeats).max(RATE_BOUNDS.maxSeats).optional(),
  minPricePaise: z.coerce.number().int().min(0).optional(),
  maxPricePaise: z.coerce.number().int().min(0).optional(),
  category: z.enum(VEHICLE_BODY_CATEGORIES).optional(),
  search: z.string().trim().max(80).optional(),
  sort: z.enum(['price_asc', 'price_desc', 'newest']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(12),
});

export type CreateVehicleDraftInput = z.infer<typeof createVehicleDraftSchema>;
export type UpdateVehicleDraftInput = z.infer<typeof updateVehicleDraftSchema>;
export type OwnerVehiclesQuery = z.infer<typeof ownerVehiclesQuerySchema>;
export type PricePreviewQuery = z.infer<typeof pricePreviewQuerySchema>;
export type CreateDiscountInput = z.infer<typeof createDiscountSchema>;
export type UpdateDiscountInput = z.infer<typeof updateDiscountSchema>;
export type CreateOwnerBranchInput = z.infer<typeof createOwnerBranchSchema>;
export type AdminVehiclesQuery = z.infer<typeof adminVehiclesQuerySchema>;
export type ApproveVehicleInput = z.infer<typeof approveVehicleSchema>;
export type RejectVehicleInput = z.infer<typeof rejectVehicleSchema>;
export type TakedownVehicleInput = z.infer<typeof takedownVehicleSchema>;
export type ReinstateVehicleInput = z.infer<typeof reinstateVehicleSchema>;
export type PublicVehiclesQuery = z.infer<typeof publicVehiclesQuerySchema>;
