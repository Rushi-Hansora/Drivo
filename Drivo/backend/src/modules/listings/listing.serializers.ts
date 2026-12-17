import type { Prisma } from '@prisma/client';
import { computeRentalPrice } from './pricing';
import { maskRegistrationNumber } from './registration';

export const vehicleDetailInclude = {
  branch: {
    select: {
      id: true,
      name: true,
      address: true,
      area: true,
      city: true,
      state: true,
      postalCode: true,
    },
  },
  business: {
    select: {
      id: true,
      businessName: true,
      status: true,
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },
    },
  },
  photos: {
    orderBy: { createdAt: 'asc' },
  },
  discounts: {
    orderBy: { createdAt: 'asc' },
  },
  statusEvents: {
    orderBy: { createdAt: 'desc' },
    include: {
      actor: {
        select: {
          id: true,
          fullName: true,
          role: true,
        },
      },
    },
  },
} satisfies Prisma.VehicleInclude;

export type HydratedVehicle = Prisma.VehicleGetPayload<{
  include: typeof vehicleDetailInclude;
}>;

export const publicVehicleInclude = {
  branch: {
    select: {
      name: true,
      area: true,
      city: true,
    },
  },
  business: {
    select: {
      businessName: true,
    },
  },
  photos: {
    select: {
      id: true,
      slot: true,
      variants: true,
      blurDataUrl: true,
    },
  },
  discounts: {
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      label: true,
      type: true,
      value: true,
      minRentalDays: true,
      startsAt: true,
      endsAt: true,
      isActive: true,
    },
  },
} satisfies Prisma.VehicleInclude;

export type PublicVehicleRecord = Prisma.VehicleGetPayload<{
  include: typeof publicVehicleInclude;
}>;

const SLOT_ORDER: Record<string, number> = {
  FRONT: 0,
  SIDE: 1,
  REAR: 2,
  INTERIOR: 3,
};

function parseFeatures(features: Prisma.JsonValue | null): string[] {
  if (!Array.isArray(features)) {
    return [];
  }
  return features.filter((item): item is string => typeof item === 'string');
}

function serializePhotos<
  T extends { id: string; slot: string; variants: Prisma.JsonValue; blurDataUrl: string },
>(photos: readonly T[]) {
  return [...photos]
    .sort((a, b) => (SLOT_ORDER[a.slot] ?? 99) - (SLOT_ORDER[b.slot] ?? 99))
    .map((photo) => ({
      id: photo.id,
      slot: photo.slot,
      variants: photo.variants,
      blurDataUrl: photo.blurDataUrl,
    }));
}

export function serializeOwnerVehicle(vehicle: HydratedVehicle) {
  return {
    id: vehicle.id,
    branchId: vehicle.branchId,
    branch: vehicle.branch,
    make: vehicle.make,
    model: vehicle.model,
    variant: vehicle.variant,
    year: vehicle.year,
    registrationNumber: vehicle.registrationNumber,
    color: vehicle.color,
    bodyCategory: vehicle.bodyCategory,
    transmission: vehicle.transmission,
    fuelType: vehicle.fuelType,
    seats: vehicle.seats,
    luggageBags: vehicle.luggageBags,
    efficiencyValue: vehicle.efficiencyValue !== null ? Number(vehicle.efficiencyValue) : null,
    efficiencyUnit: vehicle.efficiencyUnit,
    batteryKwh: vehicle.batteryKwh !== null ? Number(vehicle.batteryKwh) : null,
    odometerKm: vehicle.odometerKm,
    insuranceValidUntil: vehicle.insuranceValidUntil,
    pucValidUntil: vehicle.pucValidUntil,
    dailyRatePaise: vehicle.dailyRatePaise,
    securityDepositPaise: vehicle.securityDepositPaise,
    kmLimitPerDay: vehicle.kmLimitPerDay,
    extraKmRatePaise: vehicle.extraKmRatePaise,
    minRentalDays: vehicle.minRentalDays,
    maxRentalDays: vehicle.maxRentalDays,
    description: vehicle.description,
    features: parseFeatures(vehicle.features),
    listingStatus: vehicle.listingStatus,
    rejectionReason: vehicle.rejectionReason,
    publishedAt: vehicle.publishedAt,
    version: vehicle.version,
    createdAt: vehicle.createdAt,
    updatedAt: vehicle.updatedAt,
    photos: serializePhotos(vehicle.photos),
    discounts: vehicle.discounts,
    statusEvents: vehicle.statusEvents.map((event) => ({
      id: event.id,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      actorRole: event.actorRole,
      actorName: event.actor.fullName,
      reason: event.reason,
      createdAt: event.createdAt,
    })),
  };
}

