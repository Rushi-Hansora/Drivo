import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { correlationIdMiddleware } from '../src/middleware/correlationId';
import { errorHandler } from '../src/middleware/errorHandler';
import { validateRequest } from '../src/middleware/validateRequest';
import { AppError } from '../src/utils/appError';

const mockCheckDb = vi.fn();

vi.hoisted(() => {
  process.env.CORS_ALLOWED_ORIGINS = 'http://localhost:3000,http://localhost:3001';
});

vi.mock('../src/config/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn(),
    $disconnect: vi.fn(),
  },
  checkDatabaseConnection: (...args: unknown[]) => mockCheckDb(...args),
}));

import { createApp } from '../src/app';

describe('Week 1 Core Backend & Observability Infrastructure', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/v1/health returns 200 when database is connected', async () => {
    mockCheckDb.mockResolvedValue({ status: 'connected', latencyMs: 3 });

    const app = createApp();
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.service).toBe('drivo-backend');
    expect(res.body.data.database).toEqual({ status: 'connected', latencyMs: 3 });
  });

  it('GET /api/v1/health returns 503 when database is disconnected', async () => {
    mockCheckDb.mockResolvedValue({ status: 'disconnected', latencyMs: null });

    const app = createApp();
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.data.status).toBe('degraded');
    expect(res.body.data.database).toEqual({ status: 'disconnected', latencyMs: null });
  });

  it('GET /api/v1/health/live and /ready behave as liveness and readiness probes', async () => {
    const app = createApp();
    const liveRes = await request(app).get('/api/v1/health/live');
    expect(liveRes.status).toBe(200);
    expect(liveRes.body.data.status).toBe('alive');

    mockCheckDb.mockResolvedValue({ status: 'connected', latencyMs: 2 });
    const readyOk = await request(app).get('/api/v1/health/ready');
    expect(readyOk.status).toBe(200);
    expect(readyOk.body.data.status).toBe('ready');

    mockCheckDb.mockResolvedValue({ status: 'disconnected', latencyMs: null });
    const readyFail = await request(app).get('/api/v1/health/ready');
    expect(readyFail.status).toBe(503);
    expect(readyFail.body.data.status).toBe('not_ready');
  });

  it('propagates incoming X-Request-Id header into response and errors', async () => {
    const app = createApp();
    const res = await request(app)
      .get('/api/v1/does-not-exist')
      .set('X-Request-Id', 'req-trace-123');

    expect(res.status).toBe(404);
    expect(res.headers['x-request-id']).toBe('req-trace-123');
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
    expect(res.body.error.requestId).toBe('req-trace-123');
  });

  it('GET /metrics exposes Prometheus metrics including drivo_db_up and HTTP counters', async () => {
    mockCheckDb.mockResolvedValue({ status: 'connected', latencyMs: 1 });
    const app = createApp();

    await request(app).get('/api/v1/health/live');
    const metricsRes = await request(app).get('/metrics');

    expect(metricsRes.status).toBe(200);
    expect(metricsRes.headers['content-type']).toContain('text/plain');
    expect(metricsRes.text).toContain('drivo_db_up');
    expect(metricsRes.text).toContain('drivo_http_requests_total');
    expect(metricsRes.text).toContain('drivo_http_request_duration_seconds');
  });

  it('allows configured CORS origins (3000 & 3001) with X-Request-Id preflight and blocks unknown origins', async () => {
    mockCheckDb.mockResolvedValue({ status: 'connected', latencyMs: 1 });
    const app = createApp();

    const preflight3001 = await request(app)
      .options('/api/v1/health')
      .set('Origin', 'http://localhost:3001')
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'x-request-id');

    expect(preflight3001.status).toBe(204);
    expect(preflight3001.headers['access-control-allow-origin']).toBe('http://localhost:3001');

    const get3000 = await request(app).get('/api/v1/health').set('Origin', 'http://localhost:3000');

    expect(get3000.status).toBe(200);
    expect(get3000.headers['access-control-allow-origin']).toBe('http://localhost:3000');

    const blocked = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://evil.example.com');

    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('validateRequest returns 400 with field errors for invalid payload', async () => {
    const testApp = express();
    testApp.use(correlationIdMiddleware);
    testApp.use(express.json());
    testApp.post(
      '/test',
      validateRequest({
        body: z.object({
          name: z.string().min(2),
          seats: z.number().int().positive(),
        }),
      }),
      (req, res) => {
        res.status(200).json({ data: req.body });
      },
    );
    testApp.use(errorHandler);

    const badRes = await request(testApp).post('/test').send({ name: 'A', seats: -1 });
    expect(badRes.status).toBe(400);
    expect(badRes.body.success).toBe(false);
    expect(badRes.body.error.code).toBe('VALIDATION_ERROR');
    expect(badRes.body.error.details.length).toBe(2);

    const goodRes = await request(testApp).post('/test').send({ name: 'Sedan', seats: 5 });
    expect(goodRes.status).toBe(200);
    expect(goodRes.body.data).toEqual({ name: 'Sedan', seats: 5 });
  });

  it('errorHandler formats AppError responses consistently', async () => {
    const testApp = express();
    testApp.use(correlationIdMiddleware);
    testApp.get('/boom', (_req, _res, next) => {
      next(new AppError('Conflict detected', 409, 'CONFLICT_ERROR'));
    });
    testApp.use(errorHandler);

    const res = await request(testApp).get('/boom').set('X-Request-Id', 'err-999');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'CONFLICT_ERROR',
        message: 'Conflict detected',
        requestId: 'err-999',
      },
    });
  });
});
