import nodemailer from 'nodemailer';
import { env } from '../../config/env';
import { logger } from '../../config/logger';

export interface MailPayload {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const transporter = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_SECURE || env.SMTP_PORT === 465,
  ...(env.SMTP_USER && env.SMTP_PASS
    ? {
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        },
      }
    : {}),
});

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSubject(subject: string): string {
  return subject.replace(/[\r\n]+/g, ' ').trim();
}

const FIELD_LABELS: Record<string, string> = {
  businessName: 'Business Name',
  businessAddress: 'Business Address',
  phone: 'Business Phone',

  // Added 2026-12-29 (Ticket KYC-04)
  fullNameOnLicense: 'Full Name on License',
  dateOfBirth: 'Date of Birth',
  addressLine: 'Residential Address',
  city: 'City',
  state: 'State',
  postalCode: 'Postal / PIN Code',
  licenseNumber: 'Driving License Number',
  licenseIssuingState: 'License Issuing State',
  licenseVehicleClass: 'Vehicle Class',
  licenseIssueDate: 'License Issue Date',
  licenseExpiry: 'License Expiry Date',
  secondaryIdType: 'Secondary ID Type',
  secondaryIdLast4: 'Secondary ID Last 4',
  emergencyContactName: 'Emergency Contact Name',
  emergencyContactPhone: 'Emergency Contact Phone',
  emergencyContactRel: 'Emergency Contact Relation',
  licenseFront: 'Driving License Front Photo',
  licenseBack: 'Driving License Back Photo',
  secondaryId: 'Secondary ID Photo',
  selfie: 'Live Selfie Photo',
};

function formatFieldList(fields: string[]): string {
  return fields.map((field) => FIELD_LABELS[field] ?? field).join(', ');
}

function renderBrandedEmailHtml(options: {
  title: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaHref?: string;
}): string {
  const baseUrl = env.FRONTEND_URL.replace(/\/$/, '');
  const logoUrl = `${baseUrl}/drivo-logo-horizontal.png`;

  const ctaSection =
    options.ctaLabel && options.ctaHref
      ? `<p style="margin:24px 0 0;"><a href="${escapeHtml(options.ctaHref)}" style="display:inline-block;background-color:#00C2B8;color:#101D35;font-weight:700;font-size:14px;text-decoration:none;padding:12px 20px;border-radius:8px;">${escapeHtml(options.ctaLabel)}</a></p>`
      : '';

  return [
    '<!DOCTYPE html><html><body style="margin:0;padding:24px;background-color:#F8FAFC;font-family:Inter,Arial,sans-serif;color:#101D35;">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;">',
    '<tr><td style="padding:24px 28px;border-bottom:1px solid #E2E8F0;">',
    `<img src="${escapeHtml(logoUrl)}" alt="Drivo" width="132" style="display:block;height:auto;border:0;" />`,
    '</td></tr>',
    '<tr><td style="padding:28px;">',
    `<h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#101D35;">${escapeHtml(options.title)}</h1>`,
    `<div style="font-size:14px;line-height:1.6;color:#101D35;">${options.bodyHtml}</div>`,
    ctaSection,
    '</td></tr>',
    '<tr><td style="padding:16px 28px;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;">',
    'Drivo Car Rental Management Platform',
    '</td></tr></table></body></html>',
  ].join('');
}

export async function verifyMailTransport(): Promise<void> {
  if (env.NODE_ENV === 'test') {
    return;
  }
  try {
    await transporter.verify();
    logger.info({ smtpHost: env.SMTP_HOST, smtpPort: env.SMTP_PORT }, 'SMTP mail transport ready');
  } catch (error) {
    logger.warn(
      { err: error, smtpHost: env.SMTP_HOST, smtpPort: env.SMTP_PORT },
      'SMTP mail transport verification failed; emails will not be delivered until SMTP is reachable',
    );
  }
}

export async function sendMail(payload: MailPayload): Promise<void> {
  if (env.NODE_ENV === 'test') {
    return;
  }

  const subject = sanitizeSubject(payload.subject);

  try {
    const info = await transporter.sendMail({
      from: env.MAIL_FROM,
      to: payload.to,
      subject,
      text: payload.text,
      html: payload.html,
    });
    logger.info(
      { recipient: payload.to, subject, messageId: info.messageId },
      'Email sent via SMTP',
    );
  } catch (error) {
    logger.error({ err: error, recipient: payload.to, subject }, 'Failed to send email');
  }
}

