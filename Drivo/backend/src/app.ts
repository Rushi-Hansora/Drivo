import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { correlationIdMiddleware } from './middleware/correlationId';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { metricsMiddleware } from './middleware/metricsMiddleware';
import { requestLogger } from './middleware/requestLogger';
import { adminRouter } from './modules/admin/admin.routes';
import { authRouter } from './modules/auth/auth.routes';
import { healthRouter } from './modules/health/health.routes';
import { listingsMetaRouter, publicVehiclesRouter } from './modules/listings/listings.routes';
import { mediaRouter } from './modules/media/media.routes';
import { metricsRouter } from './modules/metrics/metrics.routes';
import { ownerRouter } from './modules/owner/owner.routes';
import { publicRouter } from './modules/public/public.routes';
import { AppError } from './utils/appError';

// Added 2026-12-29 (Ticket KYC-04)
import { customerKycRouter, kycPrivateFilesRouter } from './modules/kyc/kyc.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      allowedHeaders: ['Authorization', 'Content-Type', 'X-Requested-With', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id'],
    }),
  );
  app.use(cookieParser());
  app.use(correlationIdMiddleware);
  app.use(metricsMiddleware);
  app.use(requestLogger);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/public', publicRouter);
  app.use(express.json({ limit: '1mb' }));
  app.use('/api/v1/listings', listingsMetaRouter);
  app.use('/api/v1/vehicles', publicVehiclesRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/owner', ownerRouter);
  app.use('/api/v1/media', mediaRouter);
  app.use(
    '/media',
    express.static(path.resolve(env.UPLOAD_DIR), {
      dotfiles: 'deny',
      index: false,
      fallthrough: true,
      setHeaders(res) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    }),
    (err: unknown, _req: Request, _res: Response, next: NextFunction) => {
      const status =
        (err as { status?: number; statusCode?: number } | undefined)?.status ??
        (err as { statusCode?: number } | undefined)?.statusCode;
      if (status === 403) {
        next(new AppError('Access to media path is denied', 403, 'FORBIDDEN'));
        return;
      }
      next(new AppError('Media resource not found', 404, 'NOT_FOUND'));
    },
  );
  app.use(
    '/media',
    express.static(path.resolve(env.UPLOAD_DIR), {
      dotfiles: 'deny',
      index: false,
      fallthrough: true,
      setHeaders(res) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    }),
    (err: unknown, _req: Request, _res: Response, next: NextFunction) => {
      const status =
        (err as { status?: number; statusCode?: number } | undefined)?.status ??
        (err as { statusCode?: number } | undefined)?.statusCode;
      if (status === 403) {
        next(new AppError('Access to media path is denied', 403, 'FORBIDDEN'));
        return;
      }
      next(new AppError('Media resource not found', 404, 'NOT_FOUND'));
    },
  );
  app.use('/api/v1/customer/kyc', customerKycRouter);
  app.use('/api/v1/kyc', kycPrivateFilesRouter);
  app.use('/metrics', metricsRouter);
  app.use('/api/v1/health', healthRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
