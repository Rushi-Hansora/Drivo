import type { VehicleDiscountType } from '@prisma/client';
import { DISCOUNT_BOUNDS } from './listing.constants';

export interface PricingVehicleInput {
  dailyRatePaise: number;
  securityDepositPaise: number;
}

export interface PricingDiscountRule {
  id: string;
  label: string;
  type: VehicleDiscountType;
  value: number;
  minRentalDays: number;
  startsAt?: Date | null;
  endsAt?: Date | null;
  isActive: boolean;
}

export interface AppliedDiscountSummary {
  id: string;
  label: string;
  type: VehicleDiscountType;
  value: number;
}

export interface RentalPriceBreakdown {
  days: number;
  dailyRatePaise: number;
  subtotalPaise: number;
  discountPaise: number;
  rentalTotalPaise: number;
  securityDepositPaise: number;
  effectiveDailyRatePaise: number;
  appliedDiscount: AppliedDiscountSummary | null;
}

function isRuleApplicable(rule: PricingDiscountRule, days: number, now: Date): boolean {
  if (!rule.isActive || days < rule.minRentalDays) {
    return false;
  }
  if (rule.startsAt && now.getTime() < rule.startsAt.getTime()) {
    return false;
  }
  if (rule.endsAt && now.getTime() > rule.endsAt.getTime()) {
    return false;
  }
  return true;
}

function computeCandidateDiscountPaise(
  rule: PricingDiscountRule,
  dailyRatePaise: number,
  subtotalPaise: number,
  days: number,
): number {
  if (rule.value <= 0) {
    return 0;
  }

  if (rule.type === 'PERCENT') {
    const pct = Math.min(
      DISCOUNT_BOUNDS.maxPercent,
      Math.max(DISCOUNT_BOUNDS.minPercent, rule.value),
    );
    // Round half-up once across total rental subtotal, not per day
    return Math.min(subtotalPaise, Math.round((subtotalPaise * pct) / 100));
  }

  const maxFlatPerDay = Math.floor(dailyRatePaise * DISCOUNT_BOUNDS.maxFlatFractionOfDailyRate);
  const perDayDiscount = Math.min(rule.value, maxFlatPerDay);
  return Math.min(subtotalPaise, Math.max(0, perDayDiscount * days));
}

/**
 * Deterministic rental quote computation using integer paise math.
 * Selects the single best applicable discount rule (no stacking) and leaves security deposit untouched.
 */
export function computeRentalPrice(
  vehicle: PricingVehicleInput,
  discounts: readonly PricingDiscountRule[],
  days: number,
  now: Date = new Date(),
): RentalPriceBreakdown {
  if (!Number.isInteger(days) || days < 1) {
    throw new RangeError('Rental days must be a positive integer');
  }
  if (!Number.isInteger(vehicle.dailyRatePaise) || vehicle.dailyRatePaise <= 0) {
    throw new RangeError('dailyRatePaise must be a positive integer');
  }
  if (!Number.isInteger(vehicle.securityDepositPaise) || vehicle.securityDepositPaise < 0) {
    throw new RangeError('securityDepositPaise must be a non-negative integer');
  }

  const subtotalPaise = vehicle.dailyRatePaise * days;

  let bestRule: PricingDiscountRule | null = null;
  let bestDiscountPaise = 0;

  for (const rule of discounts) {
    if (!isRuleApplicable(rule, days, now)) {
      continue;
    }
    const candidate = computeCandidateDiscountPaise(
      rule,
      vehicle.dailyRatePaise,
      subtotalPaise,
      days,
    );
    if (candidate > bestDiscountPaise) {
      bestDiscountPaise = candidate;
      bestRule = rule;
    }
  }

  const rentalTotalPaise = Math.max(0, subtotalPaise - bestDiscountPaise);
  const effectiveDailyRatePaise = Math.round(rentalTotalPaise / days);

  return {
    days,
    dailyRatePaise: vehicle.dailyRatePaise,
    subtotalPaise,
    discountPaise: bestDiscountPaise,
    rentalTotalPaise,
    securityDepositPaise: vehicle.securityDepositPaise,
    effectiveDailyRatePaise,
    appliedDiscount: bestRule
      ? {
          id: bestRule.id,
          label: bestRule.label,
          type: bestRule.type,
          value: bestRule.value,
        }
      : null,
  };
}

/**
 * Checks whether lowering dailyRatePaise would cause any active FLAT discount rule to exceed 50%.
 */
export function findViolatingFlatDiscountRule(
  newDailyRatePaise: number,
  rules: readonly PricingDiscountRule[],
): PricingDiscountRule | null {
  const maxAllowedFlat = Math.floor(newDailyRatePaise * DISCOUNT_BOUNDS.maxFlatFractionOfDailyRate);
  for (const rule of rules) {
    if (rule.type === 'FLAT' && rule.value > maxAllowedFlat) {
      return rule;
    }
  }
  return null;
}
