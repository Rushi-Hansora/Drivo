import type { FuelType, ListingStatus, Prisma, VehicleDiscount } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/appError';
import {
  DISCOUNT_BOUNDS,
  efficiencyUnitForFuel,
  MAX_ACTIVE_DISCOUNTS_PER_VEHICLE,
  MAX_DRAFTS_PER_BUSINESS,
  PHOTO_SLOTS,
} from './listing.constants';
import type {
  CreateDiscountInput,
  CreateOwnerBranchInput,
  CreateVehicleDraftInput,
  OwnerVehiclesQuery,
  UpdateDiscountInput,
  UpdateVehicleDraftInput,
} from './listing.schemas';
import { serializeOwnerVehicle, vehicleDetailInclude } from './listing.serializers';
import { computeRentalPrice, findViolatingFlatDiscountRule } from './pricing';
import { normalizeRegistrationNumber } from './registration';
import { canTransition, getSubmitTargetStatus, hasActiveBookings } from './status-machine';

const ALL_LISTING_STATUSES: readonly ListingStatus[] = [
  'DRAFT',
  'PENDING_REVIEW',
  'LIVE',
  'PAUSED',
  'REJECTED',
  'SUSPENDED',
  'ARCHIVED',
];

async function getOwnedVehicleOrThrow(businessId: string, vehicleId: string) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, businessId },
    include: vehicleDetailInclude,
  });
  if (!vehicle) {
    throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
  }
  return vehicle;
}

async function ensureBranchAccessible(
  tx: Prisma.TransactionClient,
  branchId: string,
  businessId: string,
): Promise<void> {
  const branch = await tx.branch.findFirst({
    where: {
      id: branchId,
      isActive: true,
      OR: [{ businessId }, { businessId: null }],
    },
    select: { id: true },
  });
  if (!branch) {
    throw new AppError('Selected branch does not exist or is unavailable', 404, 'BRANCH_NOT_FOUND');
  }
}

async function ensureRegistrationAvailable(
  tx: Prisma.TransactionClient,
  normalizedPlate: string,
  excludeVehicleId?: string,
): Promise<void> {
  const conflict = await tx.vehicle.findFirst({
    where: {
      registrationNumber: normalizedPlate,
      listingStatus: { not: 'ARCHIVED' },
      ...(excludeVehicleId ? { id: { not: excludeVehicleId } } : {}),
    },
    select: { id: true },
  });
  if (conflict) {
    throw new AppError(
      'A listing with this registration number already exists.',
      409,
      'DUPLICATE_REGISTRATION',
    );
  }
}

function buildMissingChecklist(
  vehicle: Awaited<ReturnType<typeof getOwnedVehicleOrThrow>>,
  now: Date,
): Array<{ field: string; message: string }> {
  const missing: Array<{ field: string; message: string }> = [];

  if (!vehicle.make) missing.push({ field: 'make', message: 'Car make is required' });
  if (!vehicle.model) missing.push({ field: 'model', message: 'Car model is required' });
  if (!vehicle.year) missing.push({ field: 'year', message: 'Model year is required' });
  if (!vehicle.registrationNumber) {
    missing.push({ field: 'registrationNumber', message: 'Registration number is required' });
  }
  if (!vehicle.color) missing.push({ field: 'color', message: 'Colour is required' });
  if (!vehicle.bodyCategory)
    missing.push({ field: 'bodyCategory', message: 'Category is required' });
  if (!vehicle.transmission) {
    missing.push({ field: 'transmission', message: 'Transmission is required' });
  }
  if (!vehicle.fuelType) missing.push({ field: 'fuelType', message: 'Fuel type is required' });
  if (vehicle.seats === null) missing.push({ field: 'seats', message: 'Seat count is required' });
  if (vehicle.luggageBags === null) {
    missing.push({ field: 'luggageBags', message: 'Luggage capacity is required' });
  }
  if (vehicle.efficiencyValue === null || Number(vehicle.efficiencyValue) <= 0) {
    missing.push({ field: 'efficiencyValue', message: 'Mileage or range is required' });
  }
  if (
    vehicle.fuelType === 'ELECTRIC' &&
    (vehicle.batteryKwh === null || Number(vehicle.batteryKwh) <= 0)
  ) {
    missing.push({
      field: 'batteryKwh',
      message: 'Battery capacity (kWh) is required for electric vehicles',
    });
  }
  if (vehicle.odometerKm === null) {
    missing.push({ field: 'odometerKm', message: 'Odometer reading is required' });
  }
  if (vehicle.dailyRatePaise === null || vehicle.dailyRatePaise <= 0) {
    missing.push({ field: 'dailyRatePaise', message: 'Daily rental price is required' });
  }
  if (!vehicle.branchId) {
    missing.push({ field: 'branchId', message: 'Pickup branch location is required' });
  }
  if (!vehicle.insuranceValidUntil) {
    missing.push({ field: 'insuranceValidUntil', message: 'Insurance expiry date is required' });
  } else if (vehicle.insuranceValidUntil.getTime() <= now.getTime()) {
    missing.push({
      field: 'insuranceValidUntil',
      message: 'Insurance expiry date must be in the future',
    });
  }
  if (vehicle.pucValidUntil && vehicle.pucValidUntil.getTime() <= now.getTime()) {
    missing.push({
      field: 'pucValidUntil',
      message: 'PUC expiry date must be in the future',
    });
  }

  const uploadedSlots = new Set(vehicle.photos.map((photo) => photo.slot));
  for (const slot of PHOTO_SLOTS) {
    if (!uploadedSlots.has(slot)) {
      missing.push({
        field: `photos.${slot}`,
        message: `${slot.charAt(0) + slot.slice(1).toLowerCase()} photo is required`,
      });
    }
  }

  return missing;
}

