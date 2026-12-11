import './config/telemetry';
import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { dbConnectionUp } from './config/metrics';
import { checkDatabaseConnection, prisma } from './config/prisma';
import { shutdownTelemetry } from './config/telemetry';
import { verifyMailTransport } from './modules/mail/mail.service';

async function bootstrap() {
  const dbHealth = await checkDatabaseConnection();
  dbConnectionUp.set(dbHealth.status === 'connected' ? 1 : 0);

  if (dbHealth.status === 'connected') {
    logger.info({ latencyMs: dbHealth.latencyMs }, 'Connected to PostgreSQL database');
  } else {
    logger.warn('PostgreSQL database is currently unreachable on startup');
  }

  await verifyMailTransport();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, env: env.NODE_ENV, otelEnabled: env.OTEL_ENABLED },
      'Drivo backend server started',
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down Drivo backend server');
    server.close(async () => {
      await prisma.$disconnect();
      await shutdownTelemetry();
      logger.info('Database and telemetry connections closed');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
