import express, { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest';
import { requireApprovedOwner, requireAuth, requireRole } from '../auth/auth.middleware';
import { ownerBranchesRouter, ownerVehiclesRouter } from '../listings/listings.routes';
import { getOwnerBusinessHandler, resubmitOwnerBusinessHandler } from './owner.controller';
import { resubmitBusinessSchema } from './owner.schemas';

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

export { ownerRouter };