export async function sendVerificationEmail(
  to: string,
  fullName: string,
  rawToken: string,
): Promise<void> {
  const link = `${env.FRONTEND_URL.replace(/\/$/, '')}/verify-email#token=${rawToken}`;
  const safeName = escapeHtml(fullName);
  await sendMail({
    to,
    subject: 'Verify your Drivo email address',
    text: `Hi ${fullName},\n\nPlease verify your Drivo email address by opening this link:\n${link}\n\nThis link expires in 24 hours.`,
    html: renderBrandedEmailHtml({
      title: 'Verify your email address',
      bodyHtml: `<p>Hi ${safeName},</p><p>Please verify your Drivo email address to activate your account workflows. This link expires in 24 hours.</p>`,
      ctaLabel: 'Verify Email',
      ctaHref: link,
    }),
  });
}

export async function sendExistingEmailRegistrationNotice(to: string): Promise<void> {
  await sendMail({
    to,
    subject: 'Drivo registration attempt',
    text: 'Someone attempted to register a Drivo account using your email address. If this was you, please sign in or reset your password.',
    html: renderBrandedEmailHtml({
      title: 'Drivo registration notice',
      bodyHtml:
        '<p>Someone attempted to register a Drivo account using your email address. If this was you, please sign in or reset your password.</p>',
    }),
  });
}

export async function sendPasswordResetEmail(
  to: string,
  fullName: string,
  rawToken: string,
): Promise<void> {
  const link = `${env.FRONTEND_URL.replace(/\/$/, '')}/reset-password#token=${rawToken}`;
  const safeName = escapeHtml(fullName);
  await sendMail({
    to,
    subject: 'Reset your Drivo password',
    text: `Hi ${fullName},\n\nUse this link to reset your Drivo password:\n${link}\n\nThis link expires in 30 minutes. If you did not request a reset, you can ignore this email.`,
    html: renderBrandedEmailHtml({
      title: 'Reset your password',
      bodyHtml: `<p>Hi ${safeName},</p><p>Use the button below to reset your Drivo password. This link expires in 30 minutes.</p>`,
      ctaLabel: 'Reset Password',
      ctaHref: link,
    }),
  });
}

export async function sendPasswordChangedEmail(to: string, fullName: string): Promise<void> {
  const safeName = escapeHtml(fullName);
  await sendMail({
    to,
    subject: 'Your Drivo password was changed',
    text: `Hi ${fullName},\n\nYour Drivo password was recently changed. If this was not you, reset your password immediately and contact support.`,
    html: renderBrandedEmailHtml({
      title: 'Password changed',
      bodyHtml: `<p>Hi ${safeName},</p><p>Your Drivo password was recently changed. If this was not you, reset your password immediately and contact support.</p>`,
    }),
  });
}

export async function sendPasswordResetConfirmationEmail(
  to: string,
  fullName: string,
): Promise<void> {
  const safeName = escapeHtml(fullName);
  await sendMail({
    to,
    subject: 'Your Drivo password has been reset',
    text: `Hi ${fullName},\n\nYour password has been reset and all active sessions have been signed out.`,
    html: renderBrandedEmailHtml({
      title: 'Password reset completed',
      bodyHtml: `<p>Hi ${safeName},</p><p>Your password has been reset and all active sessions have been signed out.</p>`,
    }),
  });
}

export async function sendStaffInviteEmail(
  to: string,
  fullName: string,
  rawToken: string,
): Promise<void> {
  const link = `${env.FRONTEND_URL.replace(/\/$/, '')}/accept-invite#token=${rawToken}`;
  const safeName = escapeHtml(fullName);
  await sendMail({
    to,
    subject: 'You are invited to join Drivo Staff',
    text: `Hi ${fullName},\n\nAn administrator invited you to join Drivo as staff. Complete your account setup here:\n${link}\n\nThis invite expires in 48 hours.`,
    html: renderBrandedEmailHtml({
      title: 'Staff account invitation',
      bodyHtml: `<p>Hi ${safeName},</p><p>An administrator invited you to join Drivo as staff. Complete your account setup using the button below within 48 hours.</p>`,
      ctaLabel: 'Accept Staff Invite',
      ctaHref: link,
    }),
  });
}