export function serializeAdminVehicle(vehicle: HydratedVehicle) {
  return {
    ...serializeOwnerVehicle(vehicle),
    business: vehicle.business
      ? {
          id: vehicle.business.id,
          businessName: vehicle.business.businessName,
          status: vehicle.business.status,
          ownerName: vehicle.business.user.fullName,
          ownerEmail: vehicle.business.user.email,
        }
      : null,
  };
}

/**
 * Public serializer enforcing D7 privacy rules:
 * strips raw registrationNumber, exact addresses, businessId/ownerId internals,
 * version, and rejection reasons.
 */
export function serializePublicVehicle(vehicle: PublicVehicleRecord, now: Date = new Date()) {
  const minDays = Math.max(1, vehicle.minRentalDays);
  let bestDiscount: {
    id: string;
    label: string;
    type: string;
    value: number;
    minRentalDays: number;
    effectiveDailyRatePaise: number;
  } | null = null;

  if (vehicle.dailyRatePaise !== null && vehicle.dailyRatePaise > 0) {
    const activeRules = vehicle.discounts.map((d) => ({
      id: d.id,
      label: d.label,
      type: d.type,
      value: d.value,
      minRentalDays: d.minRentalDays,
      startsAt: d.startsAt,
      endsAt: d.endsAt,
      isActive: d.isActive,
    }));

    // Check best headline discount using either minRentalDays or the smallest active rule threshold
    const applicableRules = activeRules.filter((rule) => {
      if (!rule.isActive) return false;
      if (rule.startsAt && now.getTime() < rule.startsAt.getTime()) return false;
      if (rule.endsAt && now.getTime() > rule.endsAt.getTime()) return false;
      return true;
    });

    const headlineDays = applicableRules.some((r) => r.minRentalDays <= minDays)
      ? minDays
      : applicableRules.reduce((acc, r) => Math.min(acc, r.minRentalDays), Number.MAX_SAFE_INTEGER);

    if (applicableRules.length > 0 && headlineDays < Number.MAX_SAFE_INTEGER) {
      const breakdown = computeRentalPrice(
        {
          dailyRatePaise: vehicle.dailyRatePaise,
          securityDepositPaise: vehicle.securityDepositPaise,
        },
        applicableRules,
        headlineDays,
        now,
      );
      if (breakdown.appliedDiscount) {
        const matchedRule = applicableRules.find((r) => r.id === breakdown.appliedDiscount!.id);
        bestDiscount = {
          id: breakdown.appliedDiscount.id,
          label: breakdown.appliedDiscount.label,
          type: breakdown.appliedDiscount.type,
          value: breakdown.appliedDiscount.value,
          minRentalDays: matchedRule?.minRentalDays ?? headlineDays,
          effectiveDailyRatePaise: breakdown.effectiveDailyRatePaise,
        };
      }
    }
  }

  return {
    id: vehicle.id,
    make: vehicle.make,
    model: vehicle.model,
    variant: vehicle.variant,
    year: vehicle.year,
    maskedRegistration: vehicle.registrationNumber
      ? maskRegistrationNumber(vehicle.registrationNumber)
      : null,
    color: vehicle.color,
    bodyCategory: vehicle.bodyCategory,
    transmission: vehicle.transmission,
    fuelType: vehicle.fuelType,
    seats: vehicle.seats,
    luggageBags: vehicle.luggageBags,
    efficiencyValue: vehicle.efficiencyValue !== null ? Number(vehicle.efficiencyValue) : null,
    efficiencyUnit: vehicle.efficiencyUnit,
    batteryKwh: vehicle.batteryKwh !== null ? Number(vehicle.batteryKwh) : null,
    odometerKm: vehicle.odometerKm,
    dailyRatePaise: vehicle.dailyRatePaise,
    securityDepositPaise: vehicle.securityDepositPaise,
    kmLimitPerDay: vehicle.kmLimitPerDay,
    extraKmRatePaise: vehicle.extraKmRatePaise,
    minRentalDays: vehicle.minRentalDays,
    maxRentalDays: vehicle.maxRentalDays,
    description: vehicle.description,
    features: parseFeatures(vehicle.features),
    publishedAt: vehicle.publishedAt,
    location: {
      city: vehicle.branch?.city ?? null,
      area: vehicle.branch?.area ?? null,
      branchName: vehicle.branch?.name ?? null,
    },
    host: {
      businessName: vehicle.business?.businessName ?? null,
    },
    photos: serializePhotos(vehicle.photos),
    bestDiscount,
    discounts: vehicle.discounts.map((d) => ({
      id: d.id,
      label: d.label,
      type: d.type,
      value: d.value,
      minRentalDays: d.minRentalDays,
      startsAt: d.startsAt,
      endsAt: d.endsAt,
    })),
  };
}
