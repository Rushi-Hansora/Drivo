import { env } from '../../config/env';
import {
  DISCOUNT_BOUNDS,
  FUEL_EFFICIENCY_UNIT_MAP,
  MAX_ACTIVE_DISCOUNTS_PER_VEHICLE,
  MAX_DRAFTS_PER_BUSINESS,
  MAX_PHOTO_REQUEST_BYTES,
  MIN_PHOTO_HEIGHT,
  MIN_PHOTO_WIDTH,
  PHOTO_SLOTS,
  PHOTO_VARIANT_WIDTHS,
  RATE_BOUNDS,
  VEHICLE_BODY_CATEGORIES,
  VEHICLE_FEATURES,
  VEHICLE_FUEL_TYPES,
  VEHICLE_TRANSMISSIONS,
} from './listing.constants';

export function getListingsMetadata() {
  return {
    enums: {
      bodyCategories: VEHICLE_BODY_CATEGORIES,
      transmissions: VEHICLE_TRANSMISSIONS,
      fuelTypes: VEHICLE_FUEL_TYPES,
      photoSlots: PHOTO_SLOTS,
      discountTypes: ['PERCENT', 'FLAT'] as const,
      listingStatuses: [
        'DRAFT',
        'PENDING_REVIEW',
        'LIVE',
        'PAUSED',
        'REJECTED',
        'SUSPENDED',
        'ARCHIVED',
      ] as const,
    },
    fuelEfficiencyUnits: FUEL_EFFICIENCY_UNIT_MAP,
    features: VEHICLE_FEATURES,
    limits: {
      maxPhotoBytes: env.MAX_PHOTO_BYTES,
      maxPhotoRequestBytes: MAX_PHOTO_REQUEST_BYTES,
      minPhotoWidth: MIN_PHOTO_WIDTH,
      minPhotoHeight: MIN_PHOTO_HEIGHT,
      photoVariantWidths: PHOTO_VARIANT_WIDTHS,
      maxDraftsPerBusiness: MAX_DRAFTS_PER_BUSINESS,
      maxActiveDiscountsPerVehicle: MAX_ACTIVE_DISCOUNTS_PER_VEHICLE,
      maxModelYear: new Date().getFullYear() + 1,
      listingReviewRequired: env.LISTING_REVIEW_REQUIRED,
      ...RATE_BOUNDS,
      ...DISCOUNT_BOUNDS,
    },
  };
}
