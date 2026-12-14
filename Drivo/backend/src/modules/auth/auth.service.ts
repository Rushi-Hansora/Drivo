import type { UserRole } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/appError';
import {
  sendAdminNewOwnerEmail,
  sendExistingEmailRegistrationNotice,
  sendPasswordChangedEmail,
  sendPasswordResetConfirmationEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from '../mail/mail.service';
import {
  type AcceptInviteInput,
  type ChangePasswordInput,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput,
  type RegisterOwnerInput,
  type ResetPasswordInput,
  type VerifyEmailInput,
  normalizeEmail,
} from './auth.schemas';
import {
  hashPassword,
  needsPasswordRehash,
  validatePasswordPolicy,
  verifyAgainstDummy,
  verifyPassword,
} from './password.service';
import {
  type AuthResult,
  type AuthUserDto,
  type RequestMeta,
  createLoginSession,
  toAuthUserDto,
  truncateUserAgent,
} from './session.service';
import { generateRawOpaqueToken, hashToken } from './token.service';

const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

export async function registerCustomer(input: RegisterInput, meta: RequestMeta): Promise<void> {
  const email = normalizeEmail(input.email);
  const fullName = input.fullName.trim();
  validatePasswordPolicy(input.password, email);

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    void sendExistingEmailRegistrationNotice(email);
    return;
  }

  const passwordHash = await hashPassword(input.password);
  const rawToken = generateRawOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + EMAIL_VERIFY_TTL_MS);

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        role: 'CUSTOMER',
        status: 'ACTIVE',
        isActive: true,
      },
    });

    await tx.verificationToken.create({
      data: {
        userId: user.id,
        purpose: 'EMAIL_VERIFY',
        tokenHash,
        expiresAt,
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: user.id,
        type: 'REGISTERED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
      },
    });
  });

  void sendVerificationEmail(email, fullName, rawToken);
}

export async function registerOwner(input: RegisterOwnerInput, meta: RequestMeta): Promise<void> {
  const email = normalizeEmail(input.businessEmail);
  const fullName = input.fullName.trim();
  const phone = input.phone.trim();
  const businessName = input.businessName.trim();
  const businessAddress = input.businessAddress.trim();
  validatePasswordPolicy(input.password, email);

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    void sendExistingEmailRegistrationNotice(email);
    return;
  }

  const passwordHash = await hashPassword(input.password);
  const rawToken = generateRawOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + EMAIL_VERIFY_TTL_MS);

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        fullName,
        email,
        phone,
        passwordHash,
        role: 'OWNER',
        status: 'ACTIVE',
        isActive: true,
      },
    });

    const business = await tx.ownerBusiness.create({
      data: {
        userId: user.id,
        businessName,
        businessAddress,
        phone,
        status: 'PENDING',
      },
    });

    await tx.ownerReviewEvent.create({
      data: {
        businessId: business.id,
        actorId: user.id,
        action: 'SUBMITTED',
        message: 'Business application submitted.',
        fields: ['businessName', 'businessAddress', 'phone'],
      },
    });

    await tx.verificationToken.create({
      data: {
        userId: user.id,
        purpose: 'EMAIL_VERIFY',
        tokenHash,
        expiresAt,
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: user.id,
        type: 'OWNER_REGISTERED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: { businessId: business.id, businessName },
      },
    });
  });

  void sendVerificationEmail(email, fullName, rawToken);
}

