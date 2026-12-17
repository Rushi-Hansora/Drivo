import type { OwnerApprovalStatus, UserRole } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/appError';
import { verifyAccessToken } from './token.service';

export interface AuthContext {
  userId: string;
  role: UserRole;
  sessionId: string;
  authenticatedAt: Date;
  emailVerified: boolean;
}

export interface ApprovedOwnerBusinessContext {
  id: string;
  status: OwnerApprovalStatus;
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthContext;
    ownerBusiness?: ApprovedOwnerBusinessContext;
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.header('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required', 401, 'AUTH_REQUIRED');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError('Authentication required', 401, 'AUTH_REQUIRED');
    }

    const payload = verifyAccessToken(token);

    const session = await prisma.session.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          select: {
            id: true,
            role: true,
            status: true,
            emailVerifiedAt: true,
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      session.userId !== payload.sub ||
      session.user.status !== 'ACTIVE'
    ) {
      throw new AppError('Session has been revoked or expired', 401, 'SESSION_REVOKED');
    }

    req.auth = {
      userId: session.user.id,
      role: session.user.role,
      sessionId: session.id,
      authenticatedAt: session.authenticatedAt,
      emailVerified: session.user.emailVerifiedAt !== null,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      next(new AppError('Insufficient permissions', 403, 'FORBIDDEN'));
      return;
    }

    next();
  };
}

export function requireRecentAuth(maxAgeMinutes = 15) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
      return;
    }

    const ageMs = Date.now() - req.auth.authenticatedAt.getTime();
    if (ageMs > maxAgeMinutes * 60 * 1000) {
      next(new AppError('Recent authentication required', 403, 'REAUTH_REQUIRED'));
      return;
    }

    next();
  };
}

export function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
    return;
  }

  if (!req.auth.emailVerified) {
    next(new AppError('Email verification is required', 403, 'EMAIL_NOT_VERIFIED'));
    return;
  }

  next();
}

export async function requireApprovedOwner(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
      return;
    }

    if (req.auth.role !== 'OWNER') {
      next(new AppError('Insufficient permissions', 403, 'FORBIDDEN'));
      return;
    }

    const business = await prisma.ownerBusiness.findUnique({
      where: { userId: req.auth.userId },
      select: { id: true, status: true },
    });

    if (!business || business.status !== 'APPROVED') {
      next(
        new AppError(
          'Your business application must be approved by an administrator before accessing this feature.',
          403,
          'OWNER_NOT_APPROVED',
        ),
      );
      return;
    }

    req.ownerBusiness = {
      id: business.id,
      status: business.status,
    };

    next();
  } catch (error) {
    next(error);
  }
}