export async function createOwnerVehicleDraft(
  businessId: string,
  userId: string,
  input: CreateVehicleDraftInput,
) {
  const vehicle = await prisma.$transaction(async (tx) => {
    const draftCount = await tx.vehicle.count({
      where: { businessId, listingStatus: 'DRAFT' },
    });
    if (draftCount >= MAX_DRAFTS_PER_BUSINESS) {
      throw new AppError(
        `You already have ${MAX_DRAFTS_PER_BUSINESS} drafts. Finish or delete an existing draft first.`,
        409,
        'MAX_DRAFTS_EXCEEDED',
      );
    }

    if (input.branchId) {
      await ensureBranchAccessible(tx, input.branchId, businessId);
    }

    const normalizedPlate = input.registrationNumber
      ? normalizeRegistrationNumber(input.registrationNumber)
      : undefined;
    if (normalizedPlate) {
      await ensureRegistrationAvailable(tx, normalizedPlate);
    }

    const fuelType: FuelType | undefined = input.fuelType;

    const created = await tx.vehicle.create({
      data: {
        businessId,
        branchId: input.branchId ?? null,
        make: input.make ?? null,
        model: input.model ?? null,
        variant: input.variant ?? null,
        year: input.year ?? null,
        registrationNumber: normalizedPlate ?? null,
        color: input.color ?? null,
        bodyCategory: input.bodyCategory ?? null,
        transmission: input.transmission ?? null,
        fuelType: fuelType ?? null,
        seats: input.seats ?? null,
        luggageBags: input.luggageBags ?? null,
        efficiencyValue: input.efficiencyValue ?? null,
        efficiencyUnit: fuelType ? efficiencyUnitForFuel(fuelType) : null,
        batteryKwh: fuelType === 'ELECTRIC' ? (input.batteryKwh ?? null) : null,
        odometerKm: input.odometerKm ?? null,
        insuranceValidUntil: input.insuranceValidUntil ?? null,
        pucValidUntil: input.pucValidUntil ?? null,
        dailyRatePaise: input.dailyRatePaise ?? null,
        securityDepositPaise: input.securityDepositPaise ?? 0,
        kmLimitPerDay: input.kmLimitPerDay ?? null,
        extraKmRatePaise: input.extraKmRatePaise ?? null,
        minRentalDays: input.minRentalDays ?? 1,
        maxRentalDays: input.maxRentalDays ?? null,
        description: input.description ?? null,
        features: input.features ?? [],
        listingStatus: 'DRAFT',
      },
      include: vehicleDetailInclude,
    });

    await tx.vehicleStatusEvent.create({
      data: {
        vehicleId: created.id,
        fromStatus: null,
        toStatus: 'DRAFT',
        actorId: userId,
        actorRole: 'OWNER',
      },
    });

    return created;
  });

  return serializeOwnerVehicle(vehicle);
}

