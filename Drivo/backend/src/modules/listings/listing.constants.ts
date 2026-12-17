import type { EfficiencyUnit, FuelType } from '@prisma/client';

/** Exact 5 MiB ceiling per photo (5 * 1024 * 1024). */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
/** Multipart envelope overhead allowance before Multer parsing. */
export const MAX_PHOTO_REQUEST_BYTES = MAX_PHOTO_BYTES + 512 * 1024;

export const MIN_PHOTO_WIDTH = 800;
export const MIN_PHOTO_HEIGHT = 600;

export const PHOTO_SLOTS = ['FRONT', 'REAR', 'SIDE', 'INTERIOR'] as const;
export const PHOTO_VARIANT_WIDTHS = [480, 960, 1600] as const;

export const MAX_DRAFTS_PER_BUSINESS = 10;
export const MAX_ACTIVE_DISCOUNTS_PER_VEHICLE = 5;

export const RATE_BOUNDS = {
  minDailyRatePaise: 30_000, // INR 300/day
  maxDailyRatePaise: 5_000_000, // INR 50,000/day
  minSecurityDepositPaise: 0,
  maxSecurityDepositPaise: 10_000_000, // INR 1,00,000
  maxExtraKmRatePaise: 10_000, // INR 100/km
  minModelYear: 1990,
  minSeats: 2,
  maxSeats: 12,
  minLuggageBags: 0,
  maxLuggageBags: 10,
  maxDescriptionLength: 1000,
} as const;

export const DISCOUNT_BOUNDS = {
  minPercent: 1,
  maxPercent: 50,
  maxFlatFractionOfDailyRate: 0.5,
} as const;

export const VEHICLE_BODY_CATEGORIES = [
  'HATCHBACK',
  'SEDAN',
  'SUV',
  'MUV',
  'LUXURY',
  'OTHER',
] as const;

export const VEHICLE_TRANSMISSIONS = ['MANUAL', 'AUTOMATIC'] as const;

export const VEHICLE_FUEL_TYPES = ['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'HYBRID'] as const;

export const VEHICLE_FEATURES = [
  'AC',
  'BLUETOOTH',
  'USB_CHARGER',
  'SUNROOF',
  'REVERSE_CAMERA',
  'CHILD_SEAT',
  'GPS',
  'AIRBAGS',
  'ABS',
] as const;

export const FUEL_EFFICIENCY_UNIT_MAP: Record<FuelType, EfficiencyUnit> = {
  PETROL: 'KMPL',
  DIESEL: 'KMPL',
  HYBRID: 'KMPL',
  CNG: 'KM_PER_KG',
  ELECTRIC: 'RANGE_KM',
};

/** Maps a vehicle's fuel type to its canonical efficiency measurement unit. */
export function efficiencyUnitForFuel(fuelType: FuelType): EfficiencyUnit {
  return FUEL_EFFICIENCY_UNIT_MAP[fuelType];
}
