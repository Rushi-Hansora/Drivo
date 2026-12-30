import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest';
import { requireAuth, requireRecentAuth, requireRole } from '../auth/auth.middleware';
import { adminVehiclesRouter } from '../listings/listings.routes';
import {
  approveOwnerApplicationHandler,
  getOwnerApplicationDetailHandler,
  inviteStaffHandler,
  listAdminNotificationsHandler,
  listOwnerApplicationsHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
  rejectOwnerApplicationHandler,
  requestOwnerChangesHandler,
  updateUserStatusHandler,
} from './admin.controller';
import {
  applicationIdParamsSchema,
  approveApplicationSchema,
  inviteStaffSchema,
  listOwnerApplicationsQuerySchema,
  notificationIdParamsSchema,
  rejectApplicationSchema,
  requestChangesSchema,
  updateUserStatusSchema,
  userIdParamsSchema,
} from './admin.schemas';

// Added 2026-12-29 (Ticket KYC-04)
import { adminKycRouter } from '../kyc/kyc.routes';

const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.post(
  '/staff/invite',
  requireRecentAuth(15),
  validateRequest({ body: inviteStaffSchema }),
  inviteStaffHandler,
);

adminRouter.patch(
  '/users/:id/status',
  requireRecentAuth(15),
  validateRequest({ params: userIdParamsSchema, body: updateUserStatusSchema }),
  updateUserStatusHandler,
);

adminRouter.get(
  '/owner-applications',
  validateRequest({ query: listOwnerApplicationsQuerySchema }),
  listOwnerApplicationsHandler,
);

adminRouter.get(
  '/owner-applications/:id',
  validateRequest({ params: applicationIdParamsSchema }),
  getOwnerApplicationDetailHandler,
);

adminRouter.post(
  '/owner-applications/:id/approve',
  validateRequest({ params: applicationIdParamsSchema, body: approveApplicationSchema }),
  approveOwnerApplicationHandler,
);

adminRouter.post(
  '/owner-applications/:id/request-changes',
  validateRequest({ params: applicationIdParamsSchema, body: requestChangesSchema }),
  requestOwnerChangesHandler,
);

adminRouter.post(
  '/owner-applications/:id/reject',
  validateRequest({ params: applicationIdParamsSchema, body: rejectApplicationSchema }),
  rejectOwnerApplicationHandler,
);

adminRouter.get('/notifications', listAdminNotificationsHandler);

adminRouter.patch(
  '/notifications/:id/read',
  validateRequest({ params: notificationIdParamsSchema }),
  markNotificationReadHandler,
);

adminRouter.post('/notifications/read-all', markAllNotificationsReadHandler);

adminRouter.use('/vehicles', adminVehiclesRouter);
adminRouter.use('/kyc', adminKycRouter);

export { adminRouter };