export async function listOwnerVehicles(businessId: string, query: OwnerVehiclesQuery) {
  const skip = (query.page - 1) * query.limit;
  const search = query.search?.trim();

  const where: Prisma.VehicleWhereInput = {
    businessId,
    listingStatus: query.status ? query.status : { not: 'ARCHIVED' },
    ...(search
      ? {
          OR: [
            { make: { contains: search, mode: 'insensitive' } },
            { model: { contains: search, mode: 'insensitive' } },
            { registrationNumber: { contains: search.toUpperCase(), mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [rows, total, groupedCounts] = await Promise.all([
    prisma.vehicle.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      include: vehicleDetailInclude,
    }),
    prisma.vehicle.count({ where }),
    prisma.vehicle.groupBy({
      by: ['listingStatus'],
      where: { businessId },
      _count: { _all: true },
    }),
  ]);

  const counts = ALL_LISTING_STATUSES.reduce(
    (acc, status) => {
      acc[status] = 0;
      return acc;
    },
    {} as Record<ListingStatus, number>,
  );
  for (const row of groupedCounts) {
    counts[row.listingStatus] = row._count._all;
  }

  return {
    items: rows.map(serializeOwnerVehicle),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
    counts,
  };
}

export async function getOwnerVehicleById(businessId: string, vehicleId: string) {
  const vehicle = await getOwnedVehicleOrThrow(businessId, vehicleId);
  return serializeOwnerVehicle(vehicle);
}

export async function updateOwnerVehicle(
  businessId: string,
  userId: string,
  vehicleId: string,
  input: UpdateVehicleDraftInput,
) {
  const updatedVehicle = await prisma.$transaction(async (tx) => {
    const existing = await tx.vehicle.findFirst({
      where: { id: vehicleId, businessId },
      include: { discounts: true },
    });

    if (!existing) {
      throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
    }

    if (existing.listingStatus === 'SUSPENDED' || existing.listingStatus === 'ARCHIVED') {
      throw new AppError(
        `Cannot edit a listing while its status is ${existing.listingStatus}.`,
        409,
        'INVALID_STATUS_TRANSITION',
      );
    }

    if (existing.version !== input.version) {
      throw new AppError(
        'This car was changed in another tab. Reload to continue.',
        409,
        'VERSION_CONFLICT',
      );
    }

    const normalizedPlate =
      input.registrationNumber !== undefined
        ? normalizeRegistrationNumber(input.registrationNumber)
        : undefined;

    if (existing.publishedAt !== null) {
      const lockedChanged =
        (normalizedPlate !== undefined && normalizedPlate !== existing.registrationNumber) ||
        (input.make !== undefined && input.make !== existing.make) ||
        (input.model !== undefined && input.model !== existing.model) ||
        (input.year !== undefined && input.year !== existing.year) ||
        (input.fuelType !== undefined && input.fuelType !== existing.fuelType);

      if (lockedChanged) {
        throw new AppError(
          'Registration number, make, model, year, and fuel type cannot be changed after the car has been published.',
          409,
          'LISTING_LOCKED',
        );
      }
    }

    if (input.branchId) {
      await ensureBranchAccessible(tx, input.branchId, businessId);
    }

    if (normalizedPlate && normalizedPlate !== existing.registrationNumber) {
      await ensureRegistrationAvailable(tx, normalizedPlate, vehicleId);
    }

    const nextMinDays = input.minRentalDays ?? existing.minRentalDays;
    const nextMaxDays =
      input.maxRentalDays !== undefined ? input.maxRentalDays : existing.maxRentalDays;
    if (nextMaxDays !== null && nextMaxDays < nextMinDays) {
      throw new AppError(
        'Maximum rental days cannot be less than minimum rental days.',
        400,
        'VALIDATION_ERROR',
      );
    }

    if (
      input.dailyRatePaise !== undefined &&
      input.dailyRatePaise !== existing.dailyRatePaise &&
      existing.discounts.length > 0
    ) {
      const violating = findViolatingFlatDiscountRule(input.dailyRatePaise, existing.discounts);
      if (violating) {
        throw new AppError(
          `Discount "${violating.label}" exceeds 50% of the new daily rate. Adjust or remove that discount first.`,
          422,
          'DISCOUNT_EXCEEDS_LIMIT',
          { discountId: violating.id, label: violating.label },
        );
      }
    }

    const nextFuelType = input.fuelType ?? existing.fuelType;
    const needsRecheck =
      env.LISTING_REVIEW_REQUIRED &&
      (existing.listingStatus === 'LIVE' || existing.listingStatus === 'PAUSED') &&
      ((input.seats !== undefined && input.seats !== existing.seats) ||
        (input.transmission !== undefined && input.transmission !== existing.transmission));

    const nextStatus: ListingStatus = needsRecheck ? 'PENDING_REVIEW' : existing.listingStatus;

    const updateRes = await tx.vehicle.updateMany({
      where: { id: vehicleId, version: input.version },
      data: {
        ...(input.branchId !== undefined ? { branchId: input.branchId } : {}),
        ...(input.make !== undefined ? { make: input.make } : {}),
        ...(input.model !== undefined ? { model: input.model } : {}),
        ...(input.variant !== undefined ? { variant: input.variant } : {}),
        ...(input.year !== undefined ? { year: input.year } : {}),
        ...(normalizedPlate !== undefined ? { registrationNumber: normalizedPlate } : {}),
        ...(input.color !== undefined ? { color: input.color } : {}),
        ...(input.bodyCategory !== undefined ? { bodyCategory: input.bodyCategory } : {}),
        ...(input.transmission !== undefined ? { transmission: input.transmission } : {}),
        ...(input.fuelType !== undefined
          ? {
              fuelType: input.fuelType,
              efficiencyUnit: efficiencyUnitForFuel(input.fuelType),
            }
          : {}),
        ...(input.seats !== undefined ? { seats: input.seats } : {}),
        ...(input.luggageBags !== undefined ? { luggageBags: input.luggageBags } : {}),
        ...(input.efficiencyValue !== undefined ? { efficiencyValue: input.efficiencyValue } : {}),
        ...(input.batteryKwh !== undefined
          ? { batteryKwh: nextFuelType === 'ELECTRIC' ? input.batteryKwh : null }
          : nextFuelType !== 'ELECTRIC' && input.fuelType !== undefined
            ? { batteryKwh: null }
            : {}),
        ...(input.odometerKm !== undefined ? { odometerKm: input.odometerKm } : {}),
        ...(input.insuranceValidUntil !== undefined
          ? { insuranceValidUntil: input.insuranceValidUntil }
          : {}),
        ...(input.pucValidUntil !== undefined ? { pucValidUntil: input.pucValidUntil } : {}),
        ...(input.dailyRatePaise !== undefined ? { dailyRatePaise: input.dailyRatePaise } : {}),
        ...(input.securityDepositPaise !== undefined
          ? { securityDepositPaise: input.securityDepositPaise }
          : {}),
        ...(input.kmLimitPerDay !== undefined ? { kmLimitPerDay: input.kmLimitPerDay } : {}),
        ...(input.extraKmRatePaise !== undefined
          ? { extraKmRatePaise: input.extraKmRatePaise }
          : {}),
        ...(input.minRentalDays !== undefined ? { minRentalDays: input.minRentalDays } : {}),
        ...(input.maxRentalDays !== undefined ? { maxRentalDays: input.maxRentalDays } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.features !== undefined ? { features: input.features } : {}),
        ...(needsRecheck ? { listingStatus: nextStatus } : {}),
        version: { increment: 1 },
      },
    });

    if (updateRes.count === 0) {
      throw new AppError(
        'This car was changed in another tab. Reload to continue.',
        409,
        'VERSION_CONFLICT',
      );
    }

    if (needsRecheck) {
      await tx.vehicleStatusEvent.create({
        data: {
          vehicleId,
          fromStatus: existing.listingStatus,
          toStatus: 'PENDING_REVIEW',
          actorId: userId,
          actorRole: 'OWNER',
          reason: 'Seating or transmission updated; verification re-check triggered.',
        },
      });
    }

    return tx.vehicle.findUniqueOrThrow({
      where: { id: vehicleId },
      include: vehicleDetailInclude,
    });
  });

  return serializeOwnerVehicle(updatedVehicle);
}

export async function submitOwnerVehicle(businessId: string, userId: string, vehicleId: string) {
  const now = new Date();
  const targetStatus = getSubmitTargetStatus(env.LISTING_REVIEW_REQUIRED);

  const submitted = await prisma.$transaction(async (tx) => {
    const business = await tx.ownerBusiness.findUnique({
      where: { id: businessId },
      select: { status: true },
    });
    if (!business || business.status !== 'APPROVED') {
      throw new AppError(
        'Your business application must be approved by an administrator before submitting a listing.',
        403,
        'OWNER_NOT_APPROVED',
      );
    }

    const existing = await tx.vehicle.findFirst({
      where: { id: vehicleId, businessId },
      include: vehicleDetailInclude,
    });
    if (!existing) {
      throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
    }

    // Safe idempotent submit if already at target status
    if (existing.listingStatus === targetStatus) {
      return existing;
    }

    if (
      !canTransition(existing.listingStatus, targetStatus, 'OWNER', {
        listingReviewRequired: env.LISTING_REVIEW_REQUIRED,
      })
    ) {
      throw new AppError(
        `Cannot submit listing from ${existing.listingStatus} status.`,
        409,
        'INVALID_STATUS_TRANSITION',
      );
    }

    const missing = buildMissingChecklist(existing, now);
    if (missing.length > 0) {
      throw new AppError(
        'Complete all required vehicle details, valid dates, and four photos before submitting.',
        422,
        'LISTING_INCOMPLETE',
        { missing },
      );
    }

    const updated = await tx.vehicle.update({
      where: { id: vehicleId },
      data: {
        listingStatus: targetStatus,
        rejectionReason: null,
        publishedAt: targetStatus === 'LIVE' ? (existing.publishedAt ?? now) : existing.publishedAt,
        version: { increment: 1 },
      },
      include: vehicleDetailInclude,
    });

    await tx.vehicleStatusEvent.create({
      data: {
        vehicleId,
        fromStatus: existing.listingStatus,
        toStatus: targetStatus,
        actorId: userId,
        actorRole: 'OWNER',
      },
    });

    return updated;
  });

  return serializeOwnerVehicle(submitted);
}

async function transitionOwnerListingStatus(
  businessId: string,
  userId: string,
  vehicleId: string,
  targetStatus: 'PAUSED' | 'LIVE' | 'ARCHIVED',
) {
  if (targetStatus === 'ARCHIVED') {
    const activeBooking = await hasActiveBookings(vehicleId);
    if (activeBooking) {
      throw new AppError(
        'Cannot delete a listing while it has upcoming or active bookings.',
        409,
        'ACTIVE_BOOKINGS_EXIST',
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.vehicle.findFirst({
      where: { id: vehicleId, businessId },
      select: { id: true, listingStatus: true },
    });

    if (!existing) {
      throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
    }

    if (!canTransition(existing.listingStatus, targetStatus, 'OWNER')) {
      throw new AppError(
        `Cannot transition vehicle from ${existing.listingStatus} to ${targetStatus}.`,
        409,
        'INVALID_STATUS_TRANSITION',
      );
    }

    const next = await tx.vehicle.update({
      where: { id: vehicleId },
      data: {
        listingStatus: targetStatus,
        version: { increment: 1 },
      },
      include: vehicleDetailInclude,
    });

    await tx.vehicleStatusEvent.create({
      data: {
        vehicleId,
        fromStatus: existing.listingStatus,
        toStatus: targetStatus,
        actorId: userId,
        actorRole: 'OWNER',
      },
    });

    return next;
  });

  return serializeOwnerVehicle(updated);
}

export function pauseOwnerVehicle(businessId: string, userId: string, vehicleId: string) {
  return transitionOwnerListingStatus(businessId, userId, vehicleId, 'PAUSED');
}

export function resumeOwnerVehicle(businessId: string, userId: string, vehicleId: string) {
  return transitionOwnerListingStatus(businessId, userId, vehicleId, 'LIVE');
}

export function archiveOwnerVehicle(businessId: string, userId: string, vehicleId: string) {
  return transitionOwnerListingStatus(businessId, userId, vehicleId, 'ARCHIVED');
}

function validateFlatDiscountAgainstRate(
  type: 'PERCENT' | 'FLAT',
  value: number,
  dailyRatePaise: number | null,
  label: string,
): void {
  if (type === 'FLAT') {
    if (dailyRatePaise === null || dailyRatePaise <= 0) {
      throw new AppError(
        'Set a valid daily rate before creating a flat rupee discount.',
        422,
        'DAILY_RATE_REQUIRED',
      );
    }
    const maxFlat = Math.floor(dailyRatePaise * DISCOUNT_BOUNDS.maxFlatFractionOfDailyRate);
    if (value > maxFlat) {
      throw new AppError(
        `Discount "${label}" cannot exceed 50% of the daily rental rate.`,
        422,
        'DISCOUNT_EXCEEDS_LIMIT',
      );
    }
  }
}

export async function listVehicleDiscounts(businessId: string, vehicleId: string) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, businessId },
    select: {
      id: true,
      discounts: { orderBy: { createdAt: 'asc' } },
    },
  });
  if (!vehicle) {
    throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
  }
  return vehicle.discounts;
}

export async function createVehicleDiscount(
  businessId: string,
  vehicleId: string,
  input: CreateDiscountInput,
): Promise<VehicleDiscount> {
  return prisma.$transaction(async (tx) => {
    const vehicle = await tx.vehicle.findFirst({
      where: { id: vehicleId, businessId },
      select: {
        id: true,
        dailyRatePaise: true,
        listingStatus: true,
      },
    });
    if (!vehicle) {
      throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
    }
    if (vehicle.listingStatus === 'ARCHIVED' || vehicle.listingStatus === 'SUSPENDED') {
      throw new AppError(
        `Cannot modify discounts while listing is ${vehicle.listingStatus}.`,
        409,
        'INVALID_STATUS_TRANSITION',
      );
    }

    validateFlatDiscountAgainstRate(input.type, input.value, vehicle.dailyRatePaise, input.label);

    if (input.isActive) {
      const activeCount = await tx.vehicleDiscount.count({
        where: { vehicleId, isActive: true },
      });
      if (activeCount >= MAX_ACTIVE_DISCOUNTS_PER_VEHICLE) {
        throw new AppError(
          `Maximum of ${MAX_ACTIVE_DISCOUNTS_PER_VEHICLE} active discount rules allowed per car.`,
          409,
          'MAX_DISCOUNTS_EXCEEDED',
        );
      }
    }

    return tx.vehicleDiscount.create({
      data: {
        vehicleId,
        label: input.label,
        type: input.type,
        value: input.value,
        minRentalDays: input.minRentalDays,
        startsAt: input.startsAt ?? null,
        endsAt: input.endsAt ?? null,
        isActive: input.isActive,
      },
    });
  });
}

export async function updateVehicleDiscount(
  businessId: string,
  vehicleId: string,
  discountId: string,
  input: UpdateDiscountInput,
): Promise<VehicleDiscount> {
  return prisma.$transaction(async (tx) => {
    const vehicle = await tx.vehicle.findFirst({
      where: { id: vehicleId, businessId },
      select: {
        id: true,
        dailyRatePaise: true,
        listingStatus: true,
      },
    });
    if (!vehicle) {
      throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
    }
    if (vehicle.listingStatus === 'ARCHIVED' || vehicle.listingStatus === 'SUSPENDED') {
      throw new AppError(
        `Cannot modify discounts while listing is ${vehicle.listingStatus}.`,
        409,
        'INVALID_STATUS_TRANSITION',
      );
    }

    const existing = await tx.vehicleDiscount.findFirst({
      where: { id: discountId, vehicleId },
    });
    if (!existing) {
      throw new AppError('Discount rule not found', 404, 'NOT_FOUND');
    }

    const nextType = input.type ?? existing.type;
    const nextValue = input.value ?? existing.value;
    const nextLabel = input.label ?? existing.label;
    const nextStartsAt = input.startsAt !== undefined ? input.startsAt : existing.startsAt;
    const nextEndsAt = input.endsAt !== undefined ? input.endsAt : existing.endsAt;
    const nextIsActive = input.isActive ?? existing.isActive;

    if (
      nextType === 'PERCENT' &&
      (nextValue < DISCOUNT_BOUNDS.minPercent || nextValue > DISCOUNT_BOUNDS.maxPercent)
    ) {
      throw new AppError(
        `Percent discount must be between ${DISCOUNT_BOUNDS.minPercent}% and ${DISCOUNT_BOUNDS.maxPercent}%.`,
        400,
        'VALIDATION_ERROR',
      );
    }
    if (nextStartsAt && nextEndsAt && nextEndsAt.getTime() <= nextStartsAt.getTime()) {
      throw new AppError('Discount end date must be after start date.', 400, 'VALIDATION_ERROR');
    }

    validateFlatDiscountAgainstRate(nextType, nextValue, vehicle.dailyRatePaise, nextLabel);

    if (!existing.isActive && nextIsActive) {
      const activeCount = await tx.vehicleDiscount.count({
        where: { vehicleId, isActive: true },
      });
      if (activeCount >= MAX_ACTIVE_DISCOUNTS_PER_VEHICLE) {
        throw new AppError(
          `Maximum of ${MAX_ACTIVE_DISCOUNTS_PER_VEHICLE} active discount rules allowed per car.`,
          409,
          'MAX_DISCOUNTS_EXCEEDED',
        );
      }
    }

    return tx.vehicleDiscount.update({
      where: { id: discountId },
      data: {
        label: nextLabel,
        type: nextType,
        value: nextValue,
        minRentalDays: input.minRentalDays ?? existing.minRentalDays,
        startsAt: nextStartsAt,
        endsAt: nextEndsAt,
        isActive: nextIsActive,
      },
    });
  });
}

export async function deleteVehicleDiscount(
  businessId: string,
  vehicleId: string,
  discountId: string,
) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, businessId },
    select: { id: true, listingStatus: true },
  });
  if (!vehicle) {
    throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
  }
  if (vehicle.listingStatus === 'ARCHIVED' || vehicle.listingStatus === 'SUSPENDED') {
    throw new AppError(
      `Cannot remove discounts while listing is ${vehicle.listingStatus}.`,
      409,
      'INVALID_STATUS_TRANSITION',
    );
  }

  const deleted = await prisma.vehicleDiscount.deleteMany({
    where: { id: discountId, vehicleId },
  });
  if (deleted.count === 0) {
    throw new AppError('Discount rule not found', 404, 'NOT_FOUND');
  }

  return { deleted: true };
}

