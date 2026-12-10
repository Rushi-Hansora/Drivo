import client from 'prom-client';
import { env } from './env';

export const metricsRegistry = new client.Registry();

metricsRegistry.setDefaultLabels({
  service: env.OTEL_SERVICE_NAME,
  environment: env.NODE_ENV,
});

if (env.NODE_ENV !== 'test') {
  client.collectDefaultMetrics({
    register: metricsRegistry,
  });
}

export const httpRequestsTotal = new client.Counter({
  name: 'drivo_http_requests_total',
  help: 'Total number of HTTP requests handled by Drivo backend',
  labelNames: ['method', 'route', 'status_code'] as const,
  registers: [metricsRegistry],
});

export const httpRequestDurationSeconds = new client.Histogram({
  name: 'drivo_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [metricsRegistry],
});

export const httpRequestsInFlight = new client.Gauge({
  name: 'drivo_http_requests_in_flight',
  help: 'Number of HTTP requests currently being processed',
  registers: [metricsRegistry],
});

export const dbConnectionUp = new client.Gauge({
  name: 'drivo_db_up',
  help: 'PostgreSQL database connectivity status (1 = connected, 0 = disconnected)',
  registers: [metricsRegistry],
});
