import { z } from 'zod';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    email: z.string().trim().email('Valid email is required').max(255),
    password: z.string().min(12, 'Password must be at least 12 characters').max(128),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email('Valid email is required').max(255),
    password: z.string().min(1, 'Password is required').max(128),
  })
  .strict();

export const verifyEmailSchema = z
  .object({
    token: z.string().trim().min(1, 'Verification token is required'),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: z.string().trim().email('Valid email is required').max(255),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(1, 'Reset token is required'),
    newPassword: z.string().min(12, 'Password must be at least 12 characters').max(128),
  })
  .strict();

export const acceptInviteSchema = z
  .object({
    token: z.string().trim().min(1, 'Invite token is required'),
    password: z.string().min(12, 'Password must be at least 12 characters').max(128),
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100)
      .optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(128),
    newPassword: z.string().min(12, 'New password must be at least 12 characters').max(128),
  })
  .strict();

export const sessionIdParamsSchema = z
  .object({
    id: z.string().uuid('Invalid session id'),
  })
  .strict();

export const devLoginSchema = z
  .object({
    role: z.enum(['CUSTOMER', 'STAFF', 'ADMIN']),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type DevLoginInput = z.infer<typeof devLoginSchema>;
