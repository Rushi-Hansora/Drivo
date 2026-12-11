import { PassThrough } from 'node:stream';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import pino from 'pino';
import pinoHttp from 'pino-http';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const dotenv = require('dotenv') as typeof import('dotenv');
  dotenv.config();
  process.env.CORS_ALLOWED_ORIGINS = 'http://localhost:3000,http://localhost:3001';
  if (process.env.TEST_DATABASE_URL) {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  }
});

import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { LOG_REDACT_CONFIG } from '../src/config/logger';
import { prisma } from '../src/config/prisma';
import { authRouter } from '../src/modules/auth/auth.routes';
import { requireAuth, requireRole } from '../src/modules/auth/auth.middleware';
import { hashPassword } from '../src/modules/auth/password.service';
import { resetAuthRateLimiters } from '../src/modules/auth/rate-limiters';
import { hashToken } from '../src/modules/auth/token.service';

const ORIGIN = 'http://localhost:3000';
const VALID_PASSWORD = 'ValidStrongPassword2026!';

function extractRefreshCookie(setCookieHeaders: string[] | string | undefined): string {
  const list = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : setCookieHeaders
      ? [setCookieHeaders]
      : [];
  const target = list.find((c) => c.startsWith(`${env.REFRESH_COOKIE_NAME}=`));
  if (!target) {
    throw new Error('Refresh cookie not found in Set-Cookie header');
  }
  return target.split(';')[0]!;
}

function getCookieStringHeader(setCookieHeaders: string[] | string | undefined): string {
  const list = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : setCookieHeaders
      ? [setCookieHeaders]
      : [];
  const target = list.find((c) => c.startsWith(`${env.REFRESH_COOKIE_NAME}=`));
  if (!target) {
    throw new Error('Refresh cookie not found in Set-Cookie header');
  }
  return target;
}

