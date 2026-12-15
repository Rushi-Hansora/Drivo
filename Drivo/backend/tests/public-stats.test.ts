import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const dotenv = require('dotenv') as typeof import('dotenv');
  dotenv.config();
  if (process.env.TEST_DATABASE_URL) {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  }
});

import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { hashPassword } from '../src/modules/auth/password.service';
import { resetPublicRateLimiters } from '../src/modules/public/public.routes';
import { publicStatsDataSchema } from '../src/modules/public/public.schemas';
import { clearPublicStatsCache } from '../src/modules/public/public.service';

describe('Public Landing Stats API (/api/v1/public/stats)', () => {
  const app = createApp();

  beforeAll(async () => {
    if (!env.DATABASE_URL.includes('test') && process.env.CI !== 'true') {
      throw new Error(`Refusing destructive cleanup on non-test DB: ${env.DATABASE_URL}`);
    }
    await prisma.$connect();
  });

  beforeEach(async () => {
    clearPublicStatsCache();
    resetPublicRateLimiters();
    await prisma.booking.deleteMany();
    await prisma.vehicle.deleteMany();
    await prisma.vehicleCategory.deleteMany();
    await prisma.branch.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.ownerReviewEvent.deleteMany();
    await prisma.ownerBusiness.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns schema-valid aggregate counts with zero PII and proper Cache-Control headers', async () => {
    const res = await request(app).get('/api/v1/public/stats');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe(
      'public, max-age=30, s-maxage=60, stale-while-revalidate=120',
    );

    const parsed = publicStatsDataSchema.safeParse(res.body.data);
    expect(parsed.success).toBe(true);
    expect(Object.keys(res.body.data).sort()).toEqual([
      'cities',
      'completedTrips',
      'generatedAt',
      'owners',
      'vehicles',
    ]);
  });

  it('excludes unapproved/suspended owners, non-AVAILABLE vehicles, inactive branches, and deduplicates cities case-insensitively', async () => {
    const passwordHash = await hashPassword('StrongPassword2026!');

    const approvedOwnerUser = await prisma.user.create({
      data: {
        fullName: 'Approved Owner',
        email: 'approved-stats@drivo.test',
        passwordHash,
        role: 'OWNER',
        status: 'ACTIVE',
        isActive: true,
        emailVerifiedAt: new Date(),
      },
    });
    const pendingOwnerUser = await prisma.user.create({
      data: {
        fullName: 'Pending Owner',
        email: 'pending-stats@drivo.test',
        passwordHash,
        role: 'OWNER',
        status: 'ACTIVE',
        isActive: true,
        emailVerifiedAt: new Date(),
      },
    });
    const customerUser = await prisma.user.create({
      data: {
        fullName: 'Customer Stats',
        email: 'customer-stats@drivo.test',
        passwordHash,
        role: 'CUSTOMER',
        status: 'ACTIVE',
        isActive: true,
        emailVerifiedAt: new Date(),
      },
    });

    const approvedBiz = await prisma.ownerBusiness.create({
      data: {
        userId: approvedOwnerUser.id,
        businessName: 'Approved Rentals',
        businessAddress: '10 CG Road, Ahmedabad',
        phone: '+91 9876543210',
        status: 'APPROVED',
      },
    });
    await prisma.ownerBusiness.create({
      data: {
        userId: pendingOwnerUser.id,
        businessName: 'Pending Rentals',
        businessAddress: '20 SG Highway, Surat',
        phone: '+91 9876543211',
        status: 'PENDING',
      },
    });

    const branchA = await prisma.branch.create({
      data: {
        name: 'Navrangpura Hub',
        address: '12 CG Road',
        city: 'Ahmedabad',
        state: 'GJ',
        postalCode: '380009',
        phone: '+91 7900001111',
        email: 'ahm1@drivo.test',
        openingTime: '08:00',
        closingTime: '22:00',
        isActive: true,
      },
    });
    const branchB = await prisma.branch.create({
      data: {
        name: 'Airport Hub',
        address: '45 Airport Road',
        city: ' ahmedabad ',
        state: 'GJ',
        postalCode: '380003',
        phone: '+91 7900002222',
        email: 'ahm2@drivo.test',
        openingTime: '08:00',
        closingTime: '22:00',
        isActive: true,
      },
    });
    await prisma.branch.create({
      data: {
        name: 'Closed Hub',
        address: '99 Closed Road',
        city: 'Vadodara',
        state: 'GJ',
        postalCode: '390001',
        phone: '+91 2650000000',
        email: 'vad@drivo.test',
        openingTime: '08:00',
        closingTime: '22:00',
        isActive: false,
      },
    });

    const category = await prisma.vehicleCategory.create({
      data: {
        name: 'Compact Stats',
        baseDailyRate: 1800,
        depositAmount: 3000,
      },
    });

    const availableCar = await prisma.vehicle.create({
      data: {
        branchId: branchA.id,
        categoryId: category.id,
        make: 'Maruti',
        model: 'Swift',
        year: 2024,
        licensePlate: 'GJ01DR1001',
        vin: 'VINSTATSAVAIL10001',
        transmission: 'MANUAL',
        fuelType: 'PETROL',
        seats: 5,
        status: 'AVAILABLE',
      },
    });
    await prisma.vehicle.create({
      data: {
        branchId: branchB.id,
        categoryId: category.id,
        make: 'Hyundai',
        model: 'i20',
        year: 2024,
        licensePlate: 'GJ01DR1002',
        vin: 'VINSTATSMAINT10002',
        transmission: 'AUTOMATIC',
        fuelType: 'PETROL',
        seats: 5,
        status: 'MAINTENANCE',
      },
    });

    const now = new Date();
    const later = new Date(now.getTime() + 86_400_000);
    await prisma.booking.createMany({
      data: [
        {
          bookingCode: 'DRV-DONE-1',
          customerId: customerUser.id,
          vehicleId: availableCar.id,
          pickupBranchId: branchA.id,
          returnBranchId: branchA.id,
          pickupAt: now,
          returnAt: later,
          status: 'COMPLETED',
          baseAmount: 1800,
          totalAmount: 1800,
          depositAmount: 3000,
        },
        {
          bookingCode: 'DRV-CONF-2',
          customerId: customerUser.id,
          vehicleId: availableCar.id,
          pickupBranchId: branchA.id,
          returnBranchId: branchA.id,
          pickupAt: now,
          returnAt: later,
          status: 'CONFIRMED',
          baseAmount: 1800,
          totalAmount: 1800,
          depositAmount: 3000,
        },
      ],
    });

    const firstStats = await request(app).get('/api/v1/public/stats');
    expect(firstStats.status).toBe(200);
    expect(firstStats.body.data).toMatchObject({
      vehicles: 1,
      owners: 1,
      cities: 1,
      completedTrips: 1,
    });
    expect(JSON.stringify(firstStats.body)).not.toContain('approved-stats@drivo.test');
    expect(JSON.stringify(firstStats.body)).not.toContain(approvedBiz.id);

    // Suspending the approved owner removes them once cache expires/clears
    await prisma.user.update({
      where: { id: approvedOwnerUser.id },
      data: { status: 'SUSPENDED', isActive: false },
    });
    clearPublicStatsCache();

    const afterSuspend = await request(app).get('/api/v1/public/stats');
    expect(afterSuspend.status).toBe(200);
    expect(afterSuspend.body.data.owners).toBe(0);
  });

  it('enforces 120 requests/minute/IP rate limit and returns 429 RATE_LIMITED with Retry-After on request 121', async () => {
    for (let i = 0; i < 120; i += 1) {
      const okRes = await request(app).get('/api/v1/public/stats');
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await request(app).get('/api/v1/public/stats');
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.error.code).toBe('RATE_LIMITED');
    expect(blockedRes.headers['retry-after']).toBeDefined();
  });
});