export async function verifyEmail(input: VerifyEmailInput, meta: RequestMeta): Promise<void> {
  const tokenHash = hashToken(input.token);
  const now = new Date();

  const tokenRecord = await prisma.verificationToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          role: true,
          emailVerifiedAt: true,
          ownerBusiness: {
            select: {
              id: true,
              businessName: true,
              status: true,
              submittedAt: true,
            },
          },
        },
      },
    },
  });

  if (
    !tokenRecord ||
    tokenRecord.purpose !== 'EMAIL_VERIFY' ||
    tokenRecord.usedAt !== null ||
    tokenRecord.expiresAt <= now
  ) {
    throw new AppError('Verification link is invalid or expired', 400, 'INVALID_OR_EXPIRED_LINK');
  }

  let notifyAdminEmails: string[] = [];

  const claimed = await prisma.$transaction(async (tx) => {
    const res = await tx.verificationToken.updateMany({
      where: { id: tokenRecord.id, usedAt: null },
      data: { usedAt: now },
    });
    if (res.count !== 1) {
      return false;
    }

    const isFirstVerification = tokenRecord.user.emailVerifiedAt === null;

    if (isFirstVerification) {
      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: { emailVerifiedAt: now },
      });
    }

    await tx.securityEvent.create({
      data: {
        userId: tokenRecord.userId,
        type: 'EMAIL_VERIFIED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
      },
    });

    if (
      isFirstVerification &&
      tokenRecord.user.role === 'OWNER' &&
      tokenRecord.user.ownerBusiness &&
      tokenRecord.user.ownerBusiness.status === 'PENDING'
    ) {
      const admins = await tx.user.findMany({
        where: { role: 'ADMIN', status: 'ACTIVE' },
        select: { id: true, email: true },
      });

      if (admins.length > 0) {
        await tx.notification.createMany({
          data: admins.map((admin) => ({
            recipientId: admin.id,
            type: 'OWNER_PENDING_APPROVAL',
            title: `New owner waiting for approval: ${tokenRecord.user.ownerBusiness!.businessName}`,
            body: `${tokenRecord.user.fullName} verified their email and is awaiting review.`,
            businessId: tokenRecord.user.ownerBusiness!.id,
          })),
        });
        notifyAdminEmails = admins.map((admin) => admin.email);
      }
    }

    return true;
  });

  if (!claimed) {
    throw new AppError('Verification link is invalid or expired', 400, 'INVALID_OR_EXPIRED_LINK');
  }

  if (notifyAdminEmails.length > 0 && tokenRecord.user.ownerBusiness) {
    void sendAdminNewOwnerEmail(notifyAdminEmails, {
      ownerName: tokenRecord.user.fullName,
      businessName: tokenRecord.user.ownerBusiness.businessName,
      submittedAt: tokenRecord.user.ownerBusiness.submittedAt,
      applicationId: tokenRecord.user.ownerBusiness.id,
    });
  }
}

export async function resendVerificationEmail(
  userId: string,
): Promise<{ alreadyVerified: boolean }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, fullName: true, email: true, emailVerifiedAt: true, status: true },
  });

  if (!user || user.status !== 'ACTIVE') {
    throw new AppError('Session has been revoked or expired', 401, 'SESSION_REVOKED');
  }

  if (user.emailVerifiedAt !== null) {
    return { alreadyVerified: true };
  }

  const now = new Date();
  const rawToken = generateRawOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(now.getTime() + EMAIL_VERIFY_TTL_MS);

  await prisma.$transaction(async (tx) => {
    await tx.verificationToken.updateMany({
      where: { userId: user.id, purpose: 'EMAIL_VERIFY', usedAt: null },
      data: { usedAt: now },
    });

    await tx.verificationToken.create({
      data: {
        userId: user.id,
        purpose: 'EMAIL_VERIFY',
        tokenHash,
        expiresAt,
      },
    });
  });

  void sendVerificationEmail(user.email, user.fullName, rawToken);
  return { alreadyVerified: false };
}

export async function requestPasswordReset(
  input: ForgotPasswordInput,
  meta: RequestMeta,
): Promise<void> {
  const email = normalizeEmail(input.email);
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, fullName: true, email: true, status: true },
  });

  if (!user || user.status !== 'ACTIVE') {
    return;
  }

  const now = new Date();
  const rawToken = generateRawOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_MS);

  await prisma.$transaction(async (tx) => {
    await tx.verificationToken.updateMany({
      where: { userId: user.id, purpose: 'PASSWORD_RESET', usedAt: null },
      data: { usedAt: now },
    });

    await tx.verificationToken.create({
      data: {
        userId: user.id,
        purpose: 'PASSWORD_RESET',
        tokenHash,
        expiresAt,
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: user.id,
        type: 'PASSWORD_RESET_REQUESTED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
      },
    });
  });

  // Never await email delivery in the request path so response timing never reveals account existence
  void sendPasswordResetEmail(user.email, user.fullName, rawToken);
}

