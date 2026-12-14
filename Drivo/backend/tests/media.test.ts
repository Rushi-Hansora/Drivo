import { v2 as cloudinary } from 'cloudinary';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindSession = vi.fn();

vi.hoisted(() => {
  process.env.CORS_ALLOWED_ORIGINS = 'http://localhost:3000,http://localhost:3001';
  process.env.JWT_ACCESS_SECRET =
    'test-secret-minimum-64-characters-long-for-drivo-media-unit-tests-2026';
});

vi.mock('../src/config/prisma', () => ({
  prisma: {
    session: {
      findUnique: (...args: unknown[]) => mockFindSession(...args),
    },
    $queryRaw: vi.fn(),
    $disconnect: vi.fn(),
  },
  checkDatabaseConnection: vi.fn().mockResolvedValue({ status: 'connected', latencyMs: 1 }),
}));

import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { signAccessToken } from '../src/modules/auth/token.service';

function mockActiveUserSession(userId: string, role: 'CUSTOMER' | 'STAFF' | 'ADMIN') {
  const sessionId = '11111111-1111-4111-8111-111111111111';
  mockFindSession.mockResolvedValue({
    id: sessionId,
    userId,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    authenticatedAt: new Date(),
    user: {
      id: userId,
      role,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  return signAccessToken(userId, sessionId);
}

describe('Cloudinary Media Module (/api/v1/media)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.CLOUDINARY_CLOUD_NAME = '';
    env.CLOUDINARY_API_KEY = '';
    env.CLOUDINARY_API_SECRET = '';
    env.CLOUDINARY_UPLOAD_FOLDER = 'drivo';
  });

  it('GET /api/v1/media/config exposes safe readiness status without secrets', async () => {
    const app = createApp();
    const unconfiguredRes = await request(app).get('/api/v1/media/config');
    expect(unconfiguredRes.status).toBe(200);
    expect(unconfiguredRes.body.data.configured).toBe(false);
    expect(unconfiguredRes.body.data.cloudName).toBeNull();

    env.CLOUDINARY_CLOUD_NAME = 'drivo-demo';
    env.CLOUDINARY_API_KEY = '1234567890';
    env.CLOUDINARY_API_SECRET = 'super-secret-value';

    const configuredRes = await request(app).get('/api/v1/media/config');
    expect(configuredRes.status).toBe(200);
    expect(configuredRes.body.data.configured).toBe(true);
    expect(configuredRes.body.data.cloudName).toBe('drivo-demo');
    expect(JSON.stringify(configuredRes.body)).not.toContain('super-secret-value');
    expect(JSON.stringify(configuredRes.body)).not.toContain('1234567890');
  });

  it('POST /api/v1/media/sign-upload enforces authentication, validation, and RBAC', async () => {
    const app = createApp();

    const unauth = await request(app).post('/api/v1/media/sign-upload').send({ purpose: 'AVATAR' });
    expect(unauth.status).toBe(401);

    const customerToken = mockActiveUserSession('cust-1', 'CUSTOMER');

    const badMime = await request(app)
      .post('/api/v1/media/sign-upload')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ purpose: 'KYC_DOCUMENT', mimeType: 'image/gif' });
    expect(badMime.status).toBe(400);

    const forbidden = await request(app)
      .post('/api/v1/media/sign-upload')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ purpose: 'VEHICLE_IMAGE', mimeType: 'image/webp' });
    expect(forbidden.status).toBe(403);

    const unconfigured = await request(app)
      .post('/api/v1/media/sign-upload')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ purpose: 'KYC_DOCUMENT', mimeType: 'image/png', fileSizeBytes: 102400 });
    expect(unconfigured.status).toBe(503);
    expect(unconfigured.body.error.code).toBe('MEDIA_STORAGE_UNCONFIGURED');
  });

  it('POST /api/v1/media/sign-upload returns valid signed upload parameters when configured', async () => {
    env.CLOUDINARY_CLOUD_NAME = 'drivo-cloud';
    env.CLOUDINARY_API_KEY = '999888777';
    env.CLOUDINARY_API_SECRET = 'top-secret-cloudinary-key';

    const app = createApp();
    const adminToken = mockActiveUserSession('admin-1', 'ADMIN');

    const res = await request(app)
      .post('/api/v1/media/sign-upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ purpose: 'VEHICLE_IMAGE', mimeType: 'image/webp', fileSizeBytes: 512_000 });

    expect(res.status).toBe(200);
    expect(res.body.data.cloudName).toBe('drivo-cloud');
    expect(res.body.data.apiKey).toBe('999888777');
    expect(res.body.data.folder).toBe('drivo/vehicles');
    expect(res.body.data.uploadUrl).toBe(
      'https://api.cloudinary.com/v1_1/drivo-cloud/image/upload',
    );

    const expectedSignature = cloudinary.utils.api_sign_request(
      {
        allowed_formats: res.body.data.allowedFormats,
        folder: res.body.data.folder,
        public_id: res.body.data.publicId,
        timestamp: res.body.data.timestamp,
      },
      'top-secret-cloudinary-key',
    );
    expect(res.body.data.signature).toBe(expectedSignature);
    expect(JSON.stringify(res.body)).not.toContain('top-secret-cloudinary-key');
  });

  it('DELETE /api/v1/media enforces folder ownership and path safety', async () => {
    env.CLOUDINARY_CLOUD_NAME = 'drivo-cloud';
    env.CLOUDINARY_API_KEY = '999888777';
    env.CLOUDINARY_API_SECRET = 'top-secret-cloudinary-key';

    const destroySpy = vi.spyOn(cloudinary.uploader, 'destroy').mockResolvedValue({ result: 'ok' });
    const app = createApp();
    const customerToken = mockActiveUserSession('cust-42', 'CUSTOMER');

    const traversal = await request(app)
      .delete('/api/v1/media')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ publicId: '../vehicles/car-1' });
    expect(traversal.status).toBe(400);

    const unauthorizedDelete = await request(app)
      .delete('/api/v1/media')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ publicId: 'drivo/vehicles/car-1' });
    expect(unauthorizedDelete.status).toBe(403);
    expect(destroySpy).not.toHaveBeenCalled();

    const ownDelete = await request(app)
      .delete('/api/v1/media')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ publicId: 'drivo/kyc/cust-42/front-license' });
    expect(ownDelete.status).toBe(200);
    expect(destroySpy).toHaveBeenCalledWith('drivo/kyc/cust-42/front-license', {
      resource_type: 'image',
      invalidate: true,
    });

    destroySpy.mockRestore();
  });
});
