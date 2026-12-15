import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { type PublicStatsData, publicStatsDataSchema } from './public.schemas';

const PUBLIC_STATS_TTL_MS = 30_000;

interface CachedPublicStats {
  data: PublicStatsData;
  expiresAt: number;
}

// Single-instance in-memory cache (multi-instance deployments should back this with Redis)
let cachedStats: CachedPublicStats | null = null;

export function clearPublicStatsCache(): void {
  cachedStats = null;
}

/**
 * Shared Prisma filter for vehicles eligible for public listing & landing counts.
 */
export function publicVehicleWhere(): Prisma.VehicleWhereInput {
  return {
    status: 'AVAILABLE',
    branch: {
      isActive: true,
    },
  };
}

export async function getPublicStats(): Promise<PublicStatsData> {
  const now = Date.now();
  if (cachedStats && now < cachedStats.expiresAt) {
    return cachedStats.data;
  }

  const [vehicles, owners, activeBranches, completedTrips] = await Promise.all([
    prisma.vehicle.count({ where: publicVehicleWhere() }),
    prisma.ownerBusiness.count({
      where: {
        status: 'APPROVED',
        user: {
          status: 'ACTIVE',
          isActive: true,
        },
      },
    }),
    prisma.branch.findMany({
      where: { isActive: true },
      select: { city: true },
    }),
    prisma.booking.count({
      where: { status: 'COMPLETED' },
    }),
  ]);

  const distinctCities = new Set(
    activeBranches.map((b) => b.city.trim().toLowerCase()).filter((city) => city.length > 0),
  );

  const data = publicStatsDataSchema.parse({
    vehicles,
    owners,
    cities: distinctCities.size,
    completedTrips,
    generatedAt: new Date(now).toISOString(),
  });

  cachedStats = {
    data,
    expiresAt: now + PUBLIC_STATS_TTL_MS,
  };

  return data;
}
