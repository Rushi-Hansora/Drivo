import { env } from '../../config/env';
import { dbConnectionUp } from '../../config/metrics';
import { checkDatabaseConnection } from '../../config/prisma';

export async function getHealthStatus() {
  const database = await checkDatabaseConnection();
  const isHealthy = database.status === 'connected';
  dbConnectionUp.set(isHealthy ? 1 : 0);

  return {
    status: isHealthy ? ('ok' as const) : ('degraded' as const),
    service: env.OTEL_SERVICE_NAME,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    environment: env.NODE_ENV,
    database,
  };
}
