// Added 2026-12-30 (Ticket KYC-06)
import fs from 'node:fs/promises';
import sharp from 'sharp';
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
    sendAdminKycSubmittedEmail: vi.fn().mockResolvedValue(undefined),
    sendCustomerKycApprovedEmail: vi.fn().mockResolvedValue(undefined),
    sendCustomerKycChangesRequestedEmail: vi.fn().mockResolvedValue(undefined),
    sendCustomerKycRejectedEmail: vi.fn().mockResolvedValue(undefined),
    sendAdminBookingKycFlaggedEmail: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock('../src/modules/mail/mail.service', () => mailMocks);

import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { hashPassword } from '../src/modules/auth/password.service';
import { resetAuthRateLimiters } from '../src/modules/auth/rate-limiters';
import { resetKycRateLimiters } from '../src/modules/kyc/kyc.rate-limiters';
import { assertCustomerKycEligibleForBooking } from '../src/modules/kyc/kyc.service';
import { defaultKycOcrProvider } from '../src/modules/kyc/prahari-ocr.service';
import { defaultLocalPrivateKycStorage } from '../src/modules/kyc/private-media-storage';

const ORIGIN = 'http://localhost:3001';
const VALID_PASSWORD = 'ValidStrongPassword2026!';

const SLOT_PATTERNS = {
  LICENSE_FRONT: [
    '<rect x="60" y="70" width="160" height="200" fill="#0f172a"/>',
    '<rect x="260" y="80" width="460" height="36" fill="#101d35"/>',
    '<rect x="260" y="150" width="380" height="28" fill="#007a74"/>',
    '<rect x="260" y="210" width="420" height="28" fill="#334155"/>',
  ],
  LICENSE_BACK: [
    '<rect x="520" y="80" width="200" height="190" fill="#007a74"/>',
    '<rect x="60" y="120" width="410" height="26" fill="#0f172a"/>',
    '<rect x="60" y="320" width="660" height="90" fill="#101d35"/>',
  ],
  SECONDARY_ID: [
    '<circle cx="180" cy="220" r="95" fill="#101d35"/>',
    '<rect x="330" y="100" width="360" height="44" fill="#334155"/>',
    '<rect x="330" y="200" width="280" height="44" fill="#007a74"/>',
    '<rect x="330" y="300" width="380" height="44" fill="#0f172a"/>',
  ],
  SELFIE: [
    '<circle cx="400" cy="210" r="110" fill="#0f172a"/>',
    '<rect x="230" y="350" width="340" height="140" rx="50" fill="#007a74"/>',
    '<rect x="40" y="40" width="110" height="110" fill="#334155"/>',
  ],
} as const;

