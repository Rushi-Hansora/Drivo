import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { z } from 'zod';
import { errorHandler } from '../src/middleware/errorHandler';
import { validateRequest } from '../src/middleware/validateRequest';
import { AppError } from '../src/utils/appError';

const mockCheckDb = vi.fn();

vi.mock('../src/config/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn(),
    $disconnect: vi.fn(),
  },
  checkDatabaseConnection: (...args: unknown[]) => mockCheckDb(...args),
}));

import { createApp } from '../src/app';

describe('Week 1 Core Backend Infrastructure', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/v1/health returns 200 when database is connected', async () => {
    mockCheckDb.mockResolvedValue({ status: 'connected', latencyMs: 3 });

    const app = createApp();
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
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

  it('returns 404 JSON from centralized error handler for unknown routes', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('validateRequest returns 400 with field errors for invalid payload', async () => {
    const testApp = express();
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
    testApp.get('/boom', (_req, _res, next) => {
      next(new AppError('Conflict detected', 409, 'CONFLICT_ERROR'));
    });
    testApp.use(errorHandler);

    const res = await request(testApp).get('/boom');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'CONFLICT_ERROR',
        message: 'Conflict detected',
      },
    });
  });
});
