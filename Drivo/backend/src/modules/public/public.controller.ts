import type { NextFunction, Request, Response } from 'express';
import { getPublicStats } from './public.service';

export async function getPublicStatsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getPublicStats();
    res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=120');
    res.status(200).json({ data });
  } catch (error) {
    next(error);
  }
}
