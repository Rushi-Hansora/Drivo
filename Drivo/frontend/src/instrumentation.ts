import { registerOTel } from '@vercel/otel';

export function register() {
  if (process.env.OTEL_ENABLED === 'true') {
    registerOTel({
      serviceName: process.env.OTEL_SERVICE_NAME ?? 'drivo-frontend',
    });
  }
}