export async function resetPassword(input: ResetPasswordInput, meta: RequestMeta): Promise<void> {
  const tokenHash = hashToken(input.token);
  const now = new Date();

  const tokenRecord = await prisma.verificationToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: { id: true, fullName: true, email: true, emailVerifiedAt: true, status: true },
      },
    },
  });

  if (
    !tokenRecord ||
    tokenRecord.purpose !== 'PASSWORD_RESET' ||
    tokenRecord.usedAt !== null ||
    tokenRecord.expiresAt <= now ||
    tokenRecord.user.status !== 'ACTIVE'
  ) {
    throw new AppError('Password reset link is invalid or expired', 400, 'INVALID_OR_EXPIRED_LINK');
  }

  validatePasswordPolicy(input.newPassword, tokenRecord.user.email);
  const newPasswordHash = await hashPassword(input.newPassword);

  const claimed = await prisma.$transaction(async (tx) => {
    const res = await tx.verificationToken.updateMany({
      where: { id: tokenRecord.id, usedAt: null },
      data: { usedAt: now },
    });
    if (res.count !== 1) {
      return false;
    }

    await tx.user.update({
      where: { id: tokenRecord.userId },
      data: {
        passwordHash: newPasswordHash,
        passwordChangedAt: now,
        emailVerifiedAt: tokenRecord.user.emailVerifiedAt ?? now,
      },
    });

    const activeSessions = await tx.session.findMany({
      where: { userId: tokenRecord.userId, revokedAt: null },
      select: { id: true },
    });
    const sessionIds = activeSessions.map((s) => s.id);

    if (sessionIds.length > 0) {
      await tx.session.updateMany({
        where: { id: { in: sessionIds }, revokedAt: null },
        data: { revokedAt: now, revokeReason: 'PASSWORD_RESET' },
      });
      await tx.refreshToken.updateMany({
        where: { sessionId: { in: sessionIds }, status: 'ACTIVE' },
        data: { status: 'REVOKED' },
      });
    }

    await tx.securityEvent.create({
      data: {
        userId: tokenRecord.userId,
        type: 'PASSWORD_RESET_COMPLETED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
      },
    });

    return true;
  });

  if (!claimed) {
    throw new AppError('Password reset link is invalid or expired', 400, 'INVALID_OR_EXPIRED_LINK');
  }

  void sendPasswordResetConfirmationEmail(tokenRecord.user.email, tokenRecord.user.fullName);
}

export async function acceptStaffInvite(
  input: AcceptInviteInput,
  meta: RequestMeta,
): Promise<void> {
  const tokenHash = hashToken(input.token);
  const now = new Date();

  const tokenRecord = await prisma.verificationToken.findUnique({
    where: { tokenHash },
    include: {
      user: { select: { id: true, email: true, status: true, fullName: true } },
    },
  });

  if (
    !tokenRecord ||
    tokenRecord.purpose !== 'STAFF_INVITE' ||
    tokenRecord.usedAt !== null ||
    tokenRecord.expiresAt <= now ||
    tokenRecord.user.status !== 'INVITED'
  ) {
    throw new AppError('Invite link is invalid or expired', 400, 'INVALID_OR_EXPIRED_LINK');
  }

  validatePasswordPolicy(input.password, tokenRecord.user.email);
  const passwordHash = await hashPassword(input.password);

  const claimed = await prisma.$transaction(async (tx) => {
    const res = await tx.verificationToken.updateMany({
      where: { id: tokenRecord.id, usedAt: null },
      data: { usedAt: now },
    });
    if (res.count !== 1) {
      return false;
    }

    await tx.user.update({
      where: { id: tokenRecord.userId },
      data: {
        ...(input.fullName ? { fullName: input.fullName.trim() } : {}),
        passwordHash,
        status: 'ACTIVE',
        isActive: true,
        emailVerifiedAt: now,
        passwordChangedAt: now,
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: tokenRecord.userId,
        type: 'INVITE_ACCEPTED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
      },
    });

    return true;
  });

  if (!claimed) {
    throw new AppError('Invite link is invalid or expired', 400, 'INVALID_OR_EXPIRED_LINK');
  }
}

export async function changePassword(
  userId: string,
  currentSessionId: string,
  input: ChangePasswordInput,
  meta: RequestMeta,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, fullName: true, email: true, passwordHash: true, status: true },
  });

  if (!user || user.status !== 'ACTIVE' || user.passwordHash === null) {
    throw new AppError('Session revoked or invalid', 401, 'SESSION_REVOKED');
  }

  const currentMatches = await verifyPassword(user.passwordHash, input.currentPassword);
  if (!currentMatches) {
    throw new AppError('Current password is incorrect', 401, 'INVALID_CREDENTIALS');
  }

  if (input.newPassword === input.currentPassword) {
    throw new AppError(
      'New password must be different from your current password',
      400,
      'VALIDATION_ERROR',
    );
  }

  validatePasswordPolicy(input.newPassword, user.email);
  const newPasswordHash = await hashPassword(input.newPassword);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newPasswordHash,
        passwordChangedAt: now,
      },
    });

    const otherSessions = await tx.session.findMany({
      where: { userId: user.id, id: { not: currentSessionId }, revokedAt: null },
      select: { id: true },
    });
    const otherIds = otherSessions.map((s) => s.id);

    if (otherIds.length > 0) {
      await tx.session.updateMany({
        where: { id: { in: otherIds }, revokedAt: null },
        data: { revokedAt: now, revokeReason: 'PASSWORD_CHANGE' },
      });
      await tx.refreshToken.updateMany({
        where: { sessionId: { in: otherIds }, status: 'ACTIVE' },
        data: { status: 'REVOKED' },
      });
    }

    await tx.session.update({
      where: { id: currentSessionId },
      data: { authenticatedAt: now },
    });

    await tx.securityEvent.create({
      data: {
        userId: user.id,
        sessionId: currentSessionId,
        type: 'PASSWORD_CHANGED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
      },
    });
  });

  void sendPasswordChangedEmail(user.email, user.fullName);
}

