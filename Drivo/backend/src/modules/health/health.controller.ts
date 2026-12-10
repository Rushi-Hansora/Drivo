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
