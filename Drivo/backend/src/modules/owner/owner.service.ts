import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/appError';
import { type RequestMeta, truncateUserAgent } from '../auth/session.service';
import { sendAdminOwnerResubmittedEmail } from '../mail/mail.service';
import type { ResubmitBusinessInput } from './owner.schemas';

export async function getOwnerBusiness(userId: string) {
  const business = await prisma.ownerBusiness.findUnique({
    where: { userId },
    select: {
      id: true,
      businessName: true,
      businessAddress: true,
      phone: true,
      status: true,
      reviewMessage: true,
      flaggedFields: true,
      submittedAt: true,
      reviewedAt: true,
      version: true,
      updatedAt: true,
      user: {
        select: {
          fullName: true,
          email: true,
          emailVerifiedAt: true,
        },
      },
    },
  });

  if (!business) {
    throw new AppError('Owner business profile not found', 404, 'NOT_FOUND');
  }

  return {
    id: business.id,
    businessName: business.businessName,
    businessAddress: business.businessAddress,
    phone: business.phone,
    status: business.status,
    reviewMessage: business.reviewMessage,
    flaggedFields: business.flaggedFields,
    submittedAt: business.submittedAt,
    reviewedAt: business.reviewedAt,
    version: business.version,
    updatedAt: business.updatedAt,
    ownerName: business.user.fullName,
    ownerEmail: business.user.email,
    emailVerified: business.user.emailVerifiedAt !== null,
  };
}

export async function resubmitOwnerBusiness(
  userId: string,
  input: ResubmitBusinessInput,
  meta: RequestMeta,
) {
  const existing = await prisma.ownerBusiness.findUnique({
    where: { userId },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },
    },
  });

  if (!existing) {
    throw new AppError('Owner business profile not found', 404, 'NOT_FOUND');
  }

  if (existing.status !== 'CHANGES_REQUESTED') {
    throw new AppError(
      'Business details can only be updated when changes have been requested.',
      409,
      'INVALID_STATUS_TRANSITION',
    );
  }

  const nextName = input.businessName.trim();
  const nextAddress = input.businessAddress.trim();
  const nextPhone = input.phone.trim();

  const changedFields: string[] = [];
  if (nextName !== existing.businessName) changedFields.push('businessName');
  if (nextAddress !== existing.businessAddress) changedFields.push('businessAddress');
  if (nextPhone !== existing.phone) changedFields.push('phone');

  const recordedFields =
    changedFields.length > 0 ? changedFields : ['businessName', 'businessAddress', 'phone'];

  const now = new Date();
  let adminEmails: string[] = [];

  await prisma.$transaction(async (tx) => {
    const updateRes = await tx.ownerBusiness.updateMany({
      where: {
        id: existing.id,
        status: 'CHANGES_REQUESTED',
        version: existing.version,
      },
      data: {
        businessName: nextName,
        businessAddress: nextAddress,
        phone: nextPhone,
        status: 'PENDING',
        reviewMessage: null,
        flaggedFields: [],
        submittedAt: now,
        version: { increment: 1 },
      },
    });

    if (updateRes.count !== 1) {
      throw new AppError('Business application state changed. Please refresh.', 409, 'CONFLICT');
    }

    await tx.user.update({
      where: { id: userId },
      data: { phone: nextPhone },
    });

    await tx.ownerReviewEvent.create({
      data: {
        businessId: existing.id,
        actorId: userId,
        action: 'RESUBMITTED',
        message: 'Owner updated details and resubmitted for approval.',
        fields: recordedFields,
      },
    });

    await tx.securityEvent.create({
      data: {
        userId,
        type: 'OWNER_RESUBMITTED',
        ipAddress: meta.ipAddress ?? null,
        userAgent: truncateUserAgent(meta.userAgent),
        metadata: { businessId: existing.id, changedFields: recordedFields },
      },
    });

    const admins = await tx.user.findMany({
      where: { role: 'ADMIN', status: 'ACTIVE' },
      select: { id: true, email: true },
    });

    if (admins.length > 0) {
      await tx.notification.createMany({
        data: admins.map((admin) => ({
          recipientId: admin.id,
          type: 'OWNER_RESUBMITTED',
          title: `${nextName} resubmitted their details`,
          body: `${existing.user.fullName} updated ${recordedFields.join(', ')} and resubmitted for review.`,
          businessId: existing.id,
        })),
      });
      adminEmails = admins.map((admin) => admin.email);
    }
  });

  if (adminEmails.length > 0) {
    void sendAdminOwnerResubmittedEmail(adminEmails, {
      ownerName: existing.user.fullName,
      businessName: nextName,
      changedFields: recordedFields,
      applicationId: existing.id,
    });
  }

  return getOwnerBusiness(userId);
}
