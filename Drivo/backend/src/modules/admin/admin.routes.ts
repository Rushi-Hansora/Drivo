import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest';
import { requireAuth, requireRecentAuth, requireRole } from '../auth/auth.middleware';
import { inviteStaffHandler, updateUserStatusHandler } from './admin.controller';
import { inviteStaffSchema, updateUserStatusSchema, userIdParamsSchema } from './admin.schemas';

const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'), requireRecentAuth(15));

adminRouter.post('/staff/invite', validateRequest({ body: inviteStaffSchema }), inviteStaffHandler);

adminRouter.patch(
  '/users/:id/status',
  validateRequest({ params: userIdParamsSchema, body: updateUserStatusSchema }),
  updateUserStatusHandler,
);

export { adminRouter };
