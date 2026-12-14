import { z } from 'zod';

export const inviteStaffSchema = z
  .object({
    email: z.string().trim().email('Valid email is required').max(255),
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    branchId: z.string().uuid('Invalid branchId').optional(),
  })
  .strict();

export const userIdParamsSchema = z
  .object({
    id: z.string().uuid('Invalid user id'),
  })
  .strict();

export const updateUserStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'SUSPENDED']),
  })
  .strict();

export const listOwnerApplicationsQuerySchema = z
  .object({
    status: z.enum(['PENDING', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED']).optional(),
    search: z.string().trim().max(120).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

export const applicationIdParamsSchema = z
  .object({
    id: z.string().uuid('Invalid application id'),
  })
  .strict();

export const approveApplicationSchema = z
  .object({
    version: z.number().int().positive('Valid application version is required'),
  })
  .strict();

export const OWNER_FLAGGABLE_FIELDS = ['businessName', 'businessAddress', 'phone'] as const;

export const requestChangesSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(10, 'Feedback message must be at least 10 characters')
      .max(500, 'Feedback message must not exceed 500 characters'),
    fields: z.array(z.enum(OWNER_FLAGGABLE_FIELDS)).min(1, 'Select at least one field to update'),
    version: z.number().int().positive('Valid application version is required'),
  })
  .strict();

export const rejectApplicationSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(5, 'Rejection reason must be at least 5 characters')
      .max(500, 'Rejection reason must not exceed 500 characters'),
    version: z.number().int().positive('Valid application version is required'),
  })
  .strict();

export const notificationIdParamsSchema = z
  .object({
    id: z.string().uuid('Invalid notification id'),
  })
  .strict();

export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type ListOwnerApplicationsQuery = z.infer<typeof listOwnerApplicationsQuerySchema>;
export type ApproveApplicationInput = z.infer<typeof approveApplicationSchema>;
export type RequestChangesInput = z.infer<typeof requestChangesSchema>;
export type RejectApplicationInput = z.infer<typeof rejectApplicationSchema>;
