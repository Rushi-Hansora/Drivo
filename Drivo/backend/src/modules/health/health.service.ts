import { checkDatabaseConnection } from '../../config/prisma';
import { env } from '../../config/env';

export async function getHealthStatus() {
  const database = await checkDatabaseConnection();
  const isHealthy = database.status === 'connected';

  return {
    status: isHealthy ? ('ok' as const) : ('degraded' as const),
    service: 'drivo-backend',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    environment: env.NODE_ENV,
    database,
  };
}
