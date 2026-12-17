import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/appError';
import type { PublicVehiclesQuery } from './listing.schemas';
import { publicVehicleInclude, serializePublicVehicle } from './listing.serializers';

function buildOrderBy(sort: PublicVehiclesQuery['sort']): Prisma.VehicleOrderByWithRelationInput[] {
  switch (sort) {
    case 'price_asc':
      return [{ dailyRatePaise: 'asc' }, { publishedAt: 'desc' }, { createdAt: 'desc' }];
    case 'price_desc':
      return [{ dailyRatePaise: 'desc' }, { publishedAt: 'desc' }, { createdAt: 'desc' }];
    case 'newest':
    default:
      return [{ publishedAt: 'desc' }, { createdAt: 'desc' }];
  }
}

export async function listPublicVehicles(query: PublicVehiclesQuery) {
  const limit = Math.min(24, query.limit);
  const skip = (query.page - 1) * limit;
  const search = query.search?.trim();
  const city = query.city?.trim();

  const where: Prisma.VehicleWhereInput = {
    listingStatus: 'LIVE',
    business: {
      is: {
        status: 'APPROVED',
      },
    },
    dailyRatePaise: {
      ...(query.minPricePaise !== undefined ? { gte: query.minPricePaise } : {}),
      ...(query.maxPricePaise !== undefined ? { lte: query.maxPricePaise } : {}),
      not: null,
    },
    ...(city ? { branch: { is: { city: { equals: city, mode: 'insensitive' } } } } : {}),
    ...(query.fuel ? { fuelType: query.fuel } : {}),
    ...(query.transmission ? { transmission: query.transmission } : {}),
    ...(query.seats !== undefined ? { seats: { gte: query.seats } } : {}),
    ...(query.category ? { bodyCategory: query.category } : {}),
    ...(search
      ? {
          OR: [
            { make: { contains: search, mode: 'insensitive' } },
            { model: { contains: search, mode: 'insensitive' } },
            { variant: { contains: search, mode: 'insensitive' } },
            { branch: { city: { contains: search, mode: 'insensitive' } } },
            { branch: { area: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const now = new Date();
  const [rows, total] = await Promise.all([
    prisma.vehicle.findMany({
      where,
      skip,
      take: limit,
      orderBy: buildOrderBy(query.sort),
      include: publicVehicleInclude,
    }),
    prisma.vehicle.count({ where }),
  ]);

  return {
    items: rows.map((row) => serializePublicVehicle(row, now)),
    pagination: {
      page: query.page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getPublicVehicleById(vehicleId: string) {
  const vehicle = await prisma.vehicle.findFirst({
    where: {
      id: vehicleId,
      listingStatus: 'LIVE',
      business: {
        is: {
          status: 'APPROVED',
        },
      },
    },
    include: publicVehicleInclude,
  });

  if (!vehicle) {
    throw new AppError('Vehicle not found', 404, 'NOT_FOUND');
  }

  return serializePublicVehicle(vehicle, new Date());
}
