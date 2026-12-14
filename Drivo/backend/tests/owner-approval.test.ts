import express from 'express';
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
import { errorHandler } from '../src/middleware/errorHandler';
import {
  requireApprovedOwner,
  requireAuth,
  requireRole,
} from '../src/modules/auth/auth.middleware';
import { hashPassword } from '../src/modules/auth/password.service';
import { resetAuthRateLimiters } from '../src/modules/auth/rate-limiters';

const ORIGIN = 'http://localhost:3001';
const VALID_PASSWORD = 'ValidStrongPassword2026!';

describe('Owner Business Approval Flow', () => {
  const app = createApp();

  beforeAll(async () => {
    if (!env.DATABASE_URL.includes('test') && process.env.CI !== 'true') {
      throw new Error(`Refusing destructive cleanup on non-test DB: ${env.DATABASE_URL}`);
    }
    await prisma.$connect();
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    resetAuthRateLimiters();
    await prisma.notification.deleteMany();
    await prisma.ownerReviewEvent.deleteMany();
    await prisma.ownerBusiness.deleteMany();
    await prisma.securityEvent.deleteMany();
    await prisma.verificationToken.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function seedUser(overrides?: {
    email?: string;
    fullName?: string;
    role?: 'CUSTOMER' | 'OWNER' | 'ADMIN';
    status?: 'INVITED' | 'ACTIVE' | 'SUSPENDED';
    emailVerifiedAt?: Date | null;
  }) {
    const email = overrides?.email ?? 'user@drivo.test';
    const passwordHash = await hashPassword(VALID_PASSWORD);
    return prisma.user.create({
      data: {
        fullName: overrides?.fullName ?? 'Test User',
        email,
        passwordHash,
        role: overrides?.role ?? 'CUSTOMER',
        status: overrides?.status ?? 'ACTIVE',
        emailVerifiedAt: overrides?.emailVerifiedAt ?? new Date(),
      },
    });
  }

  async function loginAs(email: string) {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email, password: VALID_PASSWORD });
    expect(res.status).toBe(200);
    return res.body.accessToken as string;
  }

  describe('Owner registration and email verification triggers', () => {
    it('creates OWNER + OwnerBusiness (PENDING), rejects role injection, and returns uniform 202 for duplicates', async () => {
      const injected = await request(app).post('/api/v1/auth/register-owner').send({
        fullName: 'Bad Owner',
        businessEmail: 'badowner@drivo.test',
        phone: '+91 9876543210',
        password: VALID_PASSWORD,
        businessName: 'Bad Rentals',
        businessAddress: '123 Main Street, Ahmedabad',
        role: 'ADMIN',
      });
      expect(injected.status).toBe(400);
      expect(injected.body.error.code).toBe('VALIDATION_ERROR');

      const reg1 = await request(app).post('/api/v1/auth/register-owner').send({
        fullName: 'Rohan Mehta',
        businessEmail: 'owner1@drivo.test',
        phone: '+91 9876543210',
        password: VALID_PASSWORD,
        businessName: 'Mehta Fleet Services',
        businessAddress: '45 SG Highway, Ahmedabad',
      });
      expect(reg1.status).toBe(202);
      expect(mailMocks.sendVerificationEmail).toHaveBeenCalledTimes(1);

      const business = await prisma.ownerBusiness.findFirst({
        include: { user: true, reviewEvents: true },
      });
      expect(business).not.toBeNull();
      expect(business!.status).toBe('PENDING');
      expect(business!.user.role).toBe('OWNER');
      expect(business!.businessName).toBe('Mehta Fleet Services');
      expect(business!.reviewEvents).toHaveLength(1);
      expect(business!.reviewEvents[0]!.action).toBe('SUBMITTED');

      const reg2 = await request(app).post('/api/v1/auth/register-owner').send({
        fullName: 'Rohan Mehta',
        businessEmail: 'owner1@drivo.test',
        phone: '+91 9876543210',
        password: VALID_PASSWORD,
        businessName: 'Mehta Fleet Services',
        businessAddress: '45 SG Highway, Ahmedabad',
      });
      expect(reg2.status).toBe(202);
      expect(reg2.body).toEqual(reg1.body);
      expect(mailMocks.sendExistingEmailRegistrationNotice).toHaveBeenCalledWith(
        'owner1@drivo.test',
      );
    });

    it('notifies and emails active Admins when an OWNER verifies their email for the first time', async () => {
      const admin = await seedUser({ email: 'admin@drivo.test', role: 'ADMIN' });
      await seedUser({
        email: 'suspended-admin@drivo.test',
        role: 'ADMIN',
        status: 'SUSPENDED',
      });

      await request(app).post('/api/v1/auth/register-owner').send({
        fullName: 'Priya Nair',
        businessEmail: 'priya@drivo.test',
        phone: '+91 9898989898',
        password: VALID_PASSWORD,
        businessName: 'Nair Mobility Hub',
        businessAddress: '10 MG Road, Bengaluru',
      });

      const rawToken = mailMocks.sendVerificationEmail.mock.calls[0]![2] as string;
      const verifyRes = await request(app)
        .post('/api/v1/auth/verify-email')
        .send({ token: rawToken });
      expect(verifyRes.status).toBe(200);
      expect(mailMocks.sendAdminNewOwnerEmail).toHaveBeenCalledTimes(1);

      const notifications = await prisma.notification.findMany({
        where: { recipientId: admin.id },
      });
      expect(notifications).toHaveLength(1);
      expect(notifications[0]!.type).toBe('OWNER_PENDING_APPROVAL');
      expect(notifications[0]!.title).toContain('Nair Mobility Hub');
      expect(notifications[0]!.body).toContain('Priya Nair');

      const suspendedNotifications = await prisma.notification.count({
        where: { recipientId: { not: admin.id } },
      });
      expect(suspendedNotifications).toBe(0);
    });
  });

  describe('Role guards & requireApprovedOwner middleware', () => {
    function buildProtectedOwnerTestApp() {
      const testApp = express();
      testApp.get(
        '/test/owner-fleet',
        requireAuth,
        requireRole('OWNER'),
        requireApprovedOwner,
        (_req, res) => {
          res.status(200).json({ ok: true });
        },
      );
      testApp.use(errorHandler);
      return testApp;
    }

    it('blocks PENDING, CHANGES_REQUESTED, and REJECTED owners with 403 OWNER_NOT_APPROVED, and allows APPROVED owners', async () => {
      const guardApp = buildProtectedOwnerTestApp();
      const owner = await seedUser({ email: 'guard-owner@drivo.test', role: 'OWNER' });
      const business = await prisma.ownerBusiness.create({
        data: {
          userId: owner.id,
          businessName: 'Guard Motors',
          businessAddress: '88 Park Street, Kolkata',
          phone: '+91 9000011111',
          status: 'PENDING',
        },
      });
      const accessToken = await loginAs('guard-owner@drivo.test');

      for (const blockedStatus of ['PENDING', 'CHANGES_REQUESTED', 'REJECTED'] as const) {
        await prisma.ownerBusiness.update({
          where: { id: business.id },
          data: { status: blockedStatus },
        });
        const denied = await request(guardApp)
          .get('/test/owner-fleet')
          .set('Authorization', `Bearer ${accessToken}`);
        expect(denied.status).toBe(403);
        expect(denied.body.error.code).toBe('OWNER_NOT_APPROVED');
      }

      await prisma.ownerBusiness.update({
        where: { id: business.id },
        data: { status: 'APPROVED' },
      });
      const allowed = await request(guardApp)
        .get('/test/owner-fleet')
        .set('Authorization', `Bearer ${accessToken}`);
      expect(allowed.status).toBe(200);
      expect(allowed.body).toEqual({ ok: true });
    });

    it('forbids CUSTOMER from accessing Admin and Owner endpoints', async () => {
      await seedUser({ email: 'cust@drivo.test', role: 'CUSTOMER' });
      const customerToken = await loginAs('cust@drivo.test');

      const adminList = await request(app)
        .get('/api/v1/admin/owner-applications')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(adminList.status).toBe(403);
      expect(adminList.body.error.code).toBe('FORBIDDEN');

      const adminNotifications = await request(app)
        .get('/api/v1/admin/notifications')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(adminNotifications.status).toBe(403);
      expect(adminNotifications.body.error.code).toBe('FORBIDDEN');

      const ownerProfile = await request(app)
        .get('/api/v1/owner/business')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(ownerProfile.status).toBe(403);
      expect(ownerProfile.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('Admin review transitions, optimistic locking, resubmission & notifications', () => {
    it('supports request-changes -> owner resubmit -> approve, blocks non-CHANGES_REQUESTED edits and double-approve 409', async () => {
      const admin = await seedUser({ email: 'admin@drivo.test', role: 'ADMIN' });
      const owner = await seedUser({
        email: 'owner@drivo.test',
        fullName: 'Vikram Shah',
        role: 'OWNER',
      });
      const business = await prisma.ownerBusiness.create({
        data: {
          userId: owner.id,
          businessName: 'Shah Fleets',
          businessAddress: '12 Ring Road',
          phone: '+91 9123456789',
          status: 'PENDING',
        },
      });

      const adminToken = await loginAs('admin@drivo.test');
      const ownerToken = await loginAs('owner@drivo.test');

      // Cannot resubmit while still PENDING
      const prematureEdit = await request(app)
        .patch('/api/v1/owner/business')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          businessName: 'Shah Premium Fleets',
          businessAddress: '12 Ring Road, Surat',
          phone: '+91 9123456789',
        });
      expect(prematureEdit.status).toBe(409);
      expect(prematureEdit.body.error.code).toBe('INVALID_STATUS_TRANSITION');

      // Admin requests changes
      const reqChangesRes = await request(app)
        .post(`/api/v1/admin/owner-applications/${business.id}/request-changes`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          message: 'Please include your city and PIN code in the business address.',
          fields: ['businessAddress'],
          version: 1,
        });
      expect(reqChangesRes.status).toBe(200);
      expect(reqChangesRes.body.data.application.status).toBe('CHANGES_REQUESTED');
      expect(reqChangesRes.body.data.application.version).toBe(2);
      expect(mailMocks.sendOwnerChangesRequestedEmail).toHaveBeenCalledTimes(1);

      // Owner inspects profile and sees flaggedFields + reviewMessage
      const ownerGetRes = await request(app)
        .get('/api/v1/owner/business')
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(ownerGetRes.status).toBe(200);
      expect(ownerGetRes.body.data.status).toBe('CHANGES_REQUESTED');
      expect(ownerGetRes.body.data.flaggedFields).toEqual(['businessAddress']);

      // Owner resubmits updated address
      const resubmitRes = await request(app)
        .patch('/api/v1/owner/business')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          businessName: 'Shah Fleets',
          businessAddress: '12 Ring Road, Surat 395002',
          phone: '+91 9123456789',
        });
      expect(resubmitRes.status).toBe(200);
      expect(resubmitRes.body.data.status).toBe('PENDING');
      expect(resubmitRes.body.data.flaggedFields).toEqual([]);
      expect(resubmitRes.body.data.version).toBe(3);
      expect(mailMocks.sendAdminOwnerResubmittedEmail).toHaveBeenCalledTimes(1);

      // Admin sees OWNER_RESUBMITTED notification
      const notifRes = await request(app)
        .get('/api/v1/admin/notifications')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(notifRes.status).toBe(200);
      expect(notifRes.body.data.unreadCount).toBe(1);
      expect(notifRes.body.data.notifications[0].type).toBe('OWNER_RESUBMITTED');

      // Stale version fails with 409
      const staleApprove = await request(app)
        .post(`/api/v1/admin/owner-applications/${business.id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ version: 2 });
      expect(staleApprove.status).toBe(409);

      // Correct version approves owner
      const approveRes = await request(app)
        .post(`/api/v1/admin/owner-applications/${business.id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ version: 3 });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.application.status).toBe('APPROVED');
      expect(approveRes.body.data.application.version).toBe(4);
      expect(mailMocks.sendOwnerApprovedEmail).toHaveBeenCalledTimes(1);

      // Double approve returns 409 CONFLICT
      const doubleApprove = await request(app)
        .post(`/api/v1/admin/owner-applications/${business.id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ version: 4 });
      expect(doubleApprove.status).toBe(409);

      // Mark notification read updates unreadCount to 0
      const notifId = notifRes.body.data.notifications[0].id as string;
      const markReadRes = await request(app)
        .patch(`/api/v1/admin/notifications/${notifId}/read`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(markReadRes.status).toBe(200);
      expect(markReadRes.body.data.readAt).toBeTruthy();

      const notifAfterRead = await request(app)
        .get('/api/v1/admin/notifications')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(notifAfterRead.status).toBe(200);
      expect(notifAfterRead.body.data.unreadCount).toBe(0);

      // Verify full review timeline recorded
      const detailRes = await request(app)
        .get(`/api/v1/admin/owner-applications/${business.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.application.reviewedBy.id).toBe(admin.id);
      expect(detailRes.body.data.reviewEvents.length).toBe(3);
    });

    it('rejects PENDING owner, blocks further resubmission, records reason, and sends rejection email', async () => {
      await seedUser({ email: 'admin@drivo.test', role: 'ADMIN' });
      const owner = await seedUser({ email: 'reject-owner@drivo.test', role: 'OWNER' });
      const business = await prisma.ownerBusiness.create({
        data: {
          userId: owner.id,
          businessName: 'Unverified Motors',
          businessAddress: '99 Nowhere Lane',
          phone: '+91 9876500000',
          status: 'PENDING',
        },
      });

      const ownerToken = await loginAs('reject-owner@drivo.test');
      const adminToken = await loginAs('admin@drivo.test');

      const rejectRes = await request(app)
        .post(`/api/v1/admin/owner-applications/${business.id}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Unable to verify commercial registration details.',
          version: 1,
        });
      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.data.application.status).toBe('REJECTED');
      expect(rejectRes.body.data.application.reviewMessage).toBe(
        'Unable to verify commercial registration details.',
      );
      expect(mailMocks.sendOwnerRejectedEmail).toHaveBeenCalledTimes(1);

      const ownerCheckAfterReject = await request(app)
        .get('/api/v1/owner/business')
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(ownerCheckAfterReject.status).toBe(200);
      expect(ownerCheckAfterReject.body.data.status).toBe('REJECTED');
      expect(ownerCheckAfterReject.body.data.reviewMessage).toBe(
        'Unable to verify commercial registration details.',
      );

      const resubmitRejected = await request(app)
        .patch('/api/v1/owner/business')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          businessName: 'Unverified Motors',
          businessAddress: '99 Nowhere Lane, City',
          phone: '+91 9876500000',
        });
      expect(resubmitRejected.status).toBe(409);
      expect(resubmitRejected.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    });
  });
});
