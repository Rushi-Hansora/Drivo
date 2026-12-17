import type { OwnerApprovalStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/appError';
import { normalizeEmail } from '../auth/auth.schemas';
import { type RequestMeta, truncateUserAgent } from '../auth/session.service';
import { generateRawOpaqueToken, hashToken } from '../auth/token.service';
import {
  sendOwnerApprovedEmail,
  sendOwnerChangesRequestedEmail,
  sendOwnerRejectedEmail,
  sendStaffInviteEmail,
} from '../mail/mail.service';
import type {
  InviteStaffInput,
  ListOwnerApplicationsQuery,
  RejectApplicationInput,
  RequestChangesInput,
  UpdateUserStatusInput,
} from './admin.schemas';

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

export async function listOwnerApplications(query: ListOwnerApplicationsQuery) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const skip = (page - 1) * limit;
  const search = query.search?.trim();

  const where: Prisma.OwnerBusinessWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(search
      ? {
          OR: [
            { businessName: { contains: search, mode: 'insensitive' } },
            { user: { fullName: { contains: search, mode: 'insensitive' } } },
            { user: { email: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [rows, total, groupedCounts] = await Promise.all([
    prisma.ownerBusiness.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ submittedAt: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        businessName: true,
        businessAddress: true,
        phone: true,
        status: true,
        submittedAt: true,
        reviewedAt: true,
        version: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            emailVerifiedAt: true,
          },
        },
      },
    }),
    prisma.ownerBusiness.count({ where }),
    prisma.ownerBusiness.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
  ]);

  const counts: Record<OwnerApprovalStatus, number> = {
    PENDING: 0,
    CHANGES_REQUESTED: 0,
    APPROVED: 0,
    REJECTED: 0,
    SUSPENDED: 0,
  };
  for (const row of groupedCounts) {
    counts[row.status] = row._count._all;
  }

  return {
    applications: rows.map((row) => ({
      id: row.id,
      businessName: row.businessName,
      businessAddress: row.businessAddress,
      phone: row.phone,
      status: row.status,
      submittedAt: row.submittedAt,
      reviewedAt: row.reviewedAt,
      version: row.version,
      owner: {
        id: row.user.id,
        fullName: row.user.fullName,
        email: row.user.email,
        emailVerified: row.user.emailVerifiedAt !== null,
      },
    })),
    counts,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getOwnerApplicationDetail(id: string) {
  const row = await prisma.ownerBusiness.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          emailVerifiedAt: true,
          status: true,
          createdAt: true,
        },
      },
      reviewedBy: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },
      reviewEvents: {
        orderBy: { createdAt: 'desc' },
        include: {
          actor: {
            select: {
              id: true,
              fullName: true,
              role: true,
            },
          },
        },
      },
    },
  });

  if (!row) {
    throw new AppError('Owner application not found', 404, 'NOT_FOUND');
  }

  return {
    application: {
      id: row.id,
      businessName: row.businessName,
      businessAddress: row.businessAddress,
      phone: row.phone,
      status: row.status,
      reviewMessage: row.reviewMessage,
      flaggedFields: row.flaggedFields,
      submittedAt: row.submittedAt,
      reviewedAt: row.reviewedAt,
      version: row.version,
      owner: {
        id: row.user.id,
        fullName: row.user.fullName,
        email: row.user.email,
        emailVerified: row.user.emailVerifiedAt !== null,
        emailVerifiedAt: row.user.emailVerifiedAt,
        accountStatus: row.user.status,
        createdAt: row.user.createdAt,
      },
      reviewedBy: row.reviewedBy,
    },
    reviewEvents: row.reviewEvents.map((ev) => ({
      id: ev.id,
      action: ev.action,
      message: ev.message,
      fields: ev.fields,
      createdAt: ev.createdAt,
      actor: ev.actor,
    })),
  };
}

export async function approveOwnerApplication(
  adminUserId: string,
  applicationId: string,
  version: number,
  meta: RequestMeta,
) {
  const now = new Date();

  const updatedBusiness = await prisma.$transaction(async (tx) => {
    const res = await tx.ownerBusiness.updateMany({
      where: {
        id: applicationId,
        status: 'PENDING',
        version,
      },
      data: {
        status: 'APPROVED',
        reviewMessage: null,
        flaggedFields: [],
        reviewedById: adminUserId,
        reviewedAt: now,
        version: { increment: 1 },
      },
    });

    if (res.count !== 1) {
      const existing = await tx.ownerBusiness.findUnique({
        where: { id: applicationId },
        select: { id: true, status: true, version: true },
      });
      if (!existing) {
        throw new AppError('Owner application not found', 404, 'NOT_FOUND');
      }
      throw new AppError(
        'This application is no longer pending or was updated by another review. Refresh and try again.',
        409,
        'VERSION_CONFLICT',
      );
    }

    const row = await tx.ownerBusiness.findUniqueOrThrow({
      where: { id: applicationId },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
      },
    });

    await tx.ownerReviewEvent.create({
      data: {
        businessId: row.id,
        actorId: adminUserId,
        action: 'APPROVED',
        message: 'Application approved.',
        fields: [],
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: row.userId,
        type: 'OWNER_APPROVED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: { businessId: row.id, approvedBy: adminUserId },
      },
    });

    return row;
  });

  void sendOwnerApprovedEmail(updatedBusiness.user.email, {
    ownerName: updatedBusiness.user.fullName,
    businessName: updatedBusiness.businessName,
  });

  return getOwnerApplicationDetail(updatedBusiness.id);
}