export async function previewVehiclePrice(businessId: string, vehicleId: string, days: number) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, businessId },
    select: {
      dailyRatePaise: true,
      securityDepositPaise: true,
      discounts: { orderBy: { createdAt: 'asc' } },
    },
  });
  if (!vehicle) {
    throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
  }
  if (vehicle.dailyRatePaise === null || vehicle.dailyRatePaise <= 0) {
    throw new AppError(
      'Set a daily rate before previewing rental pricing.',
      422,
      'DAILY_RATE_REQUIRED',
    );
  }

  const now = new Date();
  const pricingVehicle = {
    dailyRatePaise: vehicle.dailyRatePaise,
    securityDepositPaise: vehicle.securityDepositPaise,
  };

  return {
    breakdown: computeRentalPrice(pricingVehicle, vehicle.discounts, days, now),
    presets: {
      1: computeRentalPrice(pricingVehicle, vehicle.discounts, 1, now),
      3: computeRentalPrice(pricingVehicle, vehicle.discounts, 3, now),
      7: computeRentalPrice(pricingVehicle, vehicle.discounts, 7, now),
    },
  };
}

export async function listOwnerBranches(businessId: string) {
  return prisma.branch.findMany({
    where: {
      isActive: true,
      OR: [{ businessId }, { businessId: null }],
    },
    orderBy: [{ businessId: 'desc' }, { city: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      businessId: true,
      name: true,
      address: true,
      area: true,
      city: true,
      state: true,
      postalCode: true,
      phone: true,
      email: true,
      openingTime: true,
      closingTime: true,
    },
  });
}

export async function createOwnerBranch(businessId: string, input: CreateOwnerBranchInput) {
  return prisma.branch.create({
    data: {
      businessId,
      name: input.name,
      address: input.address,
      area: input.area ?? null,
      city: input.city,
      state: input.state,
      postalCode: input.postalCode,
      phone: input.phone,
      email: input.email,
      openingTime: input.openingTime,
      closingTime: input.closingTime,
    },
    select: {
      id: true,
      businessId: true,
      name: true,
      address: true,
      area: true,
      city: true,
      state: true,
      postalCode: true,
      phone: true,
      email: true,
      openingTime: true,
      closingTime: true,
    },
  });
}
