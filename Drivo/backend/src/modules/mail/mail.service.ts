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

  try {
    const info = await transporter.sendMail({
      from: env.MAIL_FROM,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
    });
    logger.info(
      { recipient: payload.to, subject: payload.subject, messageId: info.messageId },
      'Email sent via SMTP',
    );
  } catch (error) {
    logger.error(
      { err: error, recipient: payload.to, subject: payload.subject },
      'Failed to send email',
    );
  }
}

export async function sendVerificationEmail(
  to: string,
  fullName: string,
  rawToken: string,
): Promise<void> {
  const link = `${env.FRONTEND_URL}/verify-email#token=${rawToken}`;
  await sendMail({
    to,
    subject: 'Verify your Drivo email address',
    text: `Hi ${fullName},\n\nPlease verify your Drivo email address by opening this link:\n${link}\n\nThis link expires in 24 hours.`,
    html: `<p>Hi ${fullName},</p><p>Please verify your Drivo email address by clicking the link below:</p><p><a href="${link}">Verify Email</a></p><p>This link expires in 24 hours.</p>`,
  });
}

export async function sendExistingEmailRegistrationNotice(to: string): Promise<void> {
  await sendMail({
    to,
    subject: 'Drivo registration attempt',
    text: 'Someone attempted to register a Drivo account using your email address. If this was you, please sign in or reset your password.',
    html: '<p>Someone attempted to register a Drivo account using your email address. If this was you, please sign in or reset your password.</p>',
  });
}

export async function sendPasswordResetEmail(
  to: string,
  fullName: string,
  rawToken: string,
): Promise<void> {
  const link = `${env.FRONTEND_URL}/reset-password#token=${rawToken}`;
  await sendMail({
    to,
    subject: 'Reset your Drivo password',
    text: `Hi ${fullName},\n\nUse this link to reset your Drivo password:\n${link}\n\nThis link expires in 30 minutes. If you did not request a reset, you can ignore this email.`,
    html: `<p>Hi ${fullName},</p><p>Use the link below to reset your Drivo password:</p><p><a href="${link}">Reset Password</a></p><p>This link expires in 30 minutes.</p>`,
  });
}

export async function sendPasswordChangedEmail(to: string, fullName: string): Promise<void> {
  await sendMail({
    to,
    subject: 'Your Drivo password was changed',
    text: `Hi ${fullName},\n\nYour Drivo password was recently changed. If this was not you, reset your password immediately and contact support.`,
    html: `<p>Hi ${fullName},</p><p>Your Drivo password was recently changed. If this was not you, reset your password immediately and contact support.</p>`,
  });
}

export async function sendPasswordResetConfirmationEmail(
  to: string,
  fullName: string,
): Promise<void> {
  await sendMail({
    to,
    subject: 'Your Drivo password has been reset',
    text: `Hi ${fullName},\n\nYour password has been reset and all active sessions have been signed out.`,
    html: `<p>Hi ${fullName},</p><p>Your password has been reset and all active sessions have been signed out.</p>`,
  });
}

export async function sendStaffInviteEmail(
  to: string,
  fullName: string,
  rawToken: string,
): Promise<void> {
  const link = `${env.FRONTEND_URL}/accept-invite#token=${rawToken}`;
  await sendMail({
    to,
    subject: 'You are invited to join Drivo Staff',
    text: `Hi ${fullName},\n\nAn administrator invited you to join Drivo as staff. Complete your account setup here:\n${link}\n\nThis invite expires in 48 hours.`,
    html: `<p>Hi ${fullName},</p><p>An administrator invited you to join Drivo as staff. Complete your account setup using the link below:</p><p><a href="${link}">Accept Staff Invite</a></p><p>This invite expires in 48 hours.</p>`,
  });
}

export async function sendSuspiciousActivityEmail(to: string, fullName: string): Promise<void> {
  await sendMail({
    to,
    subject: 'Suspicious sign-in activity detected on Drivo',
    text: `Hi ${fullName},\n\nWe detected suspicious session token reuse on your Drivo account and signed out that session for your security. Please sign in again and consider changing your password.`,
    html: `<p>Hi ${fullName},</p><p>We detected suspicious session token reuse on your Drivo account and signed out that session for your security. Please sign in again and consider changing your password.</p>`,
  });
}
