import type { NextFunction, Request, Response } from 'express';
import type { InviteStaffInput, UpdateUserStatusInput } from './admin.schemas';
import { inviteStaff, updateUserAccountStatus } from './admin.service';

export async function inviteStaffHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await inviteStaff(req.auth!.userId, req.body as InviteStaffInput, {
      ipAddress: req.ip,
      userAgent: req.header('user-agent'),
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({ user });
  } catch (error) {
    next(error);
  }
}

export async function updateUserStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await updateUserAccountStatus(
      req.auth!.userId,
      String(req.params.id),
      req.body as UpdateUserStatusInput,
      {
        ipAddress: req.ip,
        userAgent: req.header('user-agent'),
      },
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
}
