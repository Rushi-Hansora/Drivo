import type { Request, Response } from 'express';
import { ipKeyGenerator, MemoryStore, rateLimit } from 'express-rate-limit';

const listingStores: MemoryStore[] = [];

function createListingStore(windowMs: number): MemoryStore {
  const store = new MemoryStore();
  store.init({ windowMs } as Parameters<MemoryStore['init']>[0]);
  listingStores.push(store);
  return store;
}

/** Resets all in-memory listing rate-limit counters (intended for test suites). */
export function resetListingRateLimiters(): void {
  for (const store of listingStores) {
    store.resetAll();
  }
}

function rateLimitHandler(req: Request, res: Response): void {
  res.setHeader('Retry-After', '60');
  res.status(429).json({
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please try again later.',
      requestId: req.correlationId,
    },
  });
}

function getSafeIpKey(req: Request): string {
  return ipKeyGenerator(req.ip ?? '127.0.0.1');
}

function getUserOrIpKey(req: Request): string {
  if (req.auth?.userId) {
    return `user:${req.auth.userId}`;
  }
  return `ip:${getSafeIpKey(req)}`;
}

// Owner mutations: 120 / 15 min per authenticated owner or IP
export const ownerListingWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: createListingStore(15 * 60 * 1000),
  keyGenerator: getUserOrIpKey,
  handler: rateLimitHandler,
});

// Public vehicle browse & detail: 120 / 1 min per IP
export const publicVehiclesLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: createListingStore(60 * 1000),
  keyGenerator: getSafeIpKey,
  handler: rateLimitHandler,
});

// Public metadata lookup: 120 / 1 min per IP
export const listingsMetaLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: createListingStore(60 * 1000),
  keyGenerator: getSafeIpKey,
  handler: rateLimitHandler,
});
