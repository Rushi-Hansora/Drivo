import type { Prisma, UserRole } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/appError';
import { sendSuspiciousActivityEmail } from '../mail/mail.service';
import { generateRawOpaqueToken, hashToken, signAccessToken } from './token.service';

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

export interface AuthUserDto {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
}

export interface AuthResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUserDto;
  rawRefreshToken: string;
  sessionExpiresAt: Date;
}

export function truncateUserAgent(userAgent?: string): string | null {
  if (!userAgent) return null;
  return userAgent.slice(0, 256);
}

export function toAuthUserDto(user: {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  emailVerifiedAt: Date | null;
}): AuthUserDto {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    emailVerified: user.emailVerifiedAt !== null,
  };
}

export async function createLoginSession(
  user: {
    id: string;
    fullName: string;
    email: string;
    role: UserRole;
    emailVerifiedAt: Date | null;
  },
  meta: RequestMeta,
): Promise<AuthResult> {
  const now = new Date();
  const sessionExpiresAt = new Date(now.getTime() + env.SESSION_TTL_SECONDS * 1000);
  const rawRefreshToken = generateRawOpaqueToken();
  const tokenHash = hashToken(rawRefreshToken);

  const session = await prisma.$transaction(async (tx) => {
    const createdSession = await tx.session.create({
      data: {
        userId: user.id,
        expiresAt: sessionExpiresAt,
        authenticatedAt: now,
        userAgent: truncateUserAgent(meta.userAgent),
        ipAddress: meta.ipAddress ?? null,
      },
    });

    await tx.refreshToken.create({
      data: {
        sessionId: createdSession.id,
        tokenHash,
        expiresAt: sessionExpiresAt,
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: user.id,
        sessionId: createdSession.id,
        type: 'LOGIN_SUCCEEDED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
      },
    });

    return createdSession;
  });

  const accessToken = signAccessToken(user.id, session.id);

  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
    user: toAuthUserDto(user),
    rawRefreshToken,
    sessionExpiresAt,
  };
}

async function revokeSessionForReuse(
  tx: Prisma.TransactionClient,
  sessionId: string,
  userId: string,
  meta: RequestMeta,
) {
  const now = new Date();
  await tx.session.update({
    where: { id: sessionId },
    data: {
      revokedAt: now,
      revokeReason: 'REUSE_DETECTED',
    },
  });

  await tx.refreshToken.updateMany({
    where: { sessionId, status: 'ACTIVE' },
    data: { status: 'REVOKED' },
  });

  await tx.securityEvent.create({
    data: {
      userId,
      sessionId,
      type: 'REFRESH_REUSE_DETECTED',
      ipAddress: meta.ipAddress ?? null,
      userAgent: truncateUserAgent(meta.userAgent),
    },
  });
}

export async function refreshAuthSession(
  rawRefreshToken: string | undefined,
  meta: RequestMeta,
): Promise<AuthResult> {
  if (!rawRefreshToken) {
    throw new AppError('Session revoked or missing', 401, 'SESSION_REVOKED');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const existingToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      session: {
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              role: true,
              status: true,
              emailVerifiedAt: true,
            },
          },
        },
      },
    },
  });

  if (!existingToken) {
    throw new AppError('Session revoked or invalid', 401, 'SESSION_REVOKED');
  }

  const now = new Date();
  const { session } = existingToken;
  if (session.revokedAt !== null || session.expiresAt <= now || session.user.status !== 'ACTIVE') {
    throw new AppError('Session revoked or expired', 401, 'SESSION_REVOKED');
  }

  const nextRawToken = generateRawOpaqueToken();
  const nextTokenHash = hashToken(nextRawToken);

  const txResult = await prisma.$transaction(async (tx) => {
    const freshToken = await tx.refreshToken.findUnique({
      where: { id: existingToken.id },
      include: {
        replacedBy: true,
        session: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                role: true,
                status: true,
                emailVerifiedAt: true,
              },
            },
          },
        },
      },
    });

    if (
      !freshToken ||
      freshToken.session.revokedAt !== null ||
      freshToken.session.expiresAt <= now ||
      freshToken.session.user.status !== 'ACTIVE'
    ) {
      return { outcome: 'SESSION_REVOKED' as const };
    }

    if (freshToken.status === 'ACTIVE') {
      const claimed = await tx.refreshToken.updateMany({
        where: { id: freshToken.id, status: 'ACTIVE' },
        data: { status: 'USED', usedAt: now },
      });

      if (claimed.count === 1) {
        const nextToken = await tx.refreshToken.create({
          data: {
            sessionId: freshToken.sessionId,
            tokenHash: nextTokenHash,
            expiresAt: freshToken.session.expiresAt,
          },
        });

        await tx.refreshToken.update({
          where: { id: freshToken.id },
          data: { replacedById: nextToken.id },
        });

        await tx.session.update({
          where: { id: freshToken.sessionId },
          data: { lastUsedAt: now },
        });

        return {
          outcome: 'ROTATED' as const,
          user: freshToken.session.user,
          sessionId: freshToken.sessionId,
          sessionExpiresAt: freshToken.session.expiresAt,
        };
      }
    }

    const latest = await tx.refreshToken.findUnique({
      where: { id: existingToken.id },
      include: { replacedBy: true },
    });

    if (!latest) {
      return { outcome: 'SESSION_REVOKED' as const };
    }

    if (latest.status === 'REVOKED') {
      await revokeSessionForReuse(tx, freshToken.sessionId, freshToken.session.userId, meta);
      return {
        outcome: 'REUSE_DETECTED' as const,
        email: freshToken.session.user.email,
        fullName: freshToken.session.user.fullName,
      };
    }

    if (latest.status === 'USED') {
      const withinGrace =
        latest.usedAt !== null &&
        now.getTime() - latest.usedAt.getTime() <= env.REFRESH_GRACE_SECONDS * 1000;

      if (withinGrace && latest.replacedBy && latest.replacedBy.status === 'ACTIVE') {
        const revokedReplacement = await tx.refreshToken.updateMany({
          where: { id: latest.replacedBy.id, status: 'ACTIVE' },
          data: { status: 'REVOKED' },
        });

        if (revokedReplacement.count !== 1) {
          await revokeSessionForReuse(tx, freshToken.sessionId, freshToken.session.userId, meta);
          return {
            outcome: 'REUSE_DETECTED' as const,
            email: freshToken.session.user.email,
            fullName: freshToken.session.user.fullName,
          };
        }

        const graceToken = await tx.refreshToken.create({
          data: {
            sessionId: freshToken.sessionId,
            tokenHash: nextTokenHash,
            expiresAt: freshToken.session.expiresAt,
          },
        });

        await tx.refreshToken.update({
          where: { id: latest.replacedBy.id },
          data: { replacedById: graceToken.id },
        });

        await tx.session.update({
          where: { id: freshToken.sessionId },
          data: { lastUsedAt: now },
        });

        await tx.securityEvent.create({
          data: {
            userId: freshToken.session.userId,
            sessionId: freshToken.sessionId,
            type: 'REFRESH_GRACE_REISSUED',
            ipAddress: meta.ipAddress ?? null,
            userAgent: truncateUserAgent(meta.userAgent),
          },
        });

        return {
          outcome: 'ROTATED' as const,
          user: freshToken.session.user,
          sessionId: freshToken.sessionId,
          sessionExpiresAt: freshToken.session.expiresAt,
        };
      }

      await revokeSessionForReuse(tx, freshToken.sessionId, freshToken.session.userId, meta);
      return {
        outcome: 'REUSE_DETECTED' as const,
        email: freshToken.session.user.email,
        fullName: freshToken.session.user.fullName,
      };
    }

    return { outcome: 'SESSION_REVOKED' as const };
  });

  if (txResult.outcome === 'REUSE_DETECTED') {
    void sendSuspiciousActivityEmail(txResult.email, txResult.fullName);
    throw new AppError('Session revoked or expired', 401, 'SESSION_REVOKED');
  }

  if (txResult.outcome !== 'ROTATED') {
    throw new AppError('Session revoked or expired', 401, 'SESSION_REVOKED');
  }

  const accessToken = signAccessToken(txResult.user.id, txResult.sessionId);

  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
    user: toAuthUserDto(txResult.user),
    rawRefreshToken: nextRawToken,
    sessionExpiresAt: txResult.sessionExpiresAt,
  };
}

