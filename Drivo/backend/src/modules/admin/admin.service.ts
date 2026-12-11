import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/appError';
import { normalizeEmail } from '../auth/auth.schemas';
import { type RequestMeta, truncateUserAgent } from '../auth/session.service';
import { generateRawOpaqueToken, hashToken } from '../auth/token.service';
import { sendStaffInviteEmail } from '../mail/mail.service';
import type { InviteStaffInput, UpdateUserStatusInput } from './admin.schemas';

const STAFF_INVITE_TTL_MS = 48 * 60 * 60 * 1000;

export async function inviteStaff(adminUserId: string, input: InviteStaffInput, meta: RequestMeta) {
  const email = normalizeEmail(input.email);
  const fullName = input.fullName.trim();

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    throw new AppError('A user with this email already exists', 409, 'CONFLICT');
  }

  if (input.branchId) {
    const branch = await prisma.branch.findUnique({
      where: { id: input.branchId },
      select: { id: true },
    });
    if (!branch) {
      throw new AppError('Branch not found', 404, 'NOT_FOUND');
    }
  }

  const now = new Date();
  const rawToken = generateRawOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(now.getTime() + STAFF_INVITE_TTL_MS);

  const staffUser = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        fullName,
        email,
        passwordHash: null,
        role: 'STAFF',
        status: 'INVITED',
        isActive: false,
        branchId: input.branchId ?? null,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        status: true,
        branchId: true,
      },
    });

    await tx.verificationToken.create({
      data: {
        userId: created.id,
        purpose: 'STAFF_INVITE',
        tokenHash,
        expiresAt,
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: created.id,
        type: 'STAFF_INVITED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: { invitedBy: adminUserId, branchId: input.branchId ?? null },
      },
    });

    return created;
  });

  void sendStaffInviteEmail(email, fullName, rawToken);
  return staffUser;
}

export async function updateUserAccountStatus(
  adminUserId: string,
  targetUserId: string,
  input: UpdateUserStatusInput,
  meta: RequestMeta,
) {
  if (adminUserId === targetUserId) {
    throw new AppError('Administrators cannot change their own status', 403, 'FORBIDDEN');
  }

  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, status: true },
    });

    if (!target) {
      throw new AppError('User not found', 404, 'NOT_FOUND');
    }

    const user = await tx.user.update({
      where: { id: targetUserId },
      data: {
        status: input.status,
        isActive: input.status === 'ACTIVE',
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        status: true,
      },
    });

    if (input.status === 'SUSPENDED') {
      const activeSessions = await tx.session.findMany({
        where: { userId: targetUserId, revokedAt: null },
        select: { id: true },
      });
      const sessionIds = activeSessions.map((s) => s.id);

      if (sessionIds.length > 0) {
        await tx.session.updateMany({
          where: { id: { in: sessionIds }, revokedAt: null },
          data: { revokedAt: now, revokeReason: 'ACCOUNT_SUSPENDED' },
        });
        await tx.refreshToken.updateMany({
          where: { sessionId: { in: sessionIds }, status: 'ACTIVE' },
          data: { status: 'REVOKED' },
        });
      }

      await tx.securityEvent.create({
        data: {
          userId: targetUserId,
          type: 'ACCOUNT_SUSPENDED',
          ipAddress: meta.ipAddress ?? null,
          userAgent: truncateUserAgent(meta.userAgent),
          metadata: { actorId: adminUserId },
        },
      });
    } else {
      await tx.securityEvent.create({
        data: {
          userId: targetUserId,
          type: 'ACCOUNT_REACTIVATED',
          ipAddress: meta.ipAddress ?? null,
          userAgent: truncateUserAgent(meta.userAgent),
          metadata: { actorId: adminUserId },
        },
      });
    }

    return user;
  });

  return updated;
}
