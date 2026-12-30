// Added 2026-12-29 (Ticket KYC-04)
import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest';
import { requireApprovedOwner, requireAuth, requireRole } from '../auth/auth.middleware';
import {
  approveAdminKycHandler,
  deleteCustomerKycDocHandler,
  getAdminKycDetailHandler,
  getAdminKycDocumentsHandler,
  getCustomerKycDocUrlHandler,
  getCustomerKycHandler,
  getOwnerBookingKycHandler,
  listAdminKycHandler,
  rejectAdminKycHandler,
  requestAdminKycChangesHandler,
  streamPrivateKycFileHandler,
  submitCustomerKycHandler,
  uploadCustomerKycDocHandler,
  verifyOwnerBookingKycHandler,
} from './kyc.controller';
import { kycSignedViewLimiter, kycWriteLimiter } from './kyc.rate-limiters';
import {
  adminApproveKycSchema,
  adminListKycQuerySchema,
  adminRejectKycSchema,
  adminRequestKycChangesSchema,
  bookingKycParamsSchema,
  kycProfileParamsSchema,
  kycSlotParamsSchema,
  ownerVerifyBookingKycSchema,
  privateFileTokenParamsSchema,
  submitKycSchema,
} from './kyc.schemas';
import { parseSingleKycDocument, preUploadKycDocCheck } from './kyc-upload.middleware';

// Mounted at /api/v1/customer/kyc
const customerKycRouter = Router();
customerKycRouter.use(requireAuth, requireRole('CUSTOMER'));

customerKycRouter.get('/', getCustomerKycHandler);
customerKycRouter.post(
  '/documents/:slot',
  kycWriteLimiter,
  validateRequest({ params: kycSlotParamsSchema }),
  preUploadKycDocCheck,
  parseSingleKycDocument,
  uploadCustomerKycDocHandler,
);
customerKycRouter.delete(
  '/documents/:slot',
  kycWriteLimiter,
  validateRequest({ params: kycSlotParamsSchema }),
  deleteCustomerKycDocHandler,
);
customerKycRouter.get(
  '/documents/:slot/url',
  kycSignedViewLimiter,
  validateRequest({ params: kycSlotParamsSchema }),
  getCustomerKycDocUrlHandler,
);
customerKycRouter.put(
  '/',
  kycWriteLimiter,
  validateRequest({ body: submitKycSchema }),
  submitCustomerKycHandler,
);

// Mounted at /api/v1/kyc (HMAC token protects local private WebP bytes for <img> loads)
const kycPrivateFilesRouter = Router();
kycPrivateFilesRouter.get(
  '/private-files/:token',
  kycSignedViewLimiter,
  validateRequest({ params: privateFileTokenParamsSchema }),
  streamPrivateKycFileHandler,
);

// Mounted at /api/v1/admin/kyc (inherits requireAuth + requireRole('ADMIN'))
const adminKycRouter = Router();
adminKycRouter.get('/', validateRequest({ query: adminListKycQuerySchema }), listAdminKycHandler);
adminKycRouter.get(
  '/:profileId',
  validateRequest({ params: kycProfileParamsSchema }),
  getAdminKycDetailHandler,
);
adminKycRouter.get(
  '/:profileId/documents',
  kycSignedViewLimiter,
  validateRequest({ params: kycProfileParamsSchema }),
  getAdminKycDocumentsHandler,
);
adminKycRouter.post(
  '/:profileId/approve',
  kycWriteLimiter,
  validateRequest({ params: kycProfileParamsSchema, body: adminApproveKycSchema }),
  approveAdminKycHandler,
);
adminKycRouter.post(
  '/:profileId/request-changes',
  kycWriteLimiter,
  validateRequest({ params: kycProfileParamsSchema, body: adminRequestKycChangesSchema }),
  requestAdminKycChangesHandler,
);
adminKycRouter.post(
  '/:profileId/reject',
  kycWriteLimiter,
  validateRequest({ params: kycProfileParamsSchema, body: adminRejectKycSchema }),
  rejectAdminKycHandler,
);

// Mounted at /api/v1/owner/bookings (inherits requireAuth + requireRole('OWNER'))
const ownerBookingKycRouter = Router();
ownerBookingKycRouter.use(requireApprovedOwner);

ownerBookingKycRouter.get(
  '/:bookingId/kyc',
  kycSignedViewLimiter,
  validateRequest({ params: bookingKycParamsSchema }),
  getOwnerBookingKycHandler,
);
ownerBookingKycRouter.post(
  '/:bookingId/kyc-verify',
  kycWriteLimiter,
  validateRequest({ params: bookingKycParamsSchema, body: ownerVerifyBookingKycSchema }),
  verifyOwnerBookingKycHandler,
);

export { adminKycRouter, customerKycRouter, kycPrivateFilesRouter, ownerBookingKycRouter };
