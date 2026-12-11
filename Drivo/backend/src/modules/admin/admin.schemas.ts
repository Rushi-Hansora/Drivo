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

export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
