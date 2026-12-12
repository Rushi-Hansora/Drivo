import { z } from 'zod';
import type { PasswordEvaluation, PasswordRuleCheck } from '@/types/auth';

export function evaluatePassword(password: string, email?: string): PasswordEvaluation {
  const localPart = email ? (email.split('@')[0]?.trim().toLowerCase() ?? '') : '';
  const hasLength = password.length >= 12;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9\s]/.test(password);
  const noEmail = localPart.length < 3 || !password.toLowerCase().includes(localPart);

  const checks: PasswordRuleCheck[] = [
    { id: 'length', label: 'At least 12 characters', passed: hasLength },
    { id: 'uppercase', label: 'Uppercase letter (A-Z)', passed: hasUpper },
    { id: 'lowercase', label: 'Lowercase letter (a-z)', passed: hasLower },
    { id: 'number', label: 'Number (0-9)', passed: hasNumber },
    { id: 'special', label: 'Special character (!@#$...)', passed: hasSpecial },
    ...(localPart.length >= 3
      ? [{ id: 'noEmail' as const, label: 'Must not contain your email username', passed: noEmail }]
      : []),
  ];

  const ruleScore = [hasLength, hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;
  let strengthLabel: PasswordEvaluation['strengthLabel'] = 'Too short';
  if (password.length > 0 && !hasLength) {
    strengthLabel = 'Too short';
  } else if (ruleScore <= 2) {
    strengthLabel = 'Weak';
  } else if (ruleScore === 3) {
    strengthLabel = 'Fair';
  } else if (ruleScore === 4) {
    strengthLabel = 'Good';
  } else if (ruleScore === 5 && noEmail) {
    strengthLabel = 'Strong';
  } else if (ruleScore === 5) {
    strengthLabel = 'Good';
  }

  return {
    score: password.length === 0 ? 0 : ruleScore,
    maxScore: 5,
    strengthLabel,
    checks,
    isBackendValid: hasLength && password.length <= 128 && noEmail,
    isStrongRecommended: hasLength && hasUpper && hasLower && hasNumber && hasSpecial && noEmail,
  };
}

const strongPasswordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .max(128, 'Password must not exceed 128 characters')
  .regex(/[A-Z]/, 'Include at least one uppercase letter')
  .regex(/[a-z]/, 'Include at least one lowercase letter')
  .regex(/\d/, 'Include at least one number')
  .regex(/[^A-Za-z0-9\s]/, 'Include at least one special character');

export const loginFormSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const customerSignupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name must not exceed 100 characters'),
    email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address').max(255),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    acceptedTerms: z.boolean().refine((val) => val === true, {
      message: 'Please accept the Terms of Service and Privacy Policy',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .refine(
    (data) => {
      const local = data.email.split('@')[0]?.trim().toLowerCase() ?? '';
      return local.length < 3 || !data.password.toLowerCase().includes(local);
    },
    {
      message: 'Password must not contain your email username',
      path: ['password'],
    },
  );

export const ownerStep1Schema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Owner full name must be at least 2 characters')
      .max(100, 'Full name must not exceed 100 characters'),
    businessEmail: z
      .string()
      .trim()
      .min(1, 'Business email is required')
      .email('Enter a valid business email address')
      .max(255),
    phone: z
      .string()
      .trim()
      .min(7, 'Enter a valid phone number')
      .max(20, 'Phone number is too long')
      .regex(/^[+\d\s()-]{7,20}$/, 'Enter a valid phone number'),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .refine(
    (data) => {
      const local = data.businessEmail.split('@')[0]?.trim().toLowerCase() ?? '';
      return local.length < 3 || !data.password.toLowerCase().includes(local);
    },
    {
      message: 'Password must not contain your business email username',
      path: ['password'],
    },
  );

export const ownerStep2Schema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, 'Business name must be at least 2 characters')
    .max(120, 'Business name is too long'),
  businessAddress: z
    .string()
    .trim()
    .min(5, 'Enter the primary branch or business address')
    .max(250, 'Business address is too long'),
  acceptedTerms: z.boolean().refine((val) => val === true, {
    message: 'Please accept the Terms of Service and Privacy Policy',
  }),
});

export const forgotPasswordFormSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
});

export const resetPasswordFormSchema = z
  .object({
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type CustomerSignupValues = z.infer<typeof customerSignupSchema>;
export type OwnerStep1Values = z.infer<typeof ownerStep1Schema>;
export type OwnerStep2Values = z.infer<typeof ownerStep2Schema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>;