export async function sendSuspiciousActivityEmail(to: string, fullName: string): Promise<void> {
  const safeName = escapeHtml(fullName);
  await sendMail({
    to,
    subject: 'Suspicious sign-in activity detected on Drivo',
    text: `Hi ${fullName},\n\nWe detected suspicious session token reuse on your Drivo account and signed out that session for your security. Please sign in again and consider changing your password.`,
    html: renderBrandedEmailHtml({
      title: 'Security alert',
      bodyHtml: `<p>Hi ${safeName},</p><p>We detected suspicious session token reuse on your Drivo account and signed out that session for your security. Please sign in again and consider changing your password.</p>`,
    }),
  });
}

export async function sendAdminNewOwnerEmail(
  recipients: string[],
  data: {
    ownerName: string;
    businessName: string;
    submittedAt: Date;
    applicationId: string;
  },
): Promise<void> {
  if (recipients.length === 0) {
    return;
  }
  const link = `${env.FRONTEND_URL.replace(/\/$/, '')}/admin/owners/${data.applicationId}`;
  const formattedDate = data.submittedAt.toUTCString();
  const safeOwner = escapeHtml(data.ownerName);
  const safeBusiness = escapeHtml(data.businessName);

  await Promise.all(
    recipients.map((to) =>
      sendMail({
        to,
        subject: `New owner waiting for approval: ${data.businessName}`,
        text: `Owner ${data.ownerName} verified their email for ${data.businessName} (submitted ${formattedDate}).\n\nReview application: ${link}`,
        html: renderBrandedEmailHtml({
          title: 'New owner waiting for approval',
          bodyHtml: `<p><strong>Owner:</strong> ${safeOwner}</p><p><strong>Business:</strong> ${safeBusiness}</p><p><strong>Submitted:</strong> ${escapeHtml(formattedDate)}</p>`,
          ctaLabel: 'Review application',
          ctaHref: link,
        }),
      }),
    ),
  );
}

export async function sendAdminOwnerResubmittedEmail(
  recipients: string[],
  data: {
    ownerName: string;
    businessName: string;
    changedFields: string[];
    applicationId: string;
  },
): Promise<void> {
  if (recipients.length === 0) {
    return;
  }
  const link = `${env.FRONTEND_URL.replace(/\/$/, '')}/admin/owners/${data.applicationId}`;
  const fieldsLabel = formatFieldList(data.changedFields);
  const safeBusiness = escapeHtml(data.businessName);
  const safeOwner = escapeHtml(data.ownerName);
  const safeFields = escapeHtml(fieldsLabel || 'Business details');

  await Promise.all(
    recipients.map((to) =>
      sendMail({
        to,
        subject: `${data.businessName} resubmitted their details`,
        text: `${data.businessName} (${data.ownerName}) updated and resubmitted their business application.\nUpdated fields: ${fieldsLabel || 'Business details'}\n\nReview application: ${link}`,
        html: renderBrandedEmailHtml({
          title: 'Owner application resubmitted',
          bodyHtml: `<p><strong>Business:</strong> ${safeBusiness}</p><p><strong>Owner:</strong> ${safeOwner}</p><p><strong>Updated fields:</strong> ${safeFields}</p>`,
          ctaLabel: 'Review application',
          ctaHref: link,
        }),
      }),
    ),
  );
}

