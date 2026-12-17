import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest';
import {
  listingsMetaLimiter,
  ownerListingWriteLimiter,
  publicVehiclesLimiter,
} from './listing.rate-limiters';
import {
  adminVehiclesQuerySchema,
  approveVehicleSchema,
  createDiscountSchema,
  createOwnerBranchSchema,
  createVehicleDraftSchema,
  discountIdParamsSchema,
  ownerVehiclesQuerySchema,
  pricePreviewQuerySchema,
  publicVehiclesQuerySchema,
  reinstateVehicleSchema,
  rejectVehicleSchema,
  takedownVehicleSchema,
  updateDiscountSchema,
  updateVehicleDraftSchema,
  vehicleIdParamsSchema,
  vehiclePhotoIdParamsSchema,
} from './listing.schemas';
import { parseSingleVehiclePhoto, preUploadVehicleCheck } from './vehicle-photo-upload.middleware';
import {
  approveAdminVehicleHandler,
  archiveOwnerVehicleHandler,
  createOwnerBranchHandler,
  createOwnerVehicleDraftHandler,
  createVehicleDiscountHandler,
  deleteVehicleDiscountHandler,
  deleteVehiclePhotoHandler,
  getAdminVehicleHandler,
  getListingsMetadataHandler,
  getOwnerVehicleHandler,
  getPublicVehicleHandler,
  listAdminVehiclesHandler,
  listOwnerBranchesHandler,
  listOwnerVehiclesHandler,
  listPublicVehiclesHandler,
  listVehicleDiscountsHandler,
  pauseOwnerVehicleHandler,
  previewVehiclePriceHandler,
  reinstateAdminVehicleHandler,
  rejectAdminVehicleHandler,
  resumeOwnerVehicleHandler,
  submitOwnerVehicleHandler,
  takedownAdminVehicleHandler,
  updateOwnerVehicleHandler,
  updateVehicleDiscountHandler,
  uploadVehiclePhotoHandler,
} from './listings.controller';

const listingsMetaRouter = Router();
listingsMetaRouter.get('/meta', listingsMetaLimiter, getListingsMetadataHandler);

const publicVehiclesRouter = Router();
publicVehiclesRouter.get(
  '/',
  publicVehiclesLimiter,
  validateRequest({ query: publicVehiclesQuerySchema }),
  listPublicVehiclesHandler,
);
publicVehiclesRouter.get(
  '/:id',
  publicVehiclesLimiter,
  validateRequest({ params: vehicleIdParamsSchema }),
  getPublicVehicleHandler,
);

const ownerVehiclesRouter = Router();
ownerVehiclesRouter.post(
  '/',
  ownerListingWriteLimiter,
  validateRequest({ body: createVehicleDraftSchema }),
  createOwnerVehicleDraftHandler,
);
ownerVehiclesRouter.get(
  '/',
  validateRequest({ query: ownerVehiclesQuerySchema }),
  listOwnerVehiclesHandler,
);
ownerVehiclesRouter.get(
  '/:id',
  validateRequest({ params: vehicleIdParamsSchema }),
  getOwnerVehicleHandler,
);
ownerVehiclesRouter.patch(
  '/:id',
  ownerListingWriteLimiter,
  validateRequest({ params: vehicleIdParamsSchema, body: updateVehicleDraftSchema }),
  updateOwnerVehicleHandler,
);
ownerVehiclesRouter.post(
  '/:id/submit',
  ownerListingWriteLimiter,
  validateRequest({ params: vehicleIdParamsSchema }),
  submitOwnerVehicleHandler,
);
ownerVehiclesRouter.post(
  '/:id/pause',
  ownerListingWriteLimiter,
  validateRequest({ params: vehicleIdParamsSchema }),
  pauseOwnerVehicleHandler,
);
ownerVehiclesRouter.post(
  '/:id/resume',
  ownerListingWriteLimiter,
  validateRequest({ params: vehicleIdParamsSchema }),
  resumeOwnerVehicleHandler,
);
ownerVehiclesRouter.delete(
  '/:id',
  ownerListingWriteLimiter,
  validateRequest({ params: vehicleIdParamsSchema }),
  archiveOwnerVehicleHandler,
);
ownerVehiclesRouter.post(
  '/:id/photos',
  ownerListingWriteLimiter,
  validateRequest({ params: vehicleIdParamsSchema }),
  preUploadVehicleCheck,
  parseSingleVehiclePhoto,
  uploadVehiclePhotoHandler,
);
ownerVehiclesRouter.delete(
  '/:id/photos/:photoId',
  ownerListingWriteLimiter,
  validateRequest({ params: vehiclePhotoIdParamsSchema }),
  deleteVehiclePhotoHandler,
);
ownerVehiclesRouter.get(
  '/:id/discounts',
  validateRequest({ params: vehicleIdParamsSchema }),
  listVehicleDiscountsHandler,
);
ownerVehiclesRouter.post(
  '/:id/discounts',
  ownerListingWriteLimiter,
  validateRequest({ params: vehicleIdParamsSchema, body: createDiscountSchema }),
  createVehicleDiscountHandler,
);
ownerVehiclesRouter.patch(
  '/:id/discounts/:discountId',
  ownerListingWriteLimiter,
  validateRequest({ params: discountIdParamsSchema, body: updateDiscountSchema }),
  updateVehicleDiscountHandler,
);
ownerVehiclesRouter.delete(
  '/:id/discounts/:discountId',
  ownerListingWriteLimiter,
  validateRequest({ params: discountIdParamsSchema }),
  deleteVehicleDiscountHandler,
);
ownerVehiclesRouter.get(
  '/:id/price-preview',
  validateRequest({ params: vehicleIdParamsSchema, query: pricePreviewQuerySchema }),
  previewVehiclePriceHandler,
);

const ownerBranchesRouter = Router();
ownerBranchesRouter.get('/', listOwnerBranchesHandler);
ownerBranchesRouter.post(
  '/',
  ownerListingWriteLimiter,
  validateRequest({ body: createOwnerBranchSchema }),
  createOwnerBranchHandler,
);

const adminVehiclesRouter = Router();
adminVehiclesRouter.get(
  '/',
  validateRequest({ query: adminVehiclesQuerySchema }),
  listAdminVehiclesHandler,
);
adminVehiclesRouter.get(
  '/:id',
  validateRequest({ params: vehicleIdParamsSchema }),
  getAdminVehicleHandler,
);
adminVehiclesRouter.post(
  '/:id/approve',
  validateRequest({ params: vehicleIdParamsSchema, body: approveVehicleSchema }),
  approveAdminVehicleHandler,
);
adminVehiclesRouter.post(
  '/:id/reject',
  validateRequest({ params: vehicleIdParamsSchema, body: rejectVehicleSchema }),
  rejectAdminVehicleHandler,
);
adminVehiclesRouter.post(
  '/:id/takedown',
  validateRequest({ params: vehicleIdParamsSchema, body: takedownVehicleSchema }),
  takedownAdminVehicleHandler,
);
adminVehiclesRouter.post(
  '/:id/reinstate',
  validateRequest({ params: vehicleIdParamsSchema, body: reinstateVehicleSchema }),
  reinstateAdminVehicleHandler,
);

export {
  adminVehiclesRouter,
  listingsMetaRouter,
  ownerBranchesRouter,
  ownerVehiclesRouter,
  publicVehiclesRouter,
};
