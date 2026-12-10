import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { checkDatabaseConnection, prisma } from './config/prisma';

async function bootstrap() {
  const dbHealth = await checkDatabaseConnection();
  if (dbHealth.status === 'connected') {
    logger.info({ latencyMs: dbHealth.latencyMs }, 'Connected to PostgreSQL database');
  } else {
    logger.warn('PostgreSQL database is currently unreachable on startup');
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Drivo backend server started');
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down Drivo backend server');
    server.close(async () => {
      await prisma.$disconnect();
      logger.info('Database connection closed');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
