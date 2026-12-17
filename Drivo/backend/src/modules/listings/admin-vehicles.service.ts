import type { ListingStatus, Prisma, SecurityEventType } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/appError';
import { type RequestMeta, truncateUserAgent } from '../auth/session.service';
import type { AdminVehiclesQuery } from './listing.schemas';
import { serializeAdminVehicle, vehicleDetailInclude } from './listing.serializers';
import { maskRegistrationNumber } from './registration';
import { canTransition } from './status-machine';

const ALL_LISTING_STATUSES: readonly ListingStatus[] = [
  'DRAFT',
  'PENDING_REVIEW',
  'LIVE',
  'PAUSED',
  'REJECTED',
  'SUSPENDED',
  'ARCHIVED',
];

export async function listAdminVehicles(query: AdminVehiclesQuery) {
  const skip = (query.page - 1) * query.limit;
  const search = query.search?.trim();

  const where: Prisma.VehicleWhereInput = {
    businessId: { not: null },
    ...(query.status ? { listingStatus: query.status } : {}),
    ...(search
      ? {
          OR: [
            { make: { contains: search, mode: 'insensitive' } },
            { model: { contains: search, mode: 'insensitive' } },
            { registrationNumber: { contains: search.toUpperCase(), mode: 'insensitive' } },
            { business: { businessName: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [rows, total, groupedCounts] = await Promise.all([
    prisma.vehicle.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ updatedAt: 'asc' }, { createdAt: 'asc' }],
      include: vehicleDetailInclude,
    }),
    prisma.vehicle.count({ where }),
    prisma.vehicle.groupBy({
      by: ['listingStatus'],
      where: { businessId: { not: null } },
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
    items: rows.map(serializeAdminVehicle),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
    counts,
  };
}

export async function getAdminVehicleById(vehicleId: string) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, businessId: { not: null } },
    include: vehicleDetailInclude,
  });

  if (!vehicle) {
    throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
  }

  return serializeAdminVehicle(vehicle);
}

interface ModerationTransitionParams {
  adminUserId: string;
  vehicleId: string;
  targetStatus: ListingStatus;
  securityEventType: SecurityEventType;
  expectedVersion?: number;
  reason?: string | null;
  clearRejectionReason?: boolean;
  setPublishedAtIfMissing?: boolean;
  meta: RequestMeta;
}

async function applyAdminModerationTransition(params: ModerationTransitionParams) {
  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.vehicle.findFirst({
      where: { id: params.vehicleId, businessId: { not: null } },
      select: {
        id: true,
        listingStatus: true,
        publishedAt: true,
        registrationNumber: true,
        version: true,
        business: { select: { userId: true } },
      },
    });

    if (!existing) {
      throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
    }

    if (!canTransition(existing.listingStatus, params.targetStatus, 'ADMIN')) {
      throw new AppError(
        `Cannot transition vehicle from ${existing.listingStatus} to ${params.targetStatus}.`,
        409,
        'INVALID_STATUS_TRANSITION',
      );
    }

    if (params.expectedVersion !== undefined && existing.version !== params.expectedVersion) {
      throw new AppError(
        'This vehicle was updated by the owner or another admin. Reload before moderating.',
        409,
        'VERSION_CONFLICT',
      );
    }

    const versionWhere =
      params.expectedVersion !== undefined ? { version: params.expectedVersion } : {};

    const updateRes = await tx.vehicle.updateMany({
      where: {
        id: params.vehicleId,
        listingStatus: existing.listingStatus,
        ...versionWhere,
      },
      data: {
        listingStatus: params.targetStatus,
        ...(params.clearRejectionReason ? { rejectionReason: null } : {}),
        ...(params.reason !== undefined && !params.clearRejectionReason
          ? { rejectionReason: params.reason }
          : {}),
        ...(params.setPublishedAtIfMissing ? { publishedAt: existing.publishedAt ?? now } : {}),
        version: { increment: 1 },
      },
    });

    if (updateRes.count === 0) {
      throw new AppError(
        'This vehicle was modified concurrently. Reload and try again.',
        409,
        'VERSION_CONFLICT',
      );
    }

    await tx.vehicleStatusEvent.create({
      data: {
        vehicleId: params.vehicleId,
        fromStatus: existing.listingStatus,
        toStatus: params.targetStatus,
        actorId: params.adminUserId,
        actorRole: 'ADMIN',
        reason: params.reason ?? null,
      },
    });

    if (existing.business?.userId) {
      await tx.securityEvent.create({
        data: {
          userId: existing.business.userId,
          type: params.securityEventType,
          ipAddress: params.meta.ipAddress ?? null,
          userAgent: truncateUserAgent(params.meta.userAgent),
          metadata: {
            actorId: params.adminUserId,
            vehicleId: params.vehicleId,
            fromStatus: existing.listingStatus,
            toStatus: params.targetStatus,
            ...(existing.registrationNumber
              ? { registrationNumberMasked: maskRegistrationNumber(existing.registrationNumber) }
              : {}),
            ...(params.reason ? { reason: params.reason } : {}),
          },
        },
      });
    }

    return tx.vehicle.findUniqueOrThrow({
      where: { id: params.vehicleId },
      include: vehicleDetailInclude,
    });
  });

  return serializeAdminVehicle(updated);
}

export function approveAdminVehicle(
  adminUserId: string,
  vehicleId: string,
  expectedVersion: number,
  meta: RequestMeta,
) {
  return applyAdminModerationTransition({
    adminUserId,
    vehicleId,
    targetStatus: 'LIVE',
    securityEventType: 'VEHICLE_APPROVED',
    expectedVersion,
    clearRejectionReason: true,
    setPublishedAtIfMissing: true,
    meta,
  });
}

export function rejectAdminVehicle(
  adminUserId: string,
  vehicleId: string,
  reason: string,
  expectedVersion: number,
  meta: RequestMeta,
) {
  return applyAdminModerationTransition({
    adminUserId,
    vehicleId,
    targetStatus: 'REJECTED',
    securityEventType: 'VEHICLE_REJECTED',
    expectedVersion,
    reason,
    meta,
  });
}

export function takedownAdminVehicle(
  adminUserId: string,
  vehicleId: string,
  reason: string,
  meta: RequestMeta,
) {
  return applyAdminModerationTransition({
    adminUserId,
    vehicleId,
    targetStatus: 'SUSPENDED',
    securityEventType: 'VEHICLE_TAKEDOWN',
    reason,
    meta,
  });
}

export function reinstateAdminVehicle(
  adminUserId: string,
  vehicleId: string,
  reason: string | undefined,
  meta: RequestMeta,
) {
  return applyAdminModerationTransition({
    adminUserId,
    vehicleId,
    targetStatus: 'PAUSED',
    securityEventType: 'VEHICLE_REINSTATED',
    reason: reason ?? null,
    clearRejectionReason: true,
    meta,
  });
}