export async function loginWithPassword(input: LoginInput, meta: RequestMeta): Promise<AuthResult> {
  const email = normalizeEmail(input.email);
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      fullName: true,
      email: true,
      passwordHash: true,
      role: true,
      status: true,
      emailVerifiedAt: true,
    },
  });

  if (!user || user.passwordHash === null) {
    await verifyAgainstDummy(input.password);
    await prisma.securityEvent.create({
      data: {
        userId: user?.id ?? null,
        type: 'LOGIN_FAILED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: { reason: user ? 'no_password_set' : 'unknown_email' },
      },
    });
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await verifyPassword(user.passwordHash, input.password);
  if (!passwordMatches) {
    await prisma.securityEvent.create({
      data: {
        userId: user.id,
        type: 'LOGIN_FAILED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: { reason: 'wrong_password' },
      },
    });
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status === 'SUSPENDED') {
    throw new AppError('This account has been suspended', 403, 'ACCOUNT_SUSPENDED');
  }

  if (user.status !== 'ACTIVE') {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (needsPasswordRehash(user.passwordHash)) {
    const updatedHash = await hashPassword(input.password);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: updatedHash },
    });
  }

  return createLoginSession(user, meta);
}

export async function getCurrentUser(userId: string): Promise<AuthUserDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      emailVerifiedAt: true,
    },
  });

  if (!user) {
    throw new AppError('User not found', 401, 'SESSION_REVOKED');
  }

  return toAuthUserDto(user);
}

const DEV_ROLE_DEFAULTS: Record<UserRole, { fullName: string; email: string }> = {
  CUSTOMER: { fullName: 'Dev Customer', email: 'dev-customer@drivo.local' },
  OWNER: { fullName: 'Dev Owner', email: 'dev-owner@drivo.local' },
  STAFF: { fullName: 'Dev Staff', email: 'dev-staff@drivo.local' },
  ADMIN: { fullName: 'Dev Admin', email: 'dev-admin@drivo.local' },
};

export async function devLoginByRole(role: UserRole, meta: RequestMeta): Promise<AuthResult> {
  if (env.NODE_ENV !== 'development') {
    throw new AppError('Route not found', 404, 'ROUTE_NOT_FOUND');
  }

  let user = await prisma.user.findFirst({
    where: { role, status: 'ACTIVE' },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      emailVerifiedAt: true,
    },
  });

  if (!user) {
    const defaults = DEV_ROLE_DEFAULTS[role];
    const randomPassHash = await hashPassword(randomBytes(32).toString('base64url'));
    const branch =
      role === 'STAFF'
        ? await prisma.branch.findFirst({ where: { isActive: true }, select: { id: true } })
        : null;

    user = await prisma.user.create({
      data: {
        fullName: defaults.fullName,
        email: defaults.email,
        passwordHash: randomPassHash,
        phone: role === 'OWNER' ? '+1 555 010 2026' : null,
        role,
        status: 'ACTIVE',
        isActive: true,
        emailVerifiedAt: new Date(),
        branchId: branch?.id ?? null,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        emailVerifiedAt: true,
      },
    });
  }

  if (role === 'OWNER') {
    const existingBusiness = await prisma.ownerBusiness.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!existingBusiness) {
      await prisma.ownerBusiness.create({
        data: {
          userId: user.id,
          businessName: 'Dev Coastal Rentals',
          businessAddress: '240 Harbor Blvd, San Francisco, CA',
          phone: '+1 555 010 2026',
          status: 'PENDING',
        },
      });
    }
  }

  return createLoginSession(user, meta);
}
