export type BodyCategory = 'HATCHBACK' | 'SEDAN' | 'SUV' | 'MUV' | 'LUXURY' | 'OTHER';
export type TransmissionType = 'MANUAL' | 'AUTOMATIC';
export type FuelType = 'PETROL' | 'DIESEL' | 'CNG' | 'ELECTRIC' | 'HYBRID';
export type EfficiencyUnit = 'KMPL' | 'KM_PER_KG' | 'RANGE_KM';
export type ListingStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'LIVE'
  | 'PAUSED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'ARCHIVED';
export type PhotoSlot = 'FRONT' | 'REAR' | 'SIDE' | 'INTERIOR';
export type DiscountType = 'PERCENT' | 'FLAT';

export interface PhotoVariant {
  url: string;
  width: number;
  height: number;
  bytes: number;
}

export interface VehiclePhotoDto {
  id: string;
  slot: PhotoSlot;
  variants: Record<'480' | '960' | '1600', PhotoVariant>;
  blurDataUrl: string;
}

export interface VehicleDiscountDto {
  id: string;
  vehicleId: string;
  label: string;
  type: DiscountType;
  value: number;
  minRentalDays: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface VehicleStatusEventDto {
  id: string;
  fromStatus: ListingStatus | null;
  toStatus: ListingStatus;
  actorRole: string;
  actorName: string;
  reason: string | null;
  createdAt: string;
}

export interface OwnerBranchDto {
  id: string;
  businessId: string | null;
  name: string;
  address: string;
  area: string | null;
  city: string;
  state: string;
  postalCode: string;
  phone: string;
  email: string;
  openingTime: string;
  closingTime: string;
}

export interface OwnerVehicleDto {
  id: string;
  branchId: string | null;
  branch: {
    id: string;
    name: string;
    address: string;
    area: string | null;
    city: string;
    state: string;
    postalCode: string;
  } | null;
  make: string | null;
  model: string | null;
  variant: string | null;
  year: number | null;
  registrationNumber: string | null;
  color: string | null;
  bodyCategory: BodyCategory | null;
  transmission: TransmissionType | null;
  fuelType: FuelType | null;
  seats: number | null;
  luggageBags: number | null;
  efficiencyValue: number | null;
  efficiencyUnit: EfficiencyUnit | null;
  batteryKwh: number | null;
  odometerKm: number | null;
  insuranceValidUntil: string | null;
  pucValidUntil: string | null;
  dailyRatePaise: number | null;
  securityDepositPaise: number;
  kmLimitPerDay: number | null;
  extraKmRatePaise: number | null;
  minRentalDays: number;
  maxRentalDays: number | null;
  description: string | null;
  features: string[];
  listingStatus: ListingStatus;
  rejectionReason: string | null;
  publishedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  photos: VehiclePhotoDto[];
  discounts: VehicleDiscountDto[];
  statusEvents: VehicleStatusEventDto[];
}

export interface AdminVehicleDto extends OwnerVehicleDto {
  business: {
    id: string;
    businessName: string;
    status: string;
    ownerName: string;
    ownerEmail: string;
  } | null;
}

export interface PublicVehicleDto {
  id: string;
  make: string | null;
  model: string | null;
  variant: string | null;
  year: number | null;
  maskedRegistration: string | null;
  color: string | null;
  bodyCategory: BodyCategory | null;
  transmission: TransmissionType | null;
  fuelType: FuelType | null;
  seats: number | null;
  luggageBags: number | null;
  efficiencyValue: number | null;
  efficiencyUnit: EfficiencyUnit | null;
  batteryKwh: number | null;
  odometerKm: number | null;
  dailyRatePaise: number | null;
  securityDepositPaise: number;
  kmLimitPerDay: number | null;
  extraKmRatePaise: number | null;
  minRentalDays: number;
  maxRentalDays: number | null;
  description: string | null;
  features: string[];
  publishedAt: string | null;
  location: {
    city: string | null;
    area: string | null;
    branchName: string | null;
  };
  host: {
    businessName: string | null;
  };
  photos: VehiclePhotoDto[];
  bestDiscount: {
    id: string;
    label: string;
    type: DiscountType;
    value: number;
    minRentalDays: number;
    effectiveDailyRatePaise: number;
  } | null;
  discounts: Array<{
    id: string;
    label: string;
    type: DiscountType;
    value: number;
    minRentalDays: number;
    startsAt: string | null;
    endsAt: string | null;
  }>;
}

export interface ListingsMetaDto {
  enums: {
    bodyCategories: BodyCategory[];
    transmissions: TransmissionType[];
    fuelTypes: FuelType[];
    photoSlots: PhotoSlot[];
    discountTypes: DiscountType[];
    listingStatuses: ListingStatus[];
  };
  fuelEfficiencyUnits: Record<FuelType, EfficiencyUnit>;
  features: string[];
  limits: {
    maxPhotoBytes: number;
    maxPhotoRequestBytes: number;
    minPhotoWidth: number;
    minPhotoHeight: number;
    photoVariantWidths: number[];
    maxDraftsPerBusiness: number;
    maxActiveDiscountsPerVehicle: number;
    minModelYear: number;
    maxModelYear: number;
    minSeats: number;
    maxSeats: number;
    minLuggageBags: number;
    maxLuggageBags: number;
    maxDescriptionLength: number;
    minDailyRatePaise: number;
    maxDailyRatePaise: number;
    minSecurityDepositPaise: number;
    maxSecurityDepositPaise: number;
    maxExtraKmRatePaise: number;
    minPercent: number;
    maxPercent: number;
    maxFlatFractionOfDailyRate: number;
    listingReviewRequired: boolean;
  };
}

export interface RentalPriceBreakdownDto {
  days: number;
  dailyRatePaise: number;
  subtotalPaise: number;
  discountPaise: number;
  rentalTotalPaise: number;
  securityDepositPaise: number;
  effectiveDailyRatePaise: number;
  appliedDiscount: {
    id: string;
    label: string;
    type: DiscountType;
    value: number;
  } | null;
}

export interface PricePreviewDto {
  breakdown: RentalPriceBreakdownDto;
  presets: {
    1: RentalPriceBreakdownDto;
    3: RentalPriceBreakdownDto;
    7: RentalPriceBreakdownDto;
  };
}

export interface MissingChecklistItem {
  field: string;
  message: string;
}
