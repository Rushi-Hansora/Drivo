// Added 2026-12-29 (Ticket KYC-04)
import type { Request, Response } from 'express';
import { ipKeyGenerator, MemoryStore, rateLimit } from 'express-rate-limit';

const kycStores: MemoryStore[] = [];

function createKycStore(windowMs: number): MemoryStore {
  const store = new MemoryStore();
  store.init({ windowMs } as Parameters<MemoryStore['init']>[0]);
  kycStores.push(store);
  return store;
}

/** Resets all in-memory KYC rate-limit counters (intended for test suites). */
export function resetKycRateLimiters(): void {
  for (const store of kycStores) {
    store.resetAll();
  }
}

function rateLimitHandler(req: Request, res: Response): void {
  res.setHeader('Retry-After', '60');
  res.status(429).json({
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many KYC requests. Please try again later.',
      requestId: req.correlationId,
    },
  });
}

function getUserOrIpKey(req: Request): string {
  if (req.auth?.userId) {
    return `user:${req.auth.userId}`;
  }
  return `ip:${ipKeyGenerator(req.ip ?? '127.0.0.1')}`;
}

// Customer uploads, deletes, submits & review mutations: 30 / 15 min per user or IP
export const kycWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: createKycStore(15 * 60 * 1000),
  keyGenerator: getUserOrIpKey,
  handler: rateLimitHandler,
});

// Signed document URL minting & private file streaming: 60 / 15 min per user or IP
export const kycSignedViewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: createKycStore(15 * 60 * 1000),
  keyGenerator: getUserOrIpKey,
  handler: rateLimitHandler,
});
