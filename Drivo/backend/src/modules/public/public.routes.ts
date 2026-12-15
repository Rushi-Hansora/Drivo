import { type Request, type Response, Router } from 'express';
import { ipKeyGenerator, MemoryStore, rateLimit } from 'express-rate-limit';
import { getPublicStatsHandler } from './public.controller';

const publicStatsStore = new MemoryStore();
publicStatsStore.init({ windowMs: 60 * 1000 } as Parameters<MemoryStore['init']>[0]);

/**
 * Resets in-memory rate-limit counters for public endpoints (used by isolated tests).
 */
export function resetPublicRateLimiters(): void {
  publicStatsStore.resetAll();
}

const publicStatsLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  store: publicStatsStore,
  keyGenerator: (req: Request) => ipKeyGenerator(req.ip ?? '127.0.0.1'),
  handler: (req: Request, res: Response) => {
    res.setHeader('Retry-After', '60');
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
        requestId: req.correlationId,
      },
    });
  },
});

const publicRouter = Router();

publicRouter.get('/stats', publicStatsLimiter, getPublicStatsHandler);

export { publicRouter };
