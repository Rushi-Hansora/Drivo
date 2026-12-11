import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import { AppError } from '../../utils/appError';

/**
 * Enforces Origin allowlist + custom X-Requested-With header on cookie-authenticated routes.
 */
export function requireCsrf(req: Request, _res: Response, next: NextFunction): void {
  const origin = req.header('origin');
  const requestedWith = req.header('x-requested-with');

  if (!origin || !env.corsOrigins.includes(origin) || requestedWith !== 'drivo') {
    next(new AppError('CSRF validation failed', 403, 'CSRF_REJECTED'));
    return;
  }

  next();
}