export async function requestOwnerChanges(
  adminUserId: string,
  applicationId: string,
  input: RequestChangesInput,
  meta: RequestMeta,
) {
  const now = new Date();
  const message = input.message.trim();
  const fields = Array.from(new Set(input.fields));

  const updatedBusiness = await prisma.$transaction(async (tx) => {
    const res = await tx.ownerBusiness.updateMany({
      where: {
        id: applicationId,
        status: 'PENDING',
        version: input.version,
      },
      data: {
        status: 'CHANGES_REQUESTED',
        reviewMessage: message,
        flaggedFields: fields,
        reviewedById: adminUserId,
        reviewedAt: now,
        version: { increment: 1 },
      },
    });

    if (res.count !== 1) {
      const existing = await tx.ownerBusiness.findUnique({
        where: { id: applicationId },
        select: { id: true },
      });
      if (!existing) {
        throw new AppError('Owner application not found', 404, 'NOT_FOUND');
      }
      throw new AppError(
        'This application is no longer pending or was updated by another review. Refresh and try again.',
        409,
        'VERSION_CONFLICT',
      );
    }

    const row = await tx.ownerBusiness.findUniqueOrThrow({
      where: { id: applicationId },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
      },
    });

    await tx.ownerReviewEvent.create({
      data: {
        businessId: row.id,
        actorId: adminUserId,
        action: 'CHANGES_REQUESTED',
        message,
        fields,
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: row.userId,
        type: 'OWNER_CHANGES_REQUESTED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: { businessId: row.id, reviewedBy: adminUserId, fields },
      },
    });

    return row;
  });

  void sendOwnerChangesRequestedEmail(updatedBusiness.user.email, {
    ownerName: updatedBusiness.user.fullName,
    businessName: updatedBusiness.businessName,
    message,
    fields,
  });

  return getOwnerApplicationDetail(updatedBusiness.id);
}

export async function rejectOwnerApplication(
  adminUserId: string,
  applicationId: string,
  input: RejectApplicationInput,
  meta: RequestMeta,
) {
  const now = new Date();
  const reason = input.reason.trim();

  const updatedBusiness = await prisma.$transaction(async (tx) => {
    const res = await tx.ownerBusiness.updateMany({
      where: {
        id: applicationId,
        status: 'PENDING',
        version: input.version,
      },
      data: {
        status: 'REJECTED',
        reviewMessage: reason,
        flaggedFields: [],
        reviewedById: adminUserId,
        reviewedAt: now,
        version: { increment: 1 },
      },
    });

    if (res.count !== 1) {
      const existing = await tx.ownerBusiness.findUnique({
        where: { id: applicationId },
        select: { id: true },
      });
      if (!existing) {
        throw new AppError('Owner application not found', 404, 'NOT_FOUND');
      }
      throw new AppError(
        'This application is no longer pending or was updated by another review. Refresh and try again.',
        409,
        'VERSION_CONFLICT',
      );
    }

    const row = await tx.ownerBusiness.findUniqueOrThrow({
      where: { id: applicationId },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
      },
    });

    await tx.ownerReviewEvent.create({
      data: {
        businessId: row.id,
        actorId: adminUserId,
        action: 'REJECTED',
        message: reason,
        fields: [],
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: row.userId,
        type: 'OWNER_REJECTED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: { businessId: row.id, reviewedBy: adminUserId },
      },
    });

    return row;
  });

  void sendOwnerRejectedEmail(updatedBusiness.user.email, {
    ownerName: updatedBusiness.user.fullName,
    businessName: updatedBusiness.businessName,
    reason,
  });

  return getOwnerApplicationDetail(updatedBusiness.id);
}

export async function listAdminNotifications(adminUserId: string) {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { recipientId: adminUserId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        type: true,
        title: true,
        body: true,
        businessId: true,
        readAt: true,
        createdAt: true,
      },
    }),
    prisma.notification.count({
      where: { recipientId: adminUserId, readAt: null },
    }),
  ]);

  return { notifications, unreadCount };
}

export async function markAdminNotificationRead(adminUserId: string, notificationId: string) {
  const existing = await prisma.notification.findFirst({
    where: { id: notificationId, recipientId: adminUserId },
    select: { id: true, readAt: true },
  });

  if (!existing) {
    throw new AppError('Notification not found', 404, 'NOT_FOUND');
  }

  if (existing.readAt !== null) {
    return { id: existing.id, readAt: existing.readAt };
  }

  const updated = await prisma.notification.update({
    where: { id: existing.id },
    data: { readAt: new Date() },
    select: { id: true, readAt: true },
  });

  return updated;
}

export async function markAllAdminNotificationsRead(adminUserId: string) {
  const res = await prisma.notification.updateMany({
    where: { recipientId: adminUserId, readAt: null },
    data: { readAt: new Date() },
  });
  return { updatedCount: res.count };
}
