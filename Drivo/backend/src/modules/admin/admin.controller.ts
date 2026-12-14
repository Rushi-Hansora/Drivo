import type { NextFunction, Request, Response } from 'express';
import {
  type ApproveApplicationInput,
  type InviteStaffInput,
  type RejectApplicationInput,
  type RequestChangesInput,
  type UpdateUserStatusInput,
  listOwnerApplicationsQuerySchema,
} from './admin.schemas';
import {
  approveOwnerApplication,
  getOwnerApplicationDetail,
  inviteStaff,
  listAdminNotifications,
  listOwnerApplications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  rejectOwnerApplication,
  requestOwnerChanges,
  updateUserAccountStatus,
} from './admin.service';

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

export async function listOwnerApplicationsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsedQuery = listOwnerApplicationsQuerySchema.parse(req.query);
    const data = await listOwnerApplications(parsedQuery);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getOwnerApplicationDetailHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getOwnerApplicationDetail(String(req.params.id));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function approveOwnerApplicationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { version } = req.body as ApproveApplicationInput;
    const data = await approveOwnerApplication(req.auth!.userId, String(req.params.id), version, {
      ipAddress: req.ip,
      userAgent: req.header('user-agent'),
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function requestOwnerChangesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await requestOwnerChanges(
      req.auth!.userId,
      String(req.params.id),
      req.body as RequestChangesInput,
      { ipAddress: req.ip, userAgent: req.header('user-agent') },
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function rejectOwnerApplicationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await rejectOwnerApplication(
      req.auth!.userId,
      String(req.params.id),
      req.body as RejectApplicationInput,
      { ipAddress: req.ip, userAgent: req.header('user-agent') },
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function listAdminNotificationsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listAdminNotifications(req.auth!.userId);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function markNotificationReadHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await markAdminNotificationRead(req.auth!.userId, String(req.params.id));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function markAllNotificationsReadHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await markAllAdminNotificationsRead(req.auth!.userId);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}