async function makeDistinctSlotBuffer(
  slot: keyof typeof SLOT_PATTERNS,
  withExif = false,
): Promise<Buffer> {
  const width = slot === 'SELFIE' ? 600 : 800;
  const height = slot === 'SELFIE' ? 600 : 520;
  const svg = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#cbd5e1"/>
      <rect x="24" y="24" width="${width - 48}" height="${height - 48}" rx="12" fill="#f1f5f9" stroke="#0f172a" stroke-width="6"/>
      ${SLOT_PATTERNS[slot].join('\n')}
    </svg>
  `;
  const pipeline = sharp(Buffer.from(svg, 'utf8'));
  if (withExif) {
    return pipeline
      .withMetadata({ exif: { IFD0: { Make: 'TestCam', Software: 'GPS-Leak-Check' } } })
      .jpeg({ quality: 92 })
      .toBuffer();
  }
  return pipeline.png().toBuffer();
}

function futureIsoDate(daysAhead: number): string {
  const dt = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return `${dt.toISOString().slice(0, 10)}T00:00:00.000Z`;
}

function validKycPayload(overrides?: Record<string, unknown>) {
  return {
    fullNameOnLicense: 'Rushi Hansora',
    dateOfBirth: '2001-05-14T00:00:00.000Z',
    phone: '+91 9876543210',
    addressLine: '42 SG Highway, Navrangpura',
    city: 'Ahmedabad',
    state: 'Gujarat',
    postalCode: '380009',
    licenseNumber: 'GJ-05 20200012345',
    licenseIssuingState: 'Gujarat',
    licenseVehicleClass: 'LMV',
    licenseIssueDate: '2020-05-14T00:00:00.000Z',
    licenseExpiry: futureIsoDate(365),
    secondaryIdType: 'AADHAAR_MASKED',
    secondaryIdLast4: '4921',
    emergencyContactName: 'Rajesh Hansora',
    emergencyContactPhone: '+91 9825011122',
    emergencyContactRel: 'PARENT',
    consentAccepted: true,
    ...overrides,
  };
}

describe('Customer KYC Two-Tier API & Prahari E2E (Ticket KYC-06)', () => {
  const app = createApp();

  async function cleanDatabase() {
    await prisma.kycReviewEvent.deleteMany();
    await prisma.kycDocument.deleteMany();
    await prisma.booking.deleteMany();
    await prisma.vehicle.deleteMany();
    await prisma.branch.deleteMany();
    await prisma.customerProfile.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.ownerReviewEvent.deleteMany();
    await prisma.ownerBusiness.deleteMany();
    await prisma.securityEvent.deleteMany();
    await prisma.verificationToken.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  }

  async function seedUserAndLogin(params: {
    email: string;
    fullName: string;
    role: 'CUSTOMER' | 'OWNER' | 'ADMIN';
    withApprovedBusiness?: string;
  }) {
    const passwordHash = await hashPassword(VALID_PASSWORD);
    const user = await prisma.user.create({
      data: {
        email: params.email,
        fullName: params.fullName,
        passwordHash,
        role: params.role,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });

    let businessId: string | null = null;
    if (params.role === 'OWNER' && params.withApprovedBusiness) {
      const biz = await prisma.ownerBusiness.create({
        data: {
          userId: user.id,
          businessName: params.withApprovedBusiness,
          businessAddress: 'Ahmedabad Hub',
          phone: '+91 9900001111',
          status: 'APPROVED',
        },
      });
      businessId = biz.id;
    }

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: params.email, password: VALID_PASSWORD });
    expect(loginRes.status).toBe(200);

    return { user, businessId, token: loginRes.body.accessToken as string };
  }

  async function uploadAllFourSlots(token: string) {
    const slots: Array<keyof typeof SLOT_PATTERNS> = [
      'LICENSE_FRONT',
      'LICENSE_BACK',
      'SECONDARY_ID',
      'SELFIE',
    ];
    for (const slot of slots) {
      const buf = await makeDistinctSlotBuffer(slot, slot === 'LICENSE_FRONT');
      const res = await request(app)
        .post(`/api/v1/customer/kyc/documents/${slot}`)
        .set('Authorization', `Bearer ${token}`)
        .attach('document', buf, {
          filename: `${slot.toLowerCase()}.jpg`,
          contentType: slot === 'LICENSE_FRONT' ? 'image/jpeg' : 'image/png',
        });
      expect(res.status).toBe(201);
    }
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
    resetKycRateLimiters();
    await cleanDatabase();
    await fs
      .rm(defaultLocalPrivateKycStorage.getRootDir(), { recursive: true, force: true })
      .catch(() => undefined);

    vi.spyOn(defaultKycOcrProvider, 'extractText').mockResolvedValue({
      available: true,
      confidence: 90,
      durationMs: 18,
      rawText: `DRIVING LICENCE\nDL No: GJ05 20200012345\nName: RUSHI HANSORA\nDOB: 14-05-2001\nValid Till: ${futureIsoDate(365).slice(0, 10)}`,
    });
  });

  afterAll(async () => {
    await cleanDatabase();
    await fs
      .rm(defaultLocalPrivateKycStorage.getRootDir(), { recursive: true, force: true })
      .catch(() => undefined);
    await prisma.$disconnect();
  });

  it('enforces auth/RBAC, age >= 18, masked last-4 Aadhaar, phone uniqueness, and 4-slot requirement', async () => {
    const unauth = await request(app).get('/api/v1/customer/kyc');
    expect(unauth.status).toBe(401);

    const customer = await seedUserAndLogin({
      email: 'cust-val@drivo.test',
      fullName: 'Rushi Hansora',
      role: 'CUSTOMER',
    });

    const adminForbidden = await request(app)
      .get('/api/v1/admin/kyc')
      .set('Authorization', `Bearer ${customer.token}`);
    expect(adminForbidden.status).toBe(403);

    const underage = await request(app)
      .put('/api/v1/customer/kyc')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(validKycPayload({ dateOfBirth: futureIsoDate(-365 * 16) }));
    expect(underage.status).toBe(400);

    const fullAadhaar = await request(app)
      .put('/api/v1/customer/kyc')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(validKycPayload({ secondaryIdLast4: '123456789012' }));
    expect(fullAadhaar.status).toBe(400);

    const sameEmergencyPhone = await request(app)
      .put('/api/v1/customer/kyc')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(validKycPayload({ emergencyContactPhone: '+91 9876543210' }));
    expect(sameEmergencyPhone.status).toBe(400);

    const incompleteDocs = await request(app)
      .put('/api/v1/customer/kyc')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(validKycPayload());
    expect(incompleteDocs.status).toBe(422);
    expect(incompleteDocs.body.error.code).toBe('KYC_DOCUMENTS_INCOMPLETE');
  });

  it('strips EXIF metadata, blocks duplicate slot images, and enforces HMAC signed file access', async () => {
    const customer = await seedUserAndLogin({
      email: 'cust-vault@drivo.test',
      fullName: 'Rushi Hansora',
      role: 'CUSTOMER',
    });

    const frontWithExif = await makeDistinctSlotBuffer('LICENSE_FRONT', true);
    const upFront = await request(app)
      .post('/api/v1/customer/kyc/documents/LICENSE_FRONT')
      .set('Authorization', `Bearer ${customer.token}`)
      .attach('document', frontWithExif, { filename: 'front.jpg', contentType: 'image/jpeg' });
    expect(upFront.status).toBe(201);

    const dupBack = await request(app)
      .post('/api/v1/customer/kyc/documents/LICENSE_BACK')
      .set('Authorization', `Bearer ${customer.token}`)
      .attach('document', frontWithExif, { filename: 'back.jpg', contentType: 'image/jpeg' });
    expect(dupBack.status).toBe(422);
    expect(dupBack.body.error.code).toBe('DUPLICATE_DOCUMENT_IMAGE');

    const badToken = await request(app).get('/api/v1/kyc/private-files/v1.invalid.signature');
    expect(badToken.status).toBe(403);

    const signedRes = await request(app)
      .get('/api/v1/customer/kyc/documents/LICENSE_FRONT/url')
      .set('Authorization', `Bearer ${customer.token}`);
    expect(signedRes.status).toBe(200);

    const fileRes = await request(app).get(signedRes.body.data.url as string);
    expect(fileRes.status).toBe(200);
    expect(fileRes.headers['cache-control']).toBe('no-store, private');
    expect(fileRes.headers['x-content-type-options']).toBe('nosniff');
    expect(fileRes.headers['content-type']).toContain('image/webp');

    const meta = await sharp(fileRes.body as Buffer).metadata();
    expect(meta.exif).toBeUndefined();
  });

  it('completes Tier-1 Admin lifecycle, optimistic lock 409, duplicate DL hash 409, and APPROVED demotion', async () => {
    const admin = await seedUserAndLogin({
      email: 'admin-kyc@drivo.test',
      fullName: 'Aarav Admin',
      role: 'ADMIN',
    });
    const customer = await seedUserAndLogin({
      email: 'cust-flow@drivo.test',
      fullName: 'Rushi Hansora',
      role: 'CUSTOMER',
    });

    await uploadAllFourSlots(customer.token);
    const submitRes = await request(app)
      .put('/api/v1/customer/kyc')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(validKycPayload());
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.kycStatus).toBe('PENDING');

    const profileId = submitRes.body.data.profile.id as string;
    const midReviewSwap = await request(app)
      .post('/api/v1/customer/kyc/documents/SELFIE')
      .set('Authorization', `Bearer ${customer.token}`)
      .attach('document', await makeDistinctSlotBuffer('SELFIE'), {
        filename: 'new-selfie.png',
        contentType: 'image/png',
      });
    expect(midReviewSwap.status).toBe(409);

    const adminNotifs = await prisma.notification.findMany({
      where: { recipientId: admin.user.id },
    });
    expect(adminNotifs.some((n) => n.type === 'KYC_PENDING_APPROVAL')).toBe(true);
    expect(mailMocks.sendAdminKycSubmittedEmail).toHaveBeenCalledTimes(1);

    const listRes = await request(app)
      .get('/api/v1/admin/kyc?status=PENDING')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(listRes.status).toBe(200);
    expect(JSON.stringify(listRes.body)).not.toContain('GJ0520200012345');

    const docsRes = await request(app)
      .get(`/api/v1/admin/kyc/${profileId}/documents`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(docsRes.status).toBe(200);
    const viewEvents = await prisma.securityEvent.findMany({ where: { type: 'KYC_DOC_VIEWED' } });
    expect(viewEvents.length).toBeGreaterThanOrEqual(1);

    const currentVersion = submitRes.body.data.profile.version as number;
    const reqChanges = await request(app)
      .post(`/api/v1/admin/kyc/${profileId}/request-changes`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        version: currentVersion,
        message: 'Please re-upload a clearer selfie image without backlighting.',
        flaggedFields: ['selfie'],
      });
    expect(reqChanges.status).toBe(200);
    expect(reqChanges.body.data.profile.kycStatus).toBe('CHANGES_REQUESTED');

    const resubmit = await request(app)
      .put('/api/v1/customer/kyc')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(validKycPayload({ expectedVersion: reqChanges.body.data.profile.version }));
    expect(resubmit.status).toBe(200);

    const approved = await request(app)
      .post(`/api/v1/admin/kyc/${profileId}/approve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ version: resubmit.body.data.profile.version });
    expect(approved.status).toBe(200);
    expect(approved.body.data.profile.kycStatus).toBe('APPROVED');
    expect(mailMocks.sendCustomerKycApprovedEmail).toHaveBeenCalledTimes(1);

    // Stale optimistic lock version must return 409
    const staleApprove = await request(app)
      .post(`/api/v1/admin/kyc/${profileId}/approve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ version: currentVersion });
    expect(staleApprove.status).toBe(409);

    // Reusable rental eligibility guard passes while APPROVED + unexpired
    await expect(
      assertCustomerKycEligibleForBooking(customer.user.id, new Date(futureIsoDate(7))),
    ).resolves.toBeUndefined();

    // Another account cannot reuse the same normalized DL number
    const secondCustomer = await seedUserAndLogin({
      email: 'cust-dup@drivo.test',
      fullName: 'Duplicate Driver',
      role: 'CUSTOMER',
    });
    await uploadAllFourSlots(secondCustomer.token);
    const dupDl = await request(app)
      .put('/api/v1/customer/kyc')
      .set('Authorization', `Bearer ${secondCustomer.token}`)
      .send(validKycPayload({ licenseNumber: 'gj0520200012345', phone: '+91 9811122233' }));
    expect(dupDl.status).toBe(409);
    expect(dupDl.body.error.code).toBe('LICENSE_ALREADY_USED');

    // Editing a document after approval demotes status back to PENDING
    const replaceAfterApproval = await request(app)
      .post('/api/v1/customer/kyc/documents/SELFIE')
      .set('Authorization', `Bearer ${customer.token}`)
      .attach('document', await makeDistinctSlotBuffer('SELFIE', true), {
        filename: 'selfie-v2.jpg',
        contentType: 'image/jpeg',
      });
    expect(replaceAfterApproval.status).toBe(201);
    expect(replaceAfterApproval.body.data.demotedFromApproved).toBe(true);
    await expect(
      assertCustomerKycEligibleForBooking(customer.user.id, new Date(futureIsoDate(7))),
    ).rejects.toMatchObject({ statusCode: 403, code: 'KYC_REQUIRED' });
  });

  it('enforces Tier-2 Owner fleet IDOR (403), booking window gate, and escalation alerts', async () => {
    const admin = await seedUserAndLogin({
      email: 'admin-t2@drivo.test',
      fullName: 'Aarav Admin',
      role: 'ADMIN',
    });
    const ownerA = await seedUserAndLogin({
      email: 'ownera@drivo.test',
      fullName: 'Owner A',
      role: 'OWNER',
      withApprovedBusiness: 'Alpha Fleet',
    });
    const ownerB = await seedUserAndLogin({
      email: 'ownerb@drivo.test',
      fullName: 'Owner B',
      role: 'OWNER',
      withApprovedBusiness: 'Beta Fleet',
    });
    const customer = await seedUserAndLogin({
      email: 'cust-t2@drivo.test',
      fullName: 'Priya Shah',
      role: 'CUSTOMER',
    });

    await uploadAllFourSlots(customer.token);
    const submit = await request(app)
      .put('/api/v1/customer/kyc')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(validKycPayload({ fullNameOnLicense: 'Priya Shah' }));
    const approved = await request(app)
      .post(`/api/v1/admin/kyc/${submit.body.data.profile.id}/approve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ version: submit.body.data.profile.version });
    expect(approved.status).toBe(200);

    const branchA = await prisma.branch.create({
      data: {
        businessId: ownerA.businessId!,
        name: 'Alpha Hub',
        address: 'CG Road',
        city: 'Ahmedabad',
        postalCode: '380009',
      },
    });
    const vehicleA = await prisma.vehicle.create({
      data: {
        businessId: ownerA.businessId!,
        branchId: branchA.id,
        make: 'Hyundai',
        model: 'Creta',
        licensePlate: 'GJ01AB1234',
      },
    });

    const openBooking = await prisma.booking.create({
      data: {
        bookingCode: 'DRV-KYC-OPEN',
        customerId: customer.user.id,
        vehicleId: vehicleA.id,
        pickupBranchId: branchA.id,
        returnBranchId: branchA.id,
        pickupAt: new Date(futureIsoDate(1)),
        returnAt: new Date(futureIsoDate(4)),
        status: 'CONFIRMED',
        baseAmount: '5000.00',
        totalAmount: '5000.00',
      },
    });

    const closedBooking = await prisma.booking.create({
      data: {
        bookingCode: 'DRV-KYC-CLOSED',
        customerId: customer.user.id,
        vehicleId: vehicleA.id,
        pickupBranchId: branchA.id,
        returnBranchId: branchA.id,
        pickupAt: new Date(futureIsoDate(-5)),
        returnAt: new Date(futureIsoDate(-2)),
        status: 'COMPLETED',
        baseAmount: '4000.00',
        totalAmount: '4000.00',
      },
    });

    // Cross-owner IDOR must fail 403
    const idor = await request(app)
      .get(`/api/v1/owner/bookings/${openBooking.id}/kyc`)
      .set('Authorization', `Bearer ${ownerB.token}`);
    expect(idor.status).toBe(403);

    // Closed booking window must deny document access
    const closedRes = await request(app)
      .get(`/api/v1/owner/bookings/${closedBooking.id}/kyc`)
      .set('Authorization', `Bearer ${ownerA.token}`);
    expect(closedRes.status).toBe(403);
    expect(closedRes.body.error.code).toBe('BOOKING_KYC_WINDOW_CLOSED');

    // Authorized owner gets masked DL only + valid coverage check
    const viewRes = await request(app)
      .get(`/api/v1/owner/bookings/${openBooking.id}/kyc`)
      .set('Authorization', `Bearer ${ownerA.token}`);
    expect(viewRes.status).toBe(200);
    expect(viewRes.body.data.kyc.expiryCoversBooking).toBe(true);
    expect(JSON.stringify(viewRes.body)).not.toContain('GJ0520200012345');

    // Flagging requires >= 10 char note and escalates immediately to Admin
    const shortFlag = await request(app)
      .post(`/api/v1/owner/bookings/${openBooking.id}/kyc-verify`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .send({ decision: 'FLAGGED', notes: 'bad' });
    expect(shortFlag.status).toBe(400);

    const flagged = await request(app)
      .post(`/api/v1/owner/bookings/${openBooking.id}/kyc-verify`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .send({ decision: 'FLAGGED', notes: 'Physical DL photo does not match live selfie.' });
    expect(flagged.status).toBe(200);
    expect(flagged.body.data.ownerKycStatus).toBe('FLAGGED');
    expect(mailMocks.sendAdminBookingKycFlaggedEmail).toHaveBeenCalledTimes(1);

    const flagNotif = await prisma.notification.findFirst({
      where: { recipientId: admin.user.id, type: 'BOOKING_KYC_FLAGGED' },
    });
    expect(flagNotif).not.toBeNull();

    // Double decision blocked 409
    const secondDecision = await request(app)
      .post(`/api/v1/owner/bookings/${openBooking.id}/kyc-verify`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .send({ decision: 'VERIFIED' });
    expect(secondDecision.status).toBe(409);
  });
});
