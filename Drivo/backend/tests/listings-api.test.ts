import type { Prisma } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mailMocks = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const dotenv = require('dotenv') as typeof import('dotenv');
  dotenv.config();
  if (process.env.TEST_DATABASE_URL) {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  }

  return {
    sendVerificationEmail: vi.fn().mockResolvedValue(undefined),
    sendExistingEmailRegistrationNotice: vi.fn().mockResolvedValue(undefined),
    sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
    sendPasswordChangedEmail: vi.fn().mockResolvedValue(undefined),
    sendPasswordResetConfirmationEmail: vi.fn().mockResolvedValue(undefined),
    sendStaffInviteEmail: vi.fn().mockResolvedValue(undefined),
    sendSuspiciousActivityEmail: vi.fn().mockResolvedValue(undefined),
    sendAdminNewOwnerEmail: vi.fn().mockResolvedValue(undefined),
    sendAdminOwnerResubmittedEmail: vi.fn().mockResolvedValue(undefined),
    sendOwnerChangesRequestedEmail: vi.fn().mockResolvedValue(undefined),
    sendOwnerApprovedEmail: vi.fn().mockResolvedValue(undefined),
    sendOwnerRejectedEmail: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock('../src/modules/mail/mail.service', () => mailMocks);

import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { hashPassword } from '../src/modules/auth/password.service';
import { resetAuthRateLimiters } from '../src/modules/auth/rate-limiters';
import { resetListingRateLimiters } from '../src/modules/listings/listing.rate-limiters';

const ORIGIN = 'http://localhost:3001';
const VALID_PASSWORD = 'ValidStrongPassword2026!';

describe('Listings API (Phase O2)', () => {
  const app = createApp();
  const originalReviewFlag = env.LISTING_REVIEW_REQUIRED;

  async function cleanDatabase() {
    await prisma.vehicleStatusEvent.deleteMany();
    await prisma.vehicleDiscount.deleteMany();
    await prisma.vehiclePhoto.deleteMany();
    await prisma.vehicleImage.deleteMany();
    await prisma.vehicle.deleteMany();
    await prisma.branch.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.ownerReviewEvent.deleteMany();
    await prisma.ownerBusiness.deleteMany();
    await prisma.securityEvent.deleteMany();
    await prisma.verificationToken.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  }

  beforeAll(async () => {
    if (!env.DATABASE_URL.includes('test') && process.env.CI !== 'true') {
      throw new Error(`Refusing destructive cleanup on non-test DB: ${env.DATABASE_URL}`);
    }
    await prisma.$connect();
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    resetAuthRateLimiters();
    resetListingRateLimiters();
    env.LISTING_REVIEW_REQUIRED = false;
    await cleanDatabase();
  });

  afterAll(async () => {
    env.LISTING_REVIEW_REQUIRED = originalReviewFlag;
    await cleanDatabase();
    await prisma.$disconnect();
  });

  async function createAccount(params: {
    email: string;
    role: 'CUSTOMER' | 'OWNER' | 'ADMIN';
    fullName?: string;
    businessStatus?: 'PENDING' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
    businessName?: string;
  }) {
    const passwordHash = await hashPassword(VALID_PASSWORD);
    const user = await prisma.user.create({
      data: {
        email: params.email,
        fullName: params.fullName ?? 'Test Account',
        passwordHash,
        role: params.role,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });

    const business =
      params.role === 'OWNER'
        ? await prisma.ownerBusiness.create({
            data: {
              userId: user.id,
              businessName: params.businessName ?? `${params.email} Fleet`,
              businessAddress: '45 SG Highway, Ahmedabad',
              phone: '+91 9876543210',
              status: params.businessStatus ?? 'APPROVED',
            },
          })
        : null;

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: params.email, password: VALID_PASSWORD });
    expect(loginRes.status).toBe(200);

    return {
      user,
      business,
      token: loginRes.body.accessToken as string,
    };
  }

  async function attachFourPlaceholderPhotos(vehicleId: string) {
    const slots = ['FRONT', 'REAR', 'SIDE', 'INTERIOR'] as const;
    for (const slot of slots) {
      await prisma.vehiclePhoto.create({
        data: {
          vehicleId,
          slot,
          storageKey: `vehicles/${vehicleId}/${slot.toLowerCase()}`,
          variants: {
            480: {
              url: `/media/vehicles/${vehicleId}/${slot.toLowerCase()}-480.webp`,
              width: 480,
              height: 320,
              bytes: 12000,
            },
            960: {
              url: `/media/vehicles/${vehicleId}/${slot.toLowerCase()}-960.webp`,
              width: 960,
              height: 640,
              bytes: 28000,
            },
            1600: {
              url: `/media/vehicles/${vehicleId}/${slot.toLowerCase()}-1600.webp`,
              width: 1600,
              height: 1066,
              bytes: 54000,
            },
          } as Prisma.InputJsonValue,
          blurDataUrl:
            'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
          originalBytes: 210000,
        },
      });
    }
  }

  function futureDateIso(daysAhead = 180) {
    return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
  }

  function pastDateIso(daysAgo = 10) {
    return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
  }

  it('serves listing metadata as the single source of truth', async () => {
    const res = await request(app).get('/api/v1/listings/meta');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.enums.photoSlots).toEqual(['FRONT', 'REAR', 'SIDE', 'INTERIOR']);
    expect(res.body.data.enums.fuelTypes).toContain('CNG');
    expect(res.body.data.limits.maxPhotoBytes).toBe(5_242_880);
    expect(res.body.data.limits.maxDraftsPerBusiness).toBe(10);
    expect(res.body.data.fuelEfficiencyUnits.ELECTRIC).toBe('RANGE_KM');
  });

  it('enforces RBAC, business approval gate, cross-owner 404 isolation, and blocks admin content edits', async () => {
    const customer = await createAccount({ email: 'customer@drivo.test', role: 'CUSTOMER' });
    const pendingOwner = await createAccount({
      email: 'pending@drivo.test',
      role: 'OWNER',
      businessStatus: 'PENDING',
    });
    const suspendedOwner = await createAccount({
      email: 'suspended@drivo.test',
      role: 'OWNER',
      businessStatus: 'SUSPENDED',
    });
    const ownerA = await createAccount({
      email: 'ownera@drivo.test',
      role: 'OWNER',
      businessStatus: 'APPROVED',
      businessName: 'Alpha Motors',
    });
    const ownerB = await createAccount({
      email: 'ownerb@drivo.test',
      role: 'OWNER',
      businessStatus: 'APPROVED',
      businessName: 'Beta Motors',
    });
    const admin = await createAccount({ email: 'admin@drivo.test', role: 'ADMIN' });

    const custRes = await request(app)
      .get('/api/v1/owner/vehicles')
      .set('Authorization', `Bearer ${customer.token}`);
    expect(custRes.status).toBe(403);
    expect(custRes.body.error.code).toBe('FORBIDDEN');

    const pendRes = await request(app)
      .post('/api/v1/owner/vehicles')
      .set('Authorization', `Bearer ${pendingOwner.token}`)
      .send({ make: 'Tata', model: 'Nexon' });
    expect(pendRes.status).toBe(403);
    expect(pendRes.body.error.code).toBe('OWNER_NOT_APPROVED');

    const suspRes = await request(app)
      .get('/api/v1/owner/vehicles')
      .set('Authorization', `Bearer ${suspendedOwner.token}`);
    expect(suspRes.status).toBe(403);
    expect(suspRes.body.error.code).toBe('OWNER_NOT_APPROVED');

    const draftRes = await request(app)
      .post('/api/v1/owner/vehicles')
      .set('Authorization', `Bearer ${ownerA.token}`)
      .send({ make: 'Hyundai', model: 'i20' });
    expect(draftRes.status).toBe(201);
    const vehicleId = draftRes.body.data.id as string;

    const ownerBRead = await request(app)
      .get(`/api/v1/owner/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${ownerB.token}`);
    expect(ownerBRead.status).toBe(404);

    const ownerBPatch = await request(app)
      .patch(`/api/v1/owner/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${ownerB.token}`)
      .send({ version: 1, model: 'Hacked' });
    expect(ownerBPatch.status).toBe(404);

    const ownerBDelete = await request(app)
      .delete(`/api/v1/owner/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${ownerB.token}`);
    expect(ownerBDelete.status).toBe(404);

    const ownerBDiscount = await request(app)
      .post(`/api/v1/owner/vehicles/${vehicleId}/discounts`)
      .set('Authorization', `Bearer ${ownerB.token}`)
      .send({ label: 'Hack', type: 'PERCENT', value: 10 });
    expect(ownerBDiscount.status).toBe(404);

    const adminPatchOwner = await request(app)
      .patch(`/api/v1/owner/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ version: 1, make: 'AdminEdit' });
    expect(adminPatchOwner.status).toBe(403);

    const adminPatchRoute = await request(app)
      .patch(`/api/v1/admin/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ make: 'AdminEdit' });
    expect(adminPatchRoute.status).toBe(404);
  });

  it('rejects mass assignment payloads and leaves stored internal fields unchanged', async () => {
    const owner = await createAccount({ email: 'mass@drivo.test', role: 'OWNER' });
    const otherOwner = await createAccount({ email: 'other@drivo.test', role: 'OWNER' });

    const createBlocked = await request(app)
      .post('/api/v1/owner/vehicles')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        make: 'Maruti',
        model: 'Swift',
        listingStatus: 'LIVE',
        businessId: otherOwner.business!.id,
        ownerId: otherOwner.user.id,
        version: 99,
      });
    expect(createBlocked.status).toBe(400);
    expect(createBlocked.body.error.code).toBe('VALIDATION_ERROR');

    const validCreate = await request(app)
      .post('/api/v1/owner/vehicles')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ make: 'Maruti', model: 'Swift' });
    expect(validCreate.status).toBe(201);
    const vehicleId = validCreate.body.data.id as string;

    const patchBlocked = await request(app)
      .patch(`/api/v1/owner/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        version: 1,
        listingStatus: 'LIVE',
        businessId: otherOwner.business!.id,
        status: 'AVAILABLE',
      });
    expect(patchBlocked.status).toBe(400);

    const stored = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
    expect(stored.businessId).toBe(owner.business!.id);
    expect(stored.listingStatus).toBe('DRAFT');
    expect(stored.version).toBe(1);
  });

  it('enforces draft cap (10), optimistic concurrency (409), and plate uniqueness except archived cars', async () => {
    const owner = await createAccount({ email: 'conc@drivo.test', role: 'OWNER' });

    for (let i = 0; i < 10; i++) {
      const r = await request(app)
        .post('/api/v1/owner/vehicles')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ make: 'Honda', model: `City ${i}` });
      expect(r.status).toBe(201);
    }

    const eleventh = await request(app)
      .post('/api/v1/owner/vehicles')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ make: 'Honda', model: 'City 11' });
    expect(eleventh.status).toBe(409);
    expect(eleventh.body.error.code).toBe('MAX_DRAFTS_EXCEEDED');

    const listRes = await request(app)
      .get('/api/v1/owner/vehicles')
      .set('Authorization', `Bearer ${owner.token}`);
    const firstId = listRes.body.data.items[0].id as string;
    const secondId = listRes.body.data.items[1].id as string;

    // Parallel updates with same version=1 -> 1 succeeds, 1 hits VERSION_CONFLICT
    const [p1, p2] = await Promise.all([
      request(app)
        .patch(`/api/v1/owner/vehicles/${firstId}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ version: 1, registrationNumber: 'gj-05 ab 1234' }),
      request(app)
        .patch(`/api/v1/owner/vehicles/${firstId}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ version: 1, color: 'Blue' }),
    ]);
    const statuses = [p1.status, p2.status].sort();
    expect(statuses).toEqual([200, 409]);
    const conflictRes = p1.status === 409 ? p1 : p2;
    expect(conflictRes.body.error.code).toBe('VERSION_CONFLICT');

    // Ensure registrationNumber is normalized on firstId before conflict test
    const latestFirst = await request(app)
      .get(`/api/v1/owner/vehicles/${firstId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    if (!latestFirst.body.data.registrationNumber) {
      await request(app)
        .patch(`/api/v1/owner/vehicles/${firstId}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ version: latestFirst.body.data.version, registrationNumber: 'GJ05AB1234' });
    }

    const dupPlate = await request(app)
      .patch(`/api/v1/owner/vehicles/${secondId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ version: 1, registrationNumber: 'GJ 05 AB 1234' });
    expect(dupPlate.status).toBe(409);
    expect(dupPlate.body.error.code).toBe('DUPLICATE_REGISTRATION');

    // Archiving firstId frees the registration number
    const delFirst = await request(app)
      .delete(`/api/v1/owner/vehicles/${firstId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(delFirst.status).toBe(200);
    expect(delFirst.body.data.listingStatus).toBe('ARCHIVED');

    const reusePlate = await request(app)
      .patch(`/api/v1/owner/vehicles/${secondId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ version: 1, registrationNumber: 'GJ05AB1234' });
    expect(reusePlate.status).toBe(200);
    expect(reusePlate.body.data.registrationNumber).toBe('GJ05AB1234');
  });

  it('validates submit completeness, supports D1 off & D1 on admin moderation, locks identity fields, and preserves public privacy', async () => {
    const owner = await createAccount({
      email: 'flow@drivo.test',
      role: 'OWNER',
      businessName: 'Gujarat Premier Drives',
    });
    const admin = await createAccount({ email: 'mod@drivo.test', role: 'ADMIN' });

    const branchRes = await request(app)
      .post('/api/v1/owner/branches')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Navrangpura Point',
        address: '88 CG Road, Navrangpura, Ahmedabad',
        area: 'Navrangpura',
        city: 'Ahmedabad',
        state: 'Gujarat',
        postalCode: '380009',
      });
    expect(branchRes.status).toBe(201);
    const branchId = branchRes.body.data.id as string;

    const draftRes = await request(app)
      .post('/api/v1/owner/vehicles')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        make: 'Tata',
        model: 'Nexon EV',
        variant: 'Empowered+',
        year: 2025,
        registrationNumber: 'GJ01EV9090',
        color: 'Teal',
        bodyCategory: 'SUV',
        transmission: 'AUTOMATIC',
        fuelType: 'ELECTRIC',
        seats: 5,
        luggageBags: 3,
        efficiencyValue: 380,
        batteryKwh: 45,
        odometerKm: 5200,
        insuranceValidUntil: pastDateIso(),
        dailyRatePaise: 320_000,
        securityDepositPaise: 500_000,
        branchId,
        features: ['AC', 'AIRBAGS', 'GPS'],
      });
    expect(draftRes.status).toBe(201);
    const carId = draftRes.body.data.id as string;

    // Incomplete submit (expired insurance + missing 4 photos) -> 422 with missing details
    const failSubmit = await request(app)
      .post(`/api/v1/owner/vehicles/${carId}/submit`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(failSubmit.status).toBe(422);
    expect(failSubmit.body.error.code).toBe('LISTING_INCOMPLETE');
    const missingFields = (failSubmit.body.error.details.missing as Array<{ field: string }>).map(
      (m) => m.field,
    );
    expect(missingFields).toEqual(
      expect.arrayContaining([
        'insuranceValidUntil',
        'photos.FRONT',
        'photos.REAR',
        'photos.SIDE',
        'photos.INTERIOR',
      ]),
    );

    // Fix insurance expiry + attach 4 photos
    const fixIns = await request(app)
      .patch(`/api/v1/owner/vehicles/${carId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ version: 1, insuranceValidUntil: futureDateIso(365) });
    expect(fixIns.status).toBe(200);
    await attachFourPlaceholderPhotos(carId);

    // Discounts & preview checks
    const d1Res = await request(app)
      .post(`/api/v1/owner/vehicles/${carId}/discounts`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ label: '3+ days 10% off', type: 'PERCENT', value: 10, minRentalDays: 3 });
    expect(d1Res.status).toBe(201);

    const previewRes = await request(app)
      .get(`/api/v1/owner/vehicles/${carId}/price-preview?days=3`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.data.breakdown.discountPaise).toBe(96_000);
    expect(previewRes.body.data.breakdown.rentalTotalPaise).toBe(864_000);

    // D1 = false -> submit directly to LIVE (and calling twice is safe/idempotent)
    const submitLive1 = await request(app)
      .post(`/api/v1/owner/vehicles/${carId}/submit`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(submitLive1.status).toBe(200);
    expect(submitLive1.body.data.listingStatus).toBe('LIVE');

    const submitLive2 = await request(app)
      .post(`/api/v1/owner/vehicles/${carId}/submit`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(submitLive2.status).toBe(200);
    expect(submitLive2.body.data.listingStatus).toBe('LIVE');

    // Identity fields locked after first publish
    const lockedRes = await request(app)
      .patch(`/api/v1/owner/vehicles/${carId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ version: submitLive2.body.data.version, make: 'Mahindra' });
    expect(lockedRes.status).toBe(409);
    expect(lockedRes.body.error.code).toBe('LISTING_LOCKED');

    // Public list & detail check (privacy rules: masked plate, no address/businessId/version)
    const publicList = await request(app).get('/api/v1/vehicles?city=Ahmedabad&fuel=ELECTRIC');
    expect(publicList.status).toBe(200);
    expect(publicList.body.data.items).toHaveLength(1);
    const pubCar = publicList.body.data.items[0];
    expect(pubCar.maskedRegistration).toBe('GJ01••9090');
    expect(pubCar.bestDiscount.label).toBe('3+ days 10% off');
    expect(pubCar.registrationNumber).toBeUndefined();
    expect(pubCar.businessId).toBeUndefined();
    expect(pubCar.version).toBeUndefined();
    expect(pubCar.rejectionReason).toBeUndefined();
    expect(pubCar.location.address).toBeUndefined();
    expect(pubCar.location).toEqual({
      city: 'Ahmedabad',
      area: 'Navrangpura',
      branchName: 'Navrangpura Point',
    });

    // Limit > 24 rejected by schema
    const badLimit = await request(app).get('/api/v1/vehicles?limit=25');
    expect(badLimit.status).toBe(400);

    // Suspending the owner business hides all its live cars immediately
    await prisma.ownerBusiness.update({
      where: { id: owner.business!.id },
      data: { status: 'SUSPENDED' },
    });
    const publicHidden = await request(app).get('/api/v1/vehicles');
    expect(publicHidden.status).toBe(200);
    expect(publicHidden.body.data.items).toHaveLength(0);

    const detailHidden = await request(app).get(`/api/v1/vehicles/${carId}`);
    expect(detailHidden.status).toBe(404);

    // Re-approve business, pause -> edit seats under D1=true -> PENDING_REVIEW -> Admin reject -> resubmit -> approve -> takedown -> reinstate
    await prisma.ownerBusiness.update({
      where: { id: owner.business!.id },
      data: { status: 'APPROVED' },
    });
    env.LISTING_REVIEW_REQUIRED = true;

    const latestOwnerView = await request(app)
      .get(`/api/v1/owner/vehicles/${carId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    const recheckPatch = await request(app)
      .patch(`/api/v1/owner/vehicles/${carId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ version: latestOwnerView.body.data.version, seats: 6 });
    expect(recheckPatch.status).toBe(200);
    expect(recheckPatch.body.data.listingStatus).toBe('PENDING_REVIEW');

    const adminQueue = await request(app)
      .get('/api/v1/admin/vehicles?status=PENDING_REVIEW')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminQueue.status).toBe(200);
    expect(adminQueue.body.data.items).toHaveLength(1);

    // Admin stale version check -> 409 VERSION_CONFLICT
    const staleApprove = await request(app)
      .post(`/api/v1/admin/vehicles/${carId}/approve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ expectedVersion: 999 });
    expect(staleApprove.status).toBe(409);
    expect(staleApprove.body.error.code).toBe('VERSION_CONFLICT');

    // Admin reject -> REJECTED with SecurityEvent
    const rejectRes = await request(app)
      .post(`/api/v1/admin/vehicles/${carId}/reject`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        expectedVersion: recheckPatch.body.data.version,
        reason: 'Please verify the 6-seat configuration against RC.',
      });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.listingStatus).toBe('REJECTED');

    // Owner fixes back to 5 seats and resubmits -> PENDING_REVIEW -> Admin approves
    const fixSeats = await request(app)
      .patch(`/api/v1/owner/vehicles/${carId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ version: rejectRes.body.data.version, seats: 5 });
    expect(fixSeats.status).toBe(200);

    const resubmitRes = await request(app)
      .post(`/api/v1/owner/vehicles/${carId}/submit`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(resubmitRes.status).toBe(200);
    expect(resubmitRes.body.data.listingStatus).toBe('PENDING_REVIEW');

    const approveRes = await request(app)
      .post(`/api/v1/admin/vehicles/${carId}/approve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ expectedVersion: resubmitRes.body.data.version });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.listingStatus).toBe('LIVE');

    // Takedown -> SUSPENDED; Reinstate -> PAUSED
    const takedownRes = await request(app)
      .post(`/api/v1/admin/vehicles/${carId}/takedown`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ reason: 'Safety recall inspection pending verification.' });
    expect(takedownRes.status).toBe(200);
    expect(takedownRes.body.data.listingStatus).toBe('SUSPENDED');

    const reinstateRes = await request(app)
      .post(`/api/v1/admin/vehicles/${carId}/reinstate`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ reason: 'Inspection certificate cleared.' });
    expect(reinstateRes.status).toBe(200);
    expect(reinstateRes.body.data.listingStatus).toBe('PAUSED');

    const secEvents = await prisma.securityEvent.findMany({
      where: { userId: owner.user.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(secEvents.map((e) => e.type)).toEqual(
      expect.arrayContaining([
        'VEHICLE_REJECTED',
        'VEHICLE_APPROVED',
        'VEHICLE_TAKEDOWN',
        'VEHICLE_REINSTATED',
      ]),
    );
  });

  it('enforces discount count limit (5), flat rate caps, and blocks daily rate cuts violating existing FLAT discounts', async () => {
    const owner = await createAccount({ email: 'disc@drivo.test', role: 'OWNER' });
    const draft = await request(app)
      .post('/api/v1/owner/vehicles')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ make: 'Toyota', model: 'Innova', dailyRatePaise: 200_000 });
    expect(draft.status).toBe(201);
    const carId = draft.body.data.id as string;

    // 5 active rules succeed; 6th fails
    for (let i = 1; i <= 5; i++) {
      const r = await request(app)
        .post(`/api/v1/owner/vehicles/${carId}/discounts`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ label: `Rule ${i}`, type: 'PERCENT', value: 5 + i, minRentalDays: i });
      expect(r.status).toBe(201);
    }

    const sixth = await request(app)
      .post(`/api/v1/owner/vehicles/${carId}/discounts`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ label: 'Rule 6', type: 'PERCENT', value: 15, minRentalDays: 7 });
    expect(sixth.status).toBe(409);
    expect(sixth.body.error.code).toBe('MAX_DISCOUNTS_EXCEEDED');

    // Delete 1 rule and add FLAT rule of 90,000 paise (<= 50% of 200,000)
    const rulesList = await request(app)
      .get(`/api/v1/owner/vehicles/${carId}/discounts`)
      .set('Authorization', `Bearer ${owner.token}`);
    const firstDiscountId = rulesList.body.data[0].id as string;
    await request(app)
      .delete(`/api/v1/owner/vehicles/${carId}/discounts/${firstDiscountId}`)
      .set('Authorization', `Bearer ${owner.token}`);

    const flatTooHigh = await request(app)
      .post(`/api/v1/owner/vehicles/${carId}/discounts`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ label: 'Too steep flat', type: 'FLAT', value: 110_000 });
    expect(flatTooHigh.status).toBe(422);
    expect(flatTooHigh.body.error.code).toBe('DISCOUNT_EXCEEDS_LIMIT');

    const flatValid = await request(app)
      .post(`/api/v1/owner/vehicles/${carId}/discounts`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ label: 'Flat 900 off', type: 'FLAT', value: 90_000, minRentalDays: 2 });
    expect(flatValid.status).toBe(201);

    // Lowering dailyRatePaise to 150,000 makes 90,000 > 50% -> DISCOUNT_EXCEEDS_LIMIT
    const rateCut = await request(app)
      .patch(`/api/v1/owner/vehicles/${carId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ version: 1, dailyRatePaise: 150_000 });
    expect(rateCut.status).toBe(422);
    expect(rateCut.body.error.code).toBe('DISCOUNT_EXCEEDS_LIMIT');
  });
});
