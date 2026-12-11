import type { Request, Response } from 'express';
import { ipKeyGenerator, MemoryStore, rateLimit } from 'express-rate-limit';
import { normalizeEmail } from './auth.schemas';

const stores: MemoryStore[] = [];

function createTrackedStore(windowMs: number): MemoryStore {
  const store = new MemoryStore();
  store.init({ windowMs } as Parameters<MemoryStore['init']>[0]);
  stores.push(store);
  return store;
}

/**
 * Resets all in-memory rate-limit counters (intended for isolated test suites).
 */
export function resetAuthRateLimiters(): void {
  for (const store of stores) {
    store.resetAll();
  }
}

function rateLimitHandler(req: Request, res: Response): void {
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

function getEmailOrIpKey(req: Request): string {
  const body = req.body as { email?: unknown } | undefined;
  if (body && typeof body.email === 'string' && body.email.trim().length > 0) {
    return `email:${normalizeEmail(body.email)}`;
  }
  return `ip:${getSafeIpKey(req)}`;
}

// Login: 20 / 15 min per IP
export const loginIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: createTrackedStore(15 * 60 * 1000),
  keyGenerator: getSafeIpKey,
  handler: rateLimitHandler,
});

// Login: 5 failed / 15 min per normalized email
export const loginEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: createTrackedStore(15 * 60 * 1000),
  keyGenerator: getEmailOrIpKey,
  handler: rateLimitHandler,
});

// Register: 5 / hour per IP
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: createTrackedStore(60 * 60 * 1000),
  keyGenerator: getSafeIpKey,
  handler: rateLimitHandler,
});

// Refresh: 60 / 15 min per IP
export const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: createTrackedStore(15 * 60 * 1000),
  keyGenerator: getSafeIpKey,
  handler: rateLimitHandler,
});

// Forgot password: 5 / hour per IP
export const forgotPasswordIpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: createTrackedStore(60 * 60 * 1000),
  keyGenerator: getSafeIpKey,
  handler: rateLimitHandler,
});

// Forgot password: 3 / hour per normalized email
export const forgotPasswordEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: createTrackedStore(60 * 60 * 1000),
  keyGenerator: getEmailOrIpKey,
  handler: rateLimitHandler,
});

// Token-based flows (reset-password, verify-email, accept-invite, resend-verification): 10 / 15 min per IP
export const tokenFlowLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: createTrackedStore(15 * 60 * 1000),
  keyGenerator: getSafeIpKey,
  handler: rateLimitHandler,
});