export async function sendOwnerChangesRequestedEmail(
  to: string,
  data: {
    ownerName: string;
    businessName: string;
    message: string;
    fields: string[];
  },
): Promise<void> {
  const link = `${env.FRONTEND_URL.replace(/\/$/, '')}/owner`;
  const fieldsLabel = formatFieldList(data.fields);
  const safeName = escapeHtml(data.ownerName);
  const safeBusiness = escapeHtml(data.businessName);
  const safeMessage = escapeHtml(data.message);
  const safeFields = escapeHtml(fieldsLabel);

  await sendMail({
    to,
    subject: 'Please update your Drivo business details',
    text: `Hi ${data.ownerName},\n\nAn administrator reviewed ${data.businessName} and requested updates before approval.\n\nMessage: ${data.message}\nFields to update: ${fieldsLabel}\n\nUpdate details: ${link}`,
    html: renderBrandedEmailHtml({
      title: 'Please update your business details',
      bodyHtml: `<p>Hi ${safeName},</p><p>An administrator reviewed <strong>${safeBusiness}</strong> and requested updates before approval:</p><p style="padding:12px 14px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;color:#101D35;">${safeMessage}</p><p><strong>Fields to update:</strong> ${safeFields}</p>`,
      ctaLabel: 'Update details',
      ctaHref: link,
    }),
  });
}

export async function sendOwnerApprovedEmail(
  to: string,
  data: {
    ownerName: string;
    businessName: string;
  },
): Promise<void> {
  const link = `${env.FRONTEND_URL.replace(/\/$/, '')}/owner`;
  const safeName = escapeHtml(data.ownerName);
  const safeBusiness = escapeHtml(data.businessName);

  await sendMail({
    to,
    subject: 'Your Drivo business is approved',
    text: `Hi ${data.ownerName},\n\nGreat news for ${data.businessName}! Your information has been verified. You can now start your business on Drivo.\n\nGo to dashboard: ${link}`,
    html: renderBrandedEmailHtml({
      title: 'Your Drivo business is approved',
      bodyHtml: `<p>Hi ${safeName},</p><p><strong>${safeBusiness}</strong> has been approved.</p><p>Your information has been verified. You can now start your business on Drivo.</p>`,
      ctaLabel: 'Go to dashboard',
      ctaHref: link,
    }),
  });
}

export async function sendOwnerRejectedEmail(
  to: string,
  data: {
    ownerName: string;
    businessName: string;
    reason: string;
  },
): Promise<void> {
  const safeName = escapeHtml(data.ownerName);
  const safeBusiness = escapeHtml(data.businessName);
  const safeReason = escapeHtml(data.reason);

  await sendMail({
    to,
    subject: 'Update on your Drivo application',
    text: `Hi ${data.ownerName},\n\nWe reviewed your business application for ${data.businessName}, and it was not approved at this time.\n\nReason: ${data.reason}`,
    html: renderBrandedEmailHtml({
      title: 'Update on your Drivo application',
      bodyHtml: `<p>Hi ${safeName},</p><p>We reviewed your business application for <strong>${safeBusiness}</strong>, and it was not approved at this time.</p><p style="padding:12px 14px;background:#FEF2F2;border:1px solid #FECACA;border-radius:8px;color:#DC2626;">${safeReason}</p>`,
    }),
  });
}

// Added 2026-12-29 (Ticket KYC-04)
export async function sendAdminKycSubmittedEmail(
  recipients: string[],
  data: {
    customerName: string;
    licenseMasked: string;
    profileId: string;
    resubmitted: boolean;
  },
): Promise<void> {
  if (recipients.length === 0) {
    return;
  }
  const link = `${env.FRONTEND_URL.replace(/\/$/, '')}/admin/kyc/${data.profileId}`;
  const actionLabel = data.resubmitted ? 'resubmitted' : 'submitted';
  const safeName = escapeHtml(data.customerName);
  const safeMasked = escapeHtml(data.licenseMasked);

  await Promise.all(
    recipients.map((to) =>
      sendMail({
        to,
        subject: `Customer KYC ${actionLabel}: ${data.customerName}`,
        text: `${data.customerName} ${actionLabel} KYC verification (DL: ${data.licenseMasked}).\n\nReview KYC: ${link}`,
        html: renderBrandedEmailHtml({
          title: data.resubmitted ? 'Customer KYC resubmitted' : 'New customer KYC for review',
          bodyHtml: `<p><strong>Customer:</strong> ${safeName}</p><p><strong>License:</strong> ${safeMasked}</p>`,
          ctaLabel: 'Review KYC',
          ctaHref: link,
        }),
      }),
    ),
  );
}

