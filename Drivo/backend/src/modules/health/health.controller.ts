import type { NextFunction, Request, Response } from 'express';
import { getHealthStatus } from './health.service';

export async function getHealthHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const health = await getHealthStatus();
    const statusCode = health.status === 'ok' ? 200 : 503;

    res.status(statusCode).json({
      success: health.status === 'ok',
      data: health,
    });
  } catch (error) {
    next(error);
  }
}

export function getLivenessHandler(_req: Request, res: Response): void {
  res.status(200).json({
    success: true,
    data: {
      status: 'alive',
      timestamp: new Date().toISOString(),
    },
  });
}

export async function getReadinessHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const health = await getHealthStatus();
    const isReady = health.database.status === 'connected';
    res.status(isReady ? 200 : 503).json({
      success: isReady,
      data: {
        status: isReady ? 'ready' : 'not_ready',
        database: health.database,
      },
    });
  } catch (error) {
    next(error);
  }
}
