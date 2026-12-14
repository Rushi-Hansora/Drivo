import type { NextFunction, Request, Response } from 'express';
import type { ResubmitBusinessInput } from './owner.schemas';
import { getOwnerBusiness, resubmitOwnerBusiness } from './owner.service';

export async function getOwnerBusinessHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const business = await getOwnerBusiness(req.auth!.userId);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: business });
  } catch (error) {
    next(error);
  }
}

export async function resubmitOwnerBusinessHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const business = await resubmitOwnerBusiness(
      req.auth!.userId,
      req.body as ResubmitBusinessInput,
      {
        ipAddress: req.ip,
        userAgent: req.header('user-agent'),
      },
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: business });
  } catch (error) {
    next(error);
  }
}