export async function sendCustomerKycApprovedEmail(
  to: string,
  data: { customerName: string; licenseExpiryIso: string },
): Promise<void> {
  const link = `${env.FRONTEND_URL.replace(/\/$/, '')}/customer/kyc`;
  const safeName = escapeHtml(data.customerName);
  const safeExpiry = escapeHtml(data.licenseExpiryIso);

  await sendMail({
    to,
    subject: 'Your Drivo KYC is verified',
    text: `Hi ${data.customerName},\n\nYour identity and driving license are verified until ${data.licenseExpiryIso}. You can now book vehicles on Drivo.\n\nView status: ${link}`,
    html: renderBrandedEmailHtml({
      title: 'Your KYC is verified',
      bodyHtml: `<p>Hi ${safeName},</p><p>Your identity and driving license have been approved and remain verified until <strong>${safeExpiry}</strong>.</p>`,
      ctaLabel: 'Go to KYC Status',
      ctaHref: link,
    }),
  });
}

export async function sendCustomerKycChangesRequestedEmail(
  to: string,
  data: { customerName: string; message: string; fields: string[] },
): Promise<void> {
  const link = `${env.FRONTEND_URL.replace(/\/$/, '')}/customer/kyc`;
  const fieldsLabel = formatFieldList(data.fields);
  const safeName = escapeHtml(data.customerName);
  const safeMessage = escapeHtml(data.message);
  const safeFields = escapeHtml(fieldsLabel);

  await sendMail({
    to,
    subject: 'Action required: update your Drivo KYC details',
    text: `Hi ${data.customerName},\n\nAn administrator requested updates before approving your KYC.\n\nMessage: ${data.message}\nFields to update: ${fieldsLabel}\n\nUpdate KYC: ${link}`,
    html: renderBrandedEmailHtml({
      title: 'Please update your KYC details',
      bodyHtml: `<p>Hi ${safeName},</p><p>An administrator requested updates before approving your KYC:</p><p style="padding:12px 14px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;color:#101D35;">${safeMessage}</p><p><strong>Fields to update:</strong> ${safeFields}</p>`,
      ctaLabel: 'Update KYC',
      ctaHref: link,
    }),
  });
}

export async function sendCustomerKycRejectedEmail(
  to: string,
  data: { customerName: string; reason: string },
): Promise<void> {
  const safeName = escapeHtml(data.customerName);
  const safeReason = escapeHtml(data.reason);

  await sendMail({
    to,
    subject: 'Update on your Drivo KYC verification',
    text: `Hi ${data.customerName},\n\nYour KYC submission could not be approved at this time.\n\nReason: ${data.reason}`,
    html: renderBrandedEmailHtml({
      title: 'KYC verification update',
      bodyHtml: `<p>Hi ${safeName},</p><p>Your KYC submission could not be approved at this time.</p><p style="padding:12px 14px;background:#FEF2F2;border:1px solid #FECACA;border-radius:8px;color:#DC2626;">${safeReason}</p>`,
    }),
  });
}

export async function sendAdminBookingKycFlaggedEmail(
  recipients: string[],
  data: {
    bookingCode: string;
    customerName: string;
    ownerNotes: string;
    profileId: string;
  },
): Promise<void> {
  if (recipients.length === 0) {
    return;
  }
  const link = `${env.FRONTEND_URL.replace(/\/$/, '')}/admin/kyc/${data.profileId}`;
  const safeBooking = escapeHtml(data.bookingCode);
  const safeCustomer = escapeHtml(data.customerName);
  const safeNotes = escapeHtml(data.ownerNotes);

  await Promise.all(
    recipients.map((to) =>
      sendMail({
        to,
        subject: `Handover KYC flagged for booking ${data.bookingCode}`,
        text: `An owner flagged customer ${data.customerName} during KYC handover verification for booking ${data.bookingCode}.\n\nNotes: ${data.ownerNotes}\n\nInspect profile: ${link}`,
        html: renderBrandedEmailHtml({
          title: 'Booking KYC handover flagged',
          bodyHtml: `<p><strong>Booking:</strong> ${safeBooking}</p><p><strong>Customer:</strong> ${safeCustomer}</p><p style="padding:12px 14px;background:#FEF2F2;border:1px solid #FECACA;border-radius:8px;color:#DC2626;">${safeNotes}</p>`,
          ctaLabel: 'Review Customer KYC',
          ctaHref: link,
        }),
      }),
    ),
  );
}
