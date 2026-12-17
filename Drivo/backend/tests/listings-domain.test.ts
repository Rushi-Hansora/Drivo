import type { ListingStatus, UserRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { efficiencyUnitForFuel } from '../src/modules/listings/listing.constants';
import {
  computeRentalPrice,
  findViolatingFlatDiscountRule,
  type PricingDiscountRule,
} from '../src/modules/listings/pricing';
import {
  isValidIndianRegistrationNumber,
  maskRegistrationNumber,
  normalizeRegistrationNumber,
} from '../src/modules/listings/registration';
import {
  canTransition,
  getSubmitTargetStatus,
  hasActiveBookings,
} from '../src/modules/listings/status-machine';

describe('listings domain: registration normalization, validation & masking', () => {
  it('normalizes lowercase, spaces, and hyphens', () => {
    expect(normalizeRegistrationNumber(' gj-05 ab 1234 ')).toBe('GJ05AB1234');
    expect(normalizeRegistrationNumber('22 bh-1234-aa')).toBe('22BH1234AA');
  });

  it('validates standard Indian and Bharat series registration plates', () => {
    const validSamples = [
      'GJ05AB1234',
      'gj 01 ab 1234',
      'KA03MN4567',
      'MH-12-A-9999',
      'DL1C1234',
      'TN091234',
      '22BH1234AA',
      '24-BH-9999-Z',
    ];
    for (const plate of validSamples) {
      expect(isValidIndianRegistrationNumber(plate), `expected valid: ${plate}`).toBe(true);
    }

    const invalidSamples = [
      '',
      'INVALID',
      'GJ05AB123', // only 3 trailing digits
      '12AB1234', // invalid non-BH digit prefix
      'GJ05ABCD1234', // 4 series letters
      '22BH1234AAA', // 3 trailing letters on BH
    ];
    for (const plate of invalidSamples) {
      expect(isValidIndianRegistrationNumber(plate), `expected invalid: ${plate}`).toBe(false);
    }
  });

  it('masks middle characters for public privacy', () => {
    expect(maskRegistrationNumber('GJ05AB1234')).toBe('GJ05••1234');
    expect(maskRegistrationNumber('22 BH 1234 AA')).toBe('22BH••34AA');
    expect(maskRegistrationNumber('DL123')).toBe('DL••23');
    expect(maskRegistrationNumber('AB12')).toBe('••••');
  });
});

describe('listings domain: fuel-to-efficiency unit mapping', () => {
  it('maps petrol/diesel/hybrid to KMPL, CNG to KM_PER_KG, electric to RANGE_KM', () => {
    expect(efficiencyUnitForFuel('PETROL')).toBe('KMPL');
    expect(efficiencyUnitForFuel('DIESEL')).toBe('KMPL');
    expect(efficiencyUnitForFuel('HYBRID')).toBe('KMPL');
    expect(efficiencyUnitForFuel('CNG')).toBe('KM_PER_KG');
    expect(efficiencyUnitForFuel('ELECTRIC')).toBe('RANGE_KM');
  });
});

describe('listings domain: status machine (exhaustive role & D1 coverage)', () => {
  const ALL_STATUSES: ListingStatus[] = [
    'DRAFT',
    'PENDING_REVIEW',
    'LIVE',
    'PAUSED',
    'REJECTED',
    'SUSPENDED',
    'ARCHIVED',
  ];
  const ALL_ROLES: UserRole[] = ['CUSTOMER', 'OWNER', 'STAFF', 'ADMIN'];

  it('resolves submit target based on LISTING_REVIEW_REQUIRED (D1)', () => {
    expect(getSubmitTargetStatus(false)).toBe('LIVE');
    expect(getSubmitTargetStatus(true)).toBe('PENDING_REVIEW');
  });

  it('verifies every (from, to, role) pair cleanly for D1 = false and D1 = true', () => {
    for (const reviewRequired of [false, true]) {
      const submitTarget = reviewRequired ? 'PENDING_REVIEW' : 'LIVE';
      const expectedAllowed = new Set<string>([
        `DRAFT->${submitTarget}->OWNER`,
        `REJECTED->${submitTarget}->OWNER`,
        'LIVE->PAUSED->OWNER',
        'PAUSED->LIVE->OWNER',
        'DRAFT->ARCHIVED->OWNER',
        'REJECTED->ARCHIVED->OWNER',
        'PAUSED->ARCHIVED->OWNER',
        'PENDING_REVIEW->LIVE->ADMIN',
        'PENDING_REVIEW->REJECTED->ADMIN',
        'LIVE->SUSPENDED->ADMIN',
        'PAUSED->SUSPENDED->ADMIN',
        'SUSPENDED->PAUSED->ADMIN',
      ]);

      for (const from of ALL_STATUSES) {
        for (const to of ALL_STATUSES) {
          for (const role of ALL_ROLES) {
            const key = `${from}->${to}->${role}`;
            expect(
              canTransition(from, to, role, { listingReviewRequired: reviewRequired }),
              `D1=${String(reviewRequired)} transition ${key}`,
            ).toBe(expectedAllowed.has(key));
          }
        }
      }
    }
  });

  it('exposes TODO(booking) hasActiveBookings stub returning false until booking module lands', async () => {
    await expect(hasActiveBookings('00000000-0000-0000-0000-000000000001')).resolves.toBe(false);
  });
});

describe('listings domain: computeRentalPrice (integer paise)', () => {
  const baseVehicle = {
    dailyRatePaise: 200_000, // INR 2,000/day
    securityDepositPaise: 500_000, // INR 5,000
  };
  const now = new Date('2026-12-17T10:00:00.000Z');

  it('calculates base subtotal without discounts and preserves security deposit', () => {
    const quote = computeRentalPrice(baseVehicle, [], 3, now);
    expect(quote).toEqual({
      days: 3,
      dailyRatePaise: 200_000,
      subtotalPaise: 600_000,
      discountPaise: 0,
      rentalTotalPaise: 600_000,
      securityDepositPaise: 500_000,
      effectiveDailyRatePaise: 200_000,
      appliedDiscount: null,
    });
  });

  it('applies percentage discount rounded once on total subtotal, never stacking multiple discounts', () => {
    const rules: PricingDiscountRule[] = [
      {
        id: 'pct-10',
        label: '10% off 3+ days',
        type: 'PERCENT',
        value: 10,
        minRentalDays: 3,
        isActive: true,
      },
      {
        id: 'flat-300',
        label: 'Flat ₹300/day off',
        type: 'FLAT',
        value: 30_000,
        minRentalDays: 1,
        isActive: true,
      },
    ];

    // For 1 day: pct-10 minRentalDays is 3 -> flat-300 wins (₹300 off)
    const oneDay = computeRentalPrice(baseVehicle, rules, 1, now);
    expect(oneDay.discountPaise).toBe(30_000);
    expect(oneDay.rentalTotalPaise).toBe(170_000);
    expect(oneDay.appliedDiscount?.id).toBe('flat-300');

    // For 3 days: flat-300 = ₹900 off vs pct-10 = ₹600 off -> single best (flat-300) wins, no stacking
    const threeDays = computeRentalPrice(baseVehicle, rules, 3, now);
    expect(threeDays.discountPaise).toBe(90_000);
    expect(threeDays.rentalTotalPaise).toBe(510_000);
    expect(threeDays.securityDepositPaise).toBe(500_000);
    expect(threeDays.appliedDiscount?.id).toBe('flat-300');
  });

  it('rounds PERCENT discount half-up once on total rather than per day', () => {
    // 10,005 paise * 3 days = 30,015 paise; 15% of 30,015 = 4502.25 -> 4502
    // (Whereas per-day rounding 1500.75 -> 1501 * 3 = 4503)
    const quote = computeRentalPrice(
      { dailyRatePaise: 10_005, securityDepositPaise: 0 },
      [
        {
          id: 'p15',
          label: '15% off',
          type: 'PERCENT',
          value: 15,
          minRentalDays: 1,
          isActive: true,
        },
      ],
      3,
      now,
    );
    expect(quote.subtotalPaise).toBe(30_015);
    expect(quote.discountPaise).toBe(4_502);
    expect(quote.rentalTotalPaise).toBe(25_513);

    // 10,050 * 1 day at 5% = 502.5 -> rounds half-up to 503
    const halfUp = computeRentalPrice(
      { dailyRatePaise: 10_050, securityDepositPaise: 0 },
      [
        {
          id: 'p5',
          label: '5% off',
          type: 'PERCENT',
          value: 5,
          minRentalDays: 1,
          isActive: true,
        },
      ],
      1,
      now,
    );
    expect(halfUp.discountPaise).toBe(503);
  });

  it('ignores inactive rules and out-of-window dates, and caps FLAT rules at 50% of daily rate', () => {
    const rules: PricingDiscountRule[] = [
      {
        id: 'inactive',
        label: 'Inactive 50%',
        type: 'PERCENT',
        value: 50,
        minRentalDays: 1,
        isActive: false,
      },
      {
        id: 'expired',
        label: 'Expired promo',
        type: 'PERCENT',
        value: 40,
        minRentalDays: 1,
        endsAt: new Date('2026-12-16T23:59:59.000Z'),
        isActive: true,
      },
      {
        id: 'future',
        label: 'Future promo',
        type: 'PERCENT',
        value: 40,
        minRentalDays: 1,
        startsAt: new Date('2026-12-20T00:00:00.000Z'),
        isActive: true,
      },
      {
        id: 'over-flat',
        label: 'Huge flat discount',
        type: 'FLAT',
        value: 150_000, // exceeds 50% of 200_000 -> capped at 100_000/day
        minRentalDays: 1,
        isActive: true,
      },
    ];

    const quote = computeRentalPrice(baseVehicle, rules, 2, now);
    expect(quote.discountPaise).toBe(200_000);
    expect(quote.rentalTotalPaise).toBe(200_000);
    expect(quote.appliedDiscount?.id).toBe('over-flat');
  });

  it('detects FLAT rules that exceed 50% if daily rate is lowered', () => {
    const rules: PricingDiscountRule[] = [
      {
        id: 'flat-600',
        label: '₹600/day off',
        type: 'FLAT',
        value: 60_000,
        minRentalDays: 1,
        isActive: true,
      },
    ];

    expect(findViolatingFlatDiscountRule(120_000, rules)).toBeNull();
    expect(findViolatingFlatDiscountRule(100_000, rules)?.id).toBe('flat-600');
  });
});
