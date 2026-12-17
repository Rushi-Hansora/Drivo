import type { ListingStatus, UserRole } from '@prisma/client';

export interface TransitionOptions {
  listingReviewRequired?: boolean;
}

/** Resolves target status when an owner submits or resubmits a vehicle listing. */
export function getSubmitTargetStatus(listingReviewRequired: boolean): ListingStatus {
  return listingReviewRequired ? 'PENDING_REVIEW' : 'LIVE';
}

/**
 * Pure status state machine enforcing allowed vehicle listing transitions per role and D1 flag.
 */
export function canTransition(
  from: ListingStatus,
  to: ListingStatus,
  actorRole: UserRole,
  options: TransitionOptions = {},
): boolean {
  const reviewRequired = options.listingReviewRequired ?? false;

  if (actorRole === 'OWNER') {
    if ((from === 'DRAFT' || from === 'REJECTED') && to === getSubmitTargetStatus(reviewRequired)) {
      return true;
    }
    if (from === 'LIVE' && to === 'PAUSED') {
      return true;
    }
    if (from === 'PAUSED' && to === 'LIVE') {
      return true;
    }
    if ((from === 'DRAFT' || from === 'REJECTED' || from === 'PAUSED') && to === 'ARCHIVED') {
      return true;
    }
    return false;
  }

  if (actorRole === 'ADMIN') {
    if (from === 'PENDING_REVIEW' && (to === 'LIVE' || to === 'REJECTED')) {
      return true;
    }
    if ((from === 'LIVE' || from === 'PAUSED') && to === 'SUSPENDED') {
      return true;
    }
    if (from === 'SUSPENDED' && to === 'PAUSED') {
      return true;
    }
    return false;
  }

  return false;
}

/**
 * Checks whether a vehicle has blocking reservations before archival.
 */
export async function hasActiveBookings(vehicleId: string): Promise<boolean> {
  void vehicleId;
  // TODO(booking): check CONFIRMED/ACTIVE/unexpired PENDING_PAYMENT bookings once Booking module exists.
  return false;
}
