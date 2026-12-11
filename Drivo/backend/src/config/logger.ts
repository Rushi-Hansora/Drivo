import { trace } from '@opentelemetry/api';
import pino from 'pino';
import { env } from './env';

export const LOG_REDACT_CONFIG = {
  paths: [
    'req.headers.authorization',
    'req.headers.cookie',
    'res.headers["set-cookie"]',
    'password',
    '*.password',
    'currentPassword',
    '*.currentPassword',
    'newPassword',
    '*.newPassword',
    'passwordHash',
    '*.passwordHash',
    'token',
    '*.token',
    'accessToken',
    '*.accessToken',
    'refreshToken',
    '*.refreshToken',
  ],
  censor: '[REDACTED]',
};

const targets: pino.TransportTargetOptions[] = [];

if (env.NODE_ENV === 'development') {
  targets.push({
    target: 'pino-pretty',
    level: env.LOG_LEVEL,
    options: {
      colorize: true,
      translateTime: 'SYS:standard',
      ignore: 'pid,hostname',
    },
  });
} else if (env.NODE_ENV !== 'test') {
  targets.push({
    target: 'pino/file',
    level: env.LOG_LEVEL,
    options: { destination: 1 },
  });
}

if (env.LOKI_URL && env.NODE_ENV !== 'test') {
  targets.push({
    target: 'pino-loki',
    level: env.LOG_LEVEL,
    options: {
      host: env.LOKI_URL,
      batching: true,
      interval: 5,
      silenceErrors: true,
      labels: {
        service: env.OTEL_SERVICE_NAME,
        environment: env.NODE_ENV,
      },
    },
  });
}

export const logger = pino(
  {
    level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
    base: {
      service: env.OTEL_SERVICE_NAME,
      env: env.NODE_ENV,
    },
    redact: LOG_REDACT_CONFIG,
    mixin() {
      const span = trace.getActiveSpan();
      if (!span) return {};
      const ctx = span.spanContext();
      return {
        traceId: ctx.traceId,
        spanId: ctx.spanId,
      };
    },
  },
  targets.length > 0 ? pino.transport({ targets }) : undefined,
);