export async function logoutByRefreshToken(
  rawRefreshToken: string | undefined,
  meta: RequestMeta,
): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }

  const tokenHash = hashToken(rawRefreshToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { session: true },
  });

  if (!existing || existing.session.revokedAt !== null) {
    return;
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.session.updateMany({
      where: { id: existing.sessionId, revokedAt: null },
      data: {
        revokedAt: now,
        revokeReason: 'LOGOUT',
      },
    });

    await tx.refreshToken.updateMany({
      where: { sessionId: existing.sessionId, status: 'ACTIVE' },
      data: { status: 'REVOKED' },
    });

    await tx.securityEvent.create({
      data: {
        userId: existing.session.userId,
        sessionId: existing.sessionId,
        type: 'LOGOUT',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
      },
    });
  });
}

export async function logoutAllSessions(
  userId: string,
  currentSessionId: string,
  meta: RequestMeta,
): Promise<void> {
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const activeSessions = await tx.session.findMany({
      where: { userId, revokedAt: null },
      select: { id: true },
    });

    const sessionIds = activeSessions.map((s) => s.id);

    if (sessionIds.length > 0) {
      await tx.session.updateMany({
        where: { id: { in: sessionIds }, revokedAt: null },
        data: {
          revokedAt: now,
          revokeReason: 'LOGOUT_ALL',
        },
      });

      await tx.refreshToken.updateMany({
        where: { sessionId: { in: sessionIds }, status: 'ACTIVE' },
        data: { status: 'REVOKED' },
      });
    }

    await tx.securityEvent.create({
      data: {
        userId,
        sessionId: currentSessionId,
        type: 'LOGOUT_ALL',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
      },
    });
  });
}

export async function listActiveSessions(userId: string, currentSessionId: string) {
  const now = new Date();
  const sessions = await prisma.session.findMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      createdAt: true,
      expiresAt: true,
      authenticatedAt: true,
      lastUsedAt: true,
      userAgent: true,
      ipAddress: true,
    },
  });

  return sessions.map((session) => ({
    ...session,
    current: session.id === currentSessionId,
  }));
}

export async function revokeUserSession(
  userId: string,
  targetSessionId: string,
  meta: RequestMeta,
): Promise<void> {
  const now = new Date();

  const revoked = await prisma.$transaction(async (tx) => {
    const session = await tx.session.findFirst({
      where: {
        id: targetSessionId,
        userId,
        revokedAt: null,
      },
      select: { id: true },
    });

    if (!session) {
      return false;
    }

    await tx.session.update({
      where: { id: session.id },
      data: {
        revokedAt: now,
        revokeReason: 'USER_REVOKED',
      },
    });

    await tx.refreshToken.updateMany({
      where: { sessionId: session.id, status: 'ACTIVE' },
      data: { status: 'REVOKED' },
    });

    await tx.securityEvent.create({
      data: {
        userId,
        sessionId: session.id,
        type: 'SESSION_REVOKED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
      },
    });

    return true;
  });

  if (!revoked) {
    throw new AppError('Session not found', 404, 'NOT_FOUND');
  }
}
