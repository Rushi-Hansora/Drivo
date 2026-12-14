import { z } from 'zod';

export const resubmitBusinessSchema = z
  .object({
    businessName: z
      .string()
      .trim()
      .min(2, 'Business name must be at least 2 characters')
      .max(120, 'Business name is too long'),
    businessAddress: z
      .string()
      .trim()
      .min(5, 'Business address must be at least 5 characters')
      .max(250, 'Business address is too long'),
    phone: z
      .string()
      .trim()
      .min(7, 'Phone number is required')
      .max(20, 'Phone number is too long')
      .regex(/^[+\d\s()-]{7,20}$/, 'Enter a valid phone number'),
  })
  .strict();

export type ResubmitBusinessInput = z.infer<typeof resubmitBusinessSchema>;
