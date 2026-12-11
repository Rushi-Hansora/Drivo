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
  };
});

vi.mock('../src/modules/mail/mail.service', () => mailMocks);

import { runAuthCleanup } from '../scripts/auth-cleanup';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { hashPassword } from '../src/modules/auth/password.service';
import { resetAuthRateLimiters } from '../src/modules/auth/rate-limiters';
import { hashToken } from '../src/modules/auth/token.service';

const ORIGIN = 'http://localhost:3000';
const VALID_PASSWORD = 'ValidStrongPassword2026!';
const NEW_PASSWORD = 'BrandNewStrongPassword2026!';

describe('Phase B — Account Flows, Mail Notifications, Sessions & Admin Controls', () => {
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
    role?: 'CUSTOMER' | 'STAFF' | 'ADMIN';
    status?: 'INVITED' | 'ACTIVE' | 'SUSPENDED';
    emailVerifiedAt?: Date | null;
  }) {
    const email = overrides?.email ?? 'customer@drivo.test';
    const passwordHash = await hashPassword(VALID_PASSWORD);
    return prisma.user.create({
      data: {
        fullName: 'Test User',
        email,
        passwordHash,
        role: overrides?.role ?? 'CUSTOMER',
        status: overrides?.status ?? 'ACTIVE',
        emailVerifiedAt: overrides?.emailVerifiedAt ?? null,
      },
    });
  }

  describe('Registration & Email Verification', () => {
    it('registers CUSTOMER (202), rejects role injection (400), and returns identical 202 for duplicate email', async () => {
      const roleInjection = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Malicious User',
        email: 'bad@drivo.test',
        password: VALID_PASSWORD,
        role: 'ADMIN',
      });
      expect(roleInjection.status).toBe(400);
      expect(roleInjection.body.error.code).toBe('VALIDATION_ERROR');

      const reg1 = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Jane Customer',
        email: 'jane@drivo.test',
        password: VALID_PASSWORD,
      });
      expect(reg1.status).toBe(202);
      expect(mailMocks.sendVerificationEmail).toHaveBeenCalledTimes(1);

      const user = await prisma.user.findUniqueOrThrow({ where: { email: 'jane@drivo.test' } });
      expect(user.role).toBe('CUSTOMER');
      expect(user.status).toBe('ACTIVE');
      expect(user.emailVerifiedAt).toBeNull();

      // Duplicate registration returns identical 202 body and creates no second user
      const reg2 = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Jane Impostor',
        email: 'JANE@drivo.test',
        password: VALID_PASSWORD,
      });
      expect(reg2.status).toBe(202);
      expect(reg2.body).toEqual(reg1.body);
      expect(mailMocks.sendExistingEmailRegistrationNotice).toHaveBeenCalledWith('jane@drivo.test');
      expect(await prisma.user.count({ where: { email: 'jane@drivo.test' } })).toBe(1);
    });

    it('rejects common passwords and passwords containing email local part', async () => {
      const common = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Weak User',
        email: 'weak@drivo.test',
        password: 'password1234',
      });
      expect(common.status).toBe(400);

      const containsEmail = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Weak User',
        email: 'alexander@drivo.test',
        password: 'MyAlexanderPassword2026!',
      });
      expect(containsEmail.status).toBe(400);
    });

    it('verifies email once, rejects reuse/expired links, and invalidates prior tokens on resend', async () => {
      await request(app).post('/api/v1/auth/register').send({
        fullName: 'Verify User',
        email: 'verify@drivo.test',
        password: VALID_PASSWORD,
      });

      const firstToken = mailMocks.sendVerificationEmail.mock.calls[0]![2] as string;

      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: 'verify@drivo.test',
        password: VALID_PASSWORD,
      });
      const accessToken = loginRes.body.accessToken as string;

      // Resend verification invalidates firstToken and issues secondToken
      const resendRes = await request(app)
        .post('/api/v1/auth/resend-verification')
        .set('Authorization', `Bearer ${accessToken}`);
      expect(resendRes.status).toBe(202);
      expect(mailMocks.sendVerificationEmail).toHaveBeenCalledTimes(2);
      const secondToken = mailMocks.sendVerificationEmail.mock.calls[1]![2] as string;

      const oldVerify = await request(app)
        .post('/api/v1/auth/verify-email')
        .send({ token: firstToken });
      expect(oldVerify.status).toBe(400);
      expect(oldVerify.body.error.code).toBe('INVALID_OR_EXPIRED_LINK');

      const okVerify = await request(app)
        .post('/api/v1/auth/verify-email')
        .send({ token: secondToken });
      expect(okVerify.status).toBe(200);

      // Reuse fails
      const reuseVerify = await request(app)
        .post('/api/v1/auth/verify-email')
        .send({ token: secondToken });
      expect(reuseVerify.status).toBe(400);
      expect(reuseVerify.body.error.code).toBe('INVALID_OR_EXPIRED_LINK');

      const meRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${accessToken}`);
      expect(meRes.body.user.emailVerified).toBe(true);
    });
  });

  describe('Change Password & Sessions List/Revoke', () => {
    it('lists active sessions, revokes own session (204), and returns 404 for another user session', async () => {
      const userA = await seedUser({ email: 'usera@drivo.test' });
      const userB = await seedUser({ email: 'userb@drivo.test' });

      const loginA1 = await request(app).post('/api/v1/auth/login').send({
        email: userA.email,
        password: VALID_PASSWORD,
      });
      const loginA2 = await request(app).post('/api/v1/auth/login').send({
        email: userA.email,
        password: VALID_PASSWORD,
      });
      const loginB = await request(app).post('/api/v1/auth/login').send({
        email: userB.email,
        password: VALID_PASSWORD,
      });

      const listRes = await request(app)
        .get('/api/v1/auth/sessions')
        .set('Authorization', `Bearer ${loginA1.body.accessToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.sessions).toHaveLength(2);
      const currentSessions = listRes.body.sessions.filter((s: { current: boolean }) => s.current);
      expect(currentSessions).toHaveLength(1);

      const otherSessionOfA = listRes.body.sessions.find((s: { current: boolean }) => !s.current)!;

      // User B cannot revoke User A's session (404)
      const crossRevoke = await request(app)
        .delete(`/api/v1/auth/sessions/${otherSessionOfA.id}`)
        .set('Authorization', `Bearer ${loginB.body.accessToken}`);
      expect(crossRevoke.status).toBe(404);

      // User A revokes their other session
      const selfRevoke = await request(app)
        .delete(`/api/v1/auth/sessions/${otherSessionOfA.id}`)
        .set('Authorization', `Bearer ${loginA1.body.accessToken}`);
      expect(selfRevoke.status).toBe(204);

      const a2Me = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${loginA2.body.accessToken}`);
      expect(a2Me.status).toBe(401);
    });

    it('change-password rejects wrong currentPassword (401) and on success revokes other sessions while keeping current alive', async () => {
      const user = await seedUser({ email: 'changepass@drivo.test' });
      const s1 = await request(app).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });
      const s2 = await request(app).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });

      const wrongCurrent = await request(app)
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${s1.body.accessToken}`)
        .send({ currentPassword: 'WrongCurrentPassword!', newPassword: NEW_PASSWORD });
      expect(wrongCurrent.status).toBe(401);
      expect(wrongCurrent.body.error.code).toBe('INVALID_CREDENTIALS');

      const okChange = await request(app)
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${s1.body.accessToken}`)
        .send({ currentPassword: VALID_PASSWORD, newPassword: NEW_PASSWORD });
      expect(okChange.status).toBe(200);
      expect(mailMocks.sendPasswordChangedEmail).toHaveBeenCalledTimes(1);

      // Current session remains valid
      const s1Me = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${s1.body.accessToken}`);
      expect(s1Me.status).toBe(200);

      // Other session is revoked
      const s2Me = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${s2.body.accessToken}`);
      expect(s2Me.status).toBe(401);
    });
  });

  describe('Forgot & Reset Password', () => {
    it('returns identical 202 for known and unknown emails, resets password once, and revokes all sessions', async () => {
      const user = await seedUser({ email: 'reset@drivo.test', emailVerifiedAt: null });
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });

      const unknownForgot = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'unknown@drivo.test' });
      const knownForgot = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: user.email });

      expect(unknownForgot.status).toBe(202);
      expect(knownForgot.status).toBe(202);
      expect(unknownForgot.body).toEqual(knownForgot.body);
      expect(mailMocks.sendPasswordResetEmail).toHaveBeenCalledTimes(1);

      const rawResetToken = mailMocks.sendPasswordResetEmail.mock.calls[0]![2] as string;

      const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
        token: rawResetToken,
        newPassword: NEW_PASSWORD,
      });
      expect(resetRes.status).toBe(200);
      expect(mailMocks.sendPasswordResetConfirmationEmail).toHaveBeenCalledTimes(1);

      // Reuse rejected
      const reuseReset = await request(app).post('/api/v1/auth/reset-password').send({
        token: rawResetToken,
        newPassword: 'AnotherStrongPassword2026!',
      });
      expect(reuseReset.status).toBe(400);
      expect(reuseReset.body.error.code).toBe('INVALID_OR_EXPIRED_LINK');

      // Existing session revoked and email marked verified
      const meAfterReset = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${loginRes.body.accessToken}`);
      expect(meAfterReset.status).toBe(401);

      const updatedUser = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(updatedUser.emailVerifiedAt).not.toBeNull();
    });
  });

  describe('Admin Staff Invite, Accept Invite, Suspend/Reactivate & Reauth', () => {
    it('enforces ADMIN role + recent auth, invites staff, accepts invite once, and handles suspension', async () => {
      const admin = await seedUser({ email: 'admin@drivo.test', role: 'ADMIN' });
      const customer = await seedUser({ email: 'cust@drivo.test', role: 'CUSTOMER' });

      const custLogin = await request(app).post('/api/v1/auth/login').send({
        email: customer.email,
        password: VALID_PASSWORD,
      });
      const adminLogin = await request(app).post('/api/v1/auth/login').send({
        email: admin.email,
        password: VALID_PASSWORD,
      });

      // Non-admin blocked (403)
      const custInvite = await request(app)
        .post('/api/v1/admin/staff/invite')
        .set('Authorization', `Bearer ${custLogin.body.accessToken}`)
        .send({ email: 'staff1@drivo.test', fullName: 'Staff One' });
      expect(custInvite.status).toBe(403);
      expect(custInvite.body.error.code).toBe('FORBIDDEN');

      // Admin with stale authenticatedAt (> 15m) blocked (403 REAUTH_REQUIRED)
      await prisma.session.updateMany({
        where: { userId: admin.id },
        data: { authenticatedAt: new Date(Date.now() - 20 * 60 * 1000) },
      });
      const staleInvite = await request(app)
        .post('/api/v1/admin/staff/invite')
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .send({ email: 'staff1@drivo.test', fullName: 'Staff One' });
      expect(staleInvite.status).toBe(403);
      expect(staleInvite.body.error.code).toBe('REAUTH_REQUIRED');

      // Fresh authenticatedAt allows invite
      await prisma.session.updateMany({
        where: { userId: admin.id },
        data: { authenticatedAt: new Date() },
      });
      const inviteRes = await request(app)
        .post('/api/v1/admin/staff/invite')
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .send({ email: 'staff1@drivo.test', fullName: 'Staff One' });
      expect(inviteRes.status).toBe(201);
      expect(inviteRes.body.user.status).toBe('INVITED');
      expect(inviteRes.body.user.role).toBe('STAFF');

      // Inviting an existing email -> 409 CONFLICT
      const dupInvite = await request(app)
        .post('/api/v1/admin/staff/invite')
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .send({ email: 'staff1@drivo.test', fullName: 'Staff Dup' });
      expect(dupInvite.status).toBe(409);
      expect(dupInvite.body.error.code).toBe('CONFLICT');

      // Accept invite once
      const rawInviteToken = mailMocks.sendStaffInviteEmail.mock.calls[0]![2] as string;
      const acceptRes = await request(app).post('/api/v1/auth/accept-invite').send({
        token: rawInviteToken,
        password: NEW_PASSWORD,
      });
      expect(acceptRes.status).toBe(200);

      const reuseAccept = await request(app).post('/api/v1/auth/accept-invite').send({
        token: rawInviteToken,
        password: NEW_PASSWORD,
      });
      expect(reuseAccept.status).toBe(400);
      expect(reuseAccept.body.error.code).toBe('INVALID_OR_EXPIRED_LINK');

      // Staff can now log in
      const staffLogin = await request(app).post('/api/v1/auth/login').send({
        email: 'staff1@drivo.test',
        password: NEW_PASSWORD,
      });
      expect(staffLogin.status).toBe(200);
      expect(staffLogin.body.user.role).toBe('STAFF');

      // Admin cannot suspend themselves
      const selfSuspend = await request(app)
        .patch(`/api/v1/admin/users/${admin.id}/status`)
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .send({ status: 'SUSPENDED' });
      expect(selfSuspend.status).toBe(403);

      // Admin suspending customer revokes their active sessions immediately
      const suspendCust = await request(app)
        .patch(`/api/v1/admin/users/${customer.id}/status`)
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .send({ status: 'SUSPENDED' });
      expect(suspendCust.status).toBe(200);
      expect(suspendCust.body.user.status).toBe('SUSPENDED');

      const custMeAfterSuspend = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${custLogin.body.accessToken}`);
      expect(custMeAfterSuspend.status).toBe(401);
      expect(custMeAfterSuspend.body.error.code).toBe('SESSION_REVOKED');

      // Reactivate customer
      const reactivate = await request(app)
        .patch(`/api/v1/admin/users/${customer.id}/status`)
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .send({ status: 'ACTIVE' });
      expect(reactivate.status).toBe(200);
      expect(reactivate.body.user.status).toBe('ACTIVE');

      // Cleanup script removes stale records while preserving recent ones
      const oldDate = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000);
      await prisma.session.create({
        data: {
          userId: customer.id,
          expiresAt: oldDate,
          authenticatedAt: oldDate,
        },
      });
      await prisma.verificationToken.create({
        data: {
          userId: customer.id,
          purpose: 'EMAIL_VERIFY',
          tokenHash: hashToken('old-cleanup-token'),
          expiresAt: oldDate,
        },
      });
      await prisma.securityEvent.create({
        data: {
          userId: customer.id,
          type: 'LOGIN_FAILED',
          createdAt: oldDate,
        },
      });

      const cleanupRes = await runAuthCleanup();
      expect(cleanupRes.deletedSessions).toBe(1);
      expect(cleanupRes.deletedVerificationTokens).toBe(1);
      expect(cleanupRes.deletedSecurityEvents).toBe(1);

      // Recent staff session still survives
      const staffMe = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${staffLogin.body.accessToken}`);
      expect(staffMe.status).toBe(200);
      expect(ORIGIN).toBeTruthy();
    });
  });
});
