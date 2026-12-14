import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest';
import { requireAuth } from '../auth/auth.middleware';
import { deleteMediaHandler, getMediaConfigHandler, signUploadHandler } from './media.controller';
import { deleteMediaSchema, signUploadSchema } from './media.schemas';

const mediaRouter = Router();

mediaRouter.get('/config', getMediaConfigHandler);
mediaRouter.post(
  '/sign-upload',
  requireAuth,
  validateRequest({ body: signUploadSchema }),
  signUploadHandler,
);
mediaRouter.delete(
  '/',
  requireAuth,
  validateRequest({ body: deleteMediaSchema }),
  deleteMediaHandler,
);

export { mediaRouter };