describe('Phase A — Core Authentication, Sessions, CSRF & Rate Limits', () => {
  const app = createApp();
  // Mount test-only protected role routes on a wrapper app sharing core auth
  const roleTestApp = express();
  roleTestApp.use(app);
  const adminRouter = express.Router();
  adminRouter.get('/admin-check', requireAuth, requireRole('ADMIN'), (_req, res) => {
    res.status(200).json({ ok: true });
  });
  adminRouter.get('/staff-check', requireAuth, requireRole('STAFF', 'ADMIN'), (_req, res) => {
    res.status(200).json({ ok: true });
  });

  beforeAll(async () => {
    if (!env.DATABASE_URL.includes('test') && process.env.CI !== 'true') {
      throw new Error(
        `Refusing to run destructive test cleanup against non-test DB: ${env.DATABASE_URL}`,
      );
    }
    await prisma.$connect();
  });

  beforeEach(async () => {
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
    password?: string | null;
  }) {
    const email = overrides?.email ?? 'alice@drivo.test';
    const passwordHash =
      overrides?.password === null
        ? null
        : await hashPassword(overrides?.password ?? VALID_PASSWORD);
    return prisma.user.create({
      data: {
        fullName: 'Alice Driver',
        email,
        passwordHash,
        role: overrides?.role ?? 'CUSTOMER',
        status: overrides?.status ?? 'ACTIVE',
      },
    });
  }

  describe('Login behavior & rate limiting', () => {
    it('disables /auth/dev-login outside development mode (returns 404)', async () => {
      const res = await request(app).post('/api/v1/auth/dev-login').send({ role: 'ADMIN' });
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
    });

    it('logs in ACTIVE user, sets HttpOnly/SameSite=Strict/Path cookie, and omits raw refresh token from body', async () => {
      await seedUser({ email: 'alice@drivo.test' });

      const res = await request(app).post('/api/v1/auth/login').send({
        email: '  ALICE@drivo.test ',
        password: VALID_PASSWORD,
      });

      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.tokenType).toBe('Bearer');
      expect(res.body.expiresIn).toBe(env.ACCESS_TOKEN_TTL_SECONDS);
      expect(res.body.user).toEqual({
        id: expect.any(String),
        fullName: 'Alice Driver',
        email: 'alice@drivo.test',
        role: 'CUSTOMER',
        emailVerified: false,
      });
      expect(res.body.refreshToken).toBeUndefined();

      const cookieHeader = getCookieStringHeader(res.headers['set-cookie']);
      expect(cookieHeader).toContain('HttpOnly');
      expect(cookieHeader).toContain('SameSite=Strict');
      expect(cookieHeader).toContain('Path=/api/v1/auth');

      const rawToken = extractRefreshCookie(res.headers['set-cookie']).split('=')[1]!;
      const dbToken = await prisma.refreshToken.findUnique({
        where: { tokenHash: hashToken(rawToken) },
      });
      expect(dbToken).not.toBeNull();

      // Access token must not contain role, email, or PII
      const decoded = jwt.decode(res.body.accessToken) as Record<string, unknown>;
      expect(decoded.role).toBeUndefined();
      expect(decoded.email).toBeUndefined();
      expect(decoded.sub).toBe(res.body.user.id);
      expect(decoded.sid).toEqual(expect.any(String));
      expect(decoded.jti).toEqual(expect.any(String));
    });

    it('returns identical 401 INVALID_CREDENTIALS for wrong password and unknown email', async () => {
      await seedUser({ email: 'alice@drivo.test' });

      const wrongPass = await request(app).post('/api/v1/auth/login').send({
        email: 'alice@drivo.test',
        password: 'WrongPassword12345!',
      });
      const unknownEmail = await request(app).post('/api/v1/auth/login').send({
        email: 'nobody@drivo.test',
        password: 'WrongPassword12345!',
      });

      expect(wrongPass.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPass.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(unknownEmail.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(wrongPass.body.error.message).toBe(unknownEmail.body.error.message);
    });

    it('returns 403 ACCOUNT_SUSPENDED for suspended user with correct password, and 401 for INVITED user', async () => {
      await seedUser({ email: 'suspended@drivo.test', status: 'SUSPENDED' });
      await seedUser({ email: 'invited@drivo.test', status: 'INVITED', password: null });

      const suspRes = await request(app).post('/api/v1/auth/login').send({
        email: 'suspended@drivo.test',
        password: VALID_PASSWORD,
      });
      expect(suspRes.status).toBe(403);
      expect(suspRes.body.error.code).toBe('ACCOUNT_SUSPENDED');

      const invRes = await request(app).post('/api/v1/auth/login').send({
        email: 'invited@drivo.test',
        password: VALID_PASSWORD,
      });
      expect(invRes.status).toBe(401);
      expect(invRes.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('rate limits on the 6th failed login for the same email within 15 minutes with Retry-After', async () => {
      await seedUser({ email: 'ratelimit@drivo.test' });

      for (let i = 0; i < 5; i += 1) {
        const res = await request(app).post('/api/v1/auth/login').send({
          email: 'ratelimit@drivo.test',
          password: 'WrongPassword12345!',
        });
        expect(res.status).toBe(401);
      }

      const sixth = await request(app).post('/api/v1/auth/login').send({
        email: 'ratelimit@drivo.test',
        password: 'WrongPassword12345!',
      });
      expect(sixth.status).toBe(429);
      expect(sixth.body.error.code).toBe('RATE_LIMITED');
      expect(sixth.headers['retry-after']).toBeDefined();
    });
  });

  describe('Access tokens & authorization middleware', () => {
    it('enforces AUTH_REQUIRED, INVALID_TOKEN (alg:none/bad secret/iss/aud), and TOKEN_EXPIRED', async () => {
      const user = await seedUser();
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });
      const validDecoded = jwt.decode(loginRes.body.accessToken) as { sid: string };

      const noAuth = await request(app).get('/api/v1/auth/me');
      expect(noAuth.status).toBe(401);
      expect(noAuth.body.error.code).toBe('AUTH_REQUIRED');

      const algNoneToken = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${Buffer.from(
        JSON.stringify({
          sub: user.id,
          sid: validDecoded.sid,
          iss: env.JWT_ISSUER,
          aud: env.JWT_AUDIENCE,
        }),
      ).toString('base64url')}.`;

      const algNoneRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${algNoneToken}`);
      expect(algNoneRes.status).toBe(401);
      expect(algNoneRes.body.error.code).toBe('INVALID_TOKEN');

      const wrongSecret = jwt.sign(
        { sid: validDecoded.sid },
        'wrong_secret_key_for_testing_12345',
        {
          algorithm: 'HS256',
          issuer: env.JWT_ISSUER,
          audience: env.JWT_AUDIENCE,
          subject: user.id,
          jwtid: 'jti-1',
        },
      );
      const wrongSecretRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${wrongSecret}`);
      expect(wrongSecretRes.status).toBe(401);
      expect(wrongSecretRes.body.error.code).toBe('INVALID_TOKEN');

      const wrongIss = jwt.sign({ sid: validDecoded.sid }, env.JWT_ACCESS_SECRET, {
        algorithm: 'HS256',
        issuer: 'wrong-issuer',
        audience: env.JWT_AUDIENCE,
        subject: user.id,
        jwtid: 'jti-2',
      });
      const wrongIssRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${wrongIss}`);
      expect(wrongIssRes.status).toBe(401);
      expect(wrongIssRes.body.error.code).toBe('INVALID_TOKEN');

      const expired = jwt.sign({ sid: validDecoded.sid }, env.JWT_ACCESS_SECRET, {
        algorithm: 'HS256',
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        subject: user.id,
        jwtid: 'jti-3',
        expiresIn: -30,
      });
      const expiredRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${expired}`);
      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body.error.code).toBe('TOKEN_EXPIRED');
    });

    it('rejects revoked session and suspended user immediately, and reads role dynamically from DB', async () => {
      const user = await seedUser({ role: 'CUSTOMER' });
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });
      const token = loginRes.body.accessToken as string;

      // Role check with standalone express router using requireAuth + requireRole
      const testWrapper = express();
      testWrapper.get('/admin-only', requireAuth, requireRole('ADMIN'), (_req, res) => {
        res.status(200).json({ ok: true });
      });

      const forbiddenRes = await request(testWrapper)
        .get('/admin-only')
        .set('Authorization', `Bearer ${token}`);
      expect(forbiddenRes.status).toBe(403);

      // Promote role in DB without re-issuing token
      await prisma.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
      const promotedRes = await request(testWrapper)
        .get('/admin-only')
        .set('Authorization', `Bearer ${token}`);
      expect(promotedRes.status).toBe(200);

      // Suspend user while token is otherwise unexpired
      await prisma.user.update({ where: { id: user.id }, data: { status: 'SUSPENDED' } });
      const suspendedTokenRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(suspendedTokenRes.status).toBe(401);
      expect(suspendedTokenRes.body.error.code).toBe('SESSION_REVOKED');
    });
  });

  describe('Refresh rotation, CSRF, grace window, reuse detection & concurrency', () => {
    it('blocks /auth/refresh when Origin is missing/wrong or X-Requested-With is missing', async () => {
      const user = await seedUser();
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });
      const cookie = extractRefreshCookie(loginRes.headers['set-cookie']);

      const noOrigin = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie)
        .set('X-Requested-With', 'drivo');
      expect(noOrigin.status).toBe(403);
      expect(noOrigin.body.error.code).toBe('CSRF_REJECTED');

      const badOrigin = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie)
        .set('Origin', 'https://evil.example.com')
        .set('X-Requested-With', 'drivo');
      expect(badOrigin.status).toBe(403);
      expect(badOrigin.body.error.code).toBe('CSRF_REJECTED');

      const noHeader = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie)
        .set('Origin', ORIGIN);
      expect(noHeader.status).toBe(403);
      expect(noHeader.body.error.code).toBe('CSRF_REJECTED');
    });

    it('rotates refresh token keeping expiresAt equal to session.expiresAt, and handles grace window + reuse detection', async () => {
      const user = await seedUser();
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });
      const cookie1 = extractRefreshCookie(loginRes.headers['set-cookie']);
      const raw1 = cookie1.split('=')[1]!;
      const sessionBefore = await prisma.session.findFirstOrThrow({ where: { userId: user.id } });

      // 1st refresh: rotates token1 -> token2
      const refresh1 = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie1)
        .set('Origin', ORIGIN)
        .set('X-Requested-With', 'drivo');
      expect(refresh1.status).toBe(200);
      const cookie2 = extractRefreshCookie(refresh1.headers['set-cookie']);
      const raw2 = cookie2.split('=')[1]!;
      expect(raw2).not.toBe(raw1);

      const dbToken1 = await prisma.refreshToken.findUniqueOrThrow({
        where: { tokenHash: hashToken(raw1) },
      });
      const dbToken2 = await prisma.refreshToken.findUniqueOrThrow({
        where: { tokenHash: hashToken(raw2) },
      });
      expect(dbToken1.status).toBe('USED');
      expect(dbToken2.status).toBe('ACTIVE');
      expect(dbToken2.expiresAt.getTime()).toBe(sessionBefore.expiresAt.getTime());

      // Reuse token1 WITHIN grace window while token2 is still ACTIVE -> grace reissue (token3), token2 becomes REVOKED
      const graceRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie1)
        .set('Origin', ORIGIN)
        .set('X-Requested-With', 'drivo');
      expect(graceRes.status).toBe(200);
      const cookie3 = extractRefreshCookie(graceRes.headers['set-cookie']);

      const dbToken2AfterGrace = await prisma.refreshToken.findUniqueOrThrow({
        where: { id: dbToken2.id },
      });
      expect(dbToken2AfterGrace.status).toBe('REVOKED');

      // Presenting grace-revoked token2 later -> reuse detected -> revokes session
      const reuseRevoked = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie2)
        .set('Origin', ORIGIN)
        .set('X-Requested-With', 'drivo');
      expect(reuseRevoked.status).toBe(401);
      expect(reuseRevoked.body.error.code).toBe('SESSION_REVOKED');

      const revokedSession = await prisma.session.findUniqueOrThrow({
        where: { id: sessionBefore.id },
      });
      expect(revokedSession.revokedAt).not.toBeNull();
      expect(revokedSession.revokeReason).toBe('REUSE_DETECTED');

      // Even token3 is now rejected because session was revoked
      const afterRevoke = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie3)
        .set('Origin', ORIGIN)
        .set('X-Requested-With', 'drivo');
      expect(afterRevoke.status).toBe(401);
    });

    it('detects reuse outside the grace window and revokes the session', async () => {
      const user = await seedUser();
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });
      const cookie1 = extractRefreshCookie(loginRes.headers['set-cookie']);
      const raw1 = cookie1.split('=')[1]!;

      await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie1)
        .set('Origin', ORIGIN)
        .set('X-Requested-With', 'drivo');

      // Age token1.usedAt past REFRESH_GRACE_SECONDS
      await prisma.refreshToken.update({
        where: { tokenHash: hashToken(raw1) },
        data: { usedAt: new Date(Date.now() - (env.REFRESH_GRACE_SECONDS + 10) * 1000) },
      });

      const reuseRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie1)
        .set('Origin', ORIGIN)
        .set('X-Requested-With', 'drivo');
      expect(reuseRes.status).toBe(401);
      expect(reuseRes.body.error.code).toBe('SESSION_REVOKED');

      const event = await prisma.securityEvent.findFirst({
        where: { userId: user.id, type: 'REFRESH_REUSE_DETECTED' },
      });
      expect(event).not.toBeNull();
    });

    it('handles two concurrent refreshes with the same token safely (session survives, 1 ACTIVE token remains)', async () => {
      const user = await seedUser();
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });
      const cookie = extractRefreshCookie(loginRes.headers['set-cookie']);

      const [resA, resB] = await Promise.all([
        request(app)
          .post('/api/v1/auth/refresh')
          .set('Cookie', cookie)
          .set('Origin', ORIGIN)
          .set('X-Requested-With', 'drivo'),
        request(app)
          .post('/api/v1/auth/refresh')
          .set('Cookie', cookie)
          .set('Origin', ORIGIN)
          .set('X-Requested-With', 'drivo'),
      ]);

      expect(resA.status).toBe(200);
      expect(resB.status).toBe(200);

      const session = await prisma.session.findFirstOrThrow({ where: { userId: user.id } });
      expect(session.revokedAt).toBeNull();

      const activeTokens = await prisma.refreshToken.findMany({
        where: { sessionId: session.id, status: 'ACTIVE' },
      });
      expect(activeTokens).toHaveLength(1);
    });

    it('rejects refresh when session is past its 7-day expiry', async () => {
      const user = await seedUser();
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });
      const cookie = extractRefreshCookie(loginRes.headers['set-cookie']);

      await prisma.session.updateMany({
        where: { userId: user.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie)
        .set('Origin', ORIGIN)
        .set('X-Requested-With', 'drivo');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('SESSION_REVOKED');
    });
  });

  describe('Logout, logout-all & log redaction', () => {
    it('logout revokes session via cookie (even without access token) and clears cookie; logout-all revokes all sessions', async () => {
      const user = await seedUser();
      const login1 = await request(app).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });
      const login2 = await request(app).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });
      const cookie1 = extractRefreshCookie(login1.headers['set-cookie']);
      const cookie2 = extractRefreshCookie(login2.headers['set-cookie']);
      const access1 = login1.body.accessToken as string;
      const access2 = login2.body.accessToken as string;

      const logoutRes = await request(app)
        .post('/api/v1/auth/logout')
        .set('Cookie', cookie1)
        .set('Origin', ORIGIN)
        .set('X-Requested-With', 'drivo');
      expect(logoutRes.status).toBe(204);

      const me1AfterLogout = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${access1}`);
      expect(me1AfterLogout.status).toBe(401);

      const refreshAfterLogout = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie1)
        .set('Origin', ORIGIN)
        .set('X-Requested-With', 'drivo');
      expect(refreshAfterLogout.status).toBe(401);

      // Session 2 is still alive until logout-all
      const me2BeforeAll = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${access2}`);
      expect(me2BeforeAll.status).toBe(200);

      const logoutAllRes = await request(app)
        .post('/api/v1/auth/logout-all')
        .set('Authorization', `Bearer ${access2}`);
      expect(logoutAllRes.status).toBe(204);

      const refresh2AfterAll = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie2)
        .set('Origin', ORIGIN)
        .set('X-Requested-With', 'drivo');
      expect(refresh2AfterAll.status).toBe(401);
    });

    it('redacts sensitive headers and fields in Pino log output for login and refresh requests', async () => {
      const user = await seedUser({ email: 'loguser@drivo.test' });
      const logLines: string[] = [];
      const stream = new PassThrough();
      stream.on('data', (chunk: Buffer) => {
        logLines.push(chunk.toString('utf8'));
      });

      const testLogger = pino({ level: 'info', redact: LOG_REDACT_CONFIG }, stream);
      const testApp = express();
      testApp.use(cookieParser());
      testApp.use(pinoHttp({ logger: testLogger }));
      testApp.use('/api/v1/auth', authRouter);

      const loginRes = await request(testApp).post('/api/v1/auth/login').send({
        email: user.email,
        password: VALID_PASSWORD,
      });
      expect(loginRes.status).toBe(200);
      const cookie = extractRefreshCookie(loginRes.headers['set-cookie']);
      const rawRefresh = cookie.split('=')[1]!;
      const accessToken = loginRes.body.accessToken as string;

      testLogger.info(
        {
          password: VALID_PASSWORD,
          currentPassword: VALID_PASSWORD,
          newPassword: 'AnotherPassword2026!',
          accessToken,
          token: rawRefresh,
        },
        'auth-audit-check',
      );

      const refreshRes = await request(testApp)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie)
        .set('Origin', ORIGIN)
        .set('X-Requested-With', 'drivo');
      expect(refreshRes.status).toBe(200);
      const newRawRefresh = extractRefreshCookie(refreshRes.headers['set-cookie']).split('=')[1]!;

      const combined = logLines.join('');
      expect(combined).not.toContain(VALID_PASSWORD);
      expect(combined).not.toContain('AnotherPassword2026!');
      expect(combined).not.toContain(rawRefresh);
      expect(combined).not.toContain(newRawRefresh);
      expect(combined).not.toContain(accessToken);
      expect(combined).toContain('[REDACTED]');
    });
  });
});
