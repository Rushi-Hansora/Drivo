import express, { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest';
import { requireApprovedOwner, requireAuth, requireRole } from '../auth/auth.middleware';
import { ownerBranchesRouter, ownerVehiclesRouter } from '../listings/listings.routes';
import { getOwnerBusinessHandler, resubmitOwnerBusinessHandler } from './owner.controller';
import { resubmitBusinessSchema } from './owner.schemas';

// Added 2026-12-29 (Ticket KYC-04)
import { ownerBookingKycRouter } from '../kyc/kyc.routes';

const ownerRouter = Router();

ownerRouter.use(express.json({ limit: '16kb' }));
ownerRouter.use(requireAuth, requireRole('OWNER'));

ownerRouter.get('/business', getOwnerBusinessHandler);
ownerRouter.patch(
  '/business',
  validateRequest({ body: resubmitBusinessSchema }),
  resubmitOwnerBusinessHandler,
);

ownerRouter.use('/vehicles', requireApprovedOwner, ownerVehiclesRouter);
ownerRouter.use('/branches', requireApprovedOwner, ownerBranchesRouter);
ownerRouter.use('/bookings', requireApprovedOwner, ownerBookingKycRouter);

export { ownerRouter };
