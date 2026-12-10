import type { IncomingMessage } from 'node:http';
import pinoHttp from 'pino-http';
import { logger } from '../config/logger';

type CorrelatedIncomingMessage = IncomingMessage & {
  correlationId?: string;
};

export const requestLogger = pinoHttp({
  logger,
  genReqId(req) {
    const correlated = req as CorrelatedIncomingMessage;
    const headerId = req.headers['x-request-id'];
    const fallback = Array.isArray(headerId) ? headerId[0] : headerId;
    return correlated.correlationId ?? fallback ?? 'unknown';
  },
  customProps(req) {
    const correlated = req as CorrelatedIncomingMessage;
    return {
      requestId: correlated.correlationId,
    };
  },
  customLogLevel(_req, res, err) {
    if (res.statusCode >= 500 || err) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
});
