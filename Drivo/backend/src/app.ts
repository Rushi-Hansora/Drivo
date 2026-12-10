import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { correlationIdMiddleware } from './middleware/correlationId';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { metricsMiddleware } from './middleware/metricsMiddleware';
import { requestLogger } from './middleware/requestLogger';
import { healthRouter } from './modules/health/health.routes';
import { metricsRouter } from './modules/metrics/metrics.routes';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
      exposedHeaders: ['X-Request-Id'],
    }),
  );
  app.use(correlationIdMiddleware);
  app.use(metricsMiddleware);
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);

  app.use('/metrics', metricsRouter);
  app.use('/api/v1/health', healthRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
