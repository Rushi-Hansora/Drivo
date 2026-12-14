import express, { Router } from 'express';
import { env } from '../../config/env';
import { validateRequest } from '../../middleware/validateRequest';
import {
  acceptInviteHandler,
  changePasswordHandler,
  devLoginHandler,
  forgotPasswordHandler,
  listSessionsHandler,
  loginHandler,
  logoutAllHandler,
  logoutHandler,
  meHandler,
  refreshHandler,
  registerHandler,
  registerOwnerHandler,
  resendVerificationHandler,
  resetPasswordHandler,
  revokeSessionHandler,
  verifyEmailHandler,
} from './auth.controller';
import { requireAuth } from './auth.middleware';
import {
  acceptInviteSchema,
  changePasswordSchema,
  devLoginSchema,
  forgotPasswordSchema,
  loginSchema,
  registerOwnerSchema,
  registerSchema,
  resetPasswordSchema,
  sessionIdParamsSchema,
  verifyEmailSchema,
} from './auth.schemas';
import { requireCsrf } from './csrf.middleware';
import {
  forgotPasswordEmailLimiter,
  forgotPasswordIpLimiter,
  loginEmailLimiter,
  loginIpLimiter,
  refreshLimiter,
  registerLimiter,
  tokenFlowLimiter,
} from './rate-limiters';

const authRouter = Router();

authRouter.use(express.json({ limit: '10kb' }));

// Public flows
authRouter.post(
  '/register',
  registerLimiter,
  validateRequest({ body: registerSchema }),
  registerHandler,
);
authRouter.post(
  '/register-owner',
  registerLimiter,
  validateRequest({ body: registerOwnerSchema }),
  registerOwnerHandler,
);
authRouter.post(
  '/login',
  loginIpLimiter,
  loginEmailLimiter,
  validateRequest({ body: loginSchema }),
  loginHandler,
);
authRouter.post('/refresh', refreshLimiter, requireCsrf, refreshHandler);
authRouter.post('/logout', requireCsrf, logoutHandler);
authRouter.post(
  '/verify-email',
  tokenFlowLimiter,
  validateRequest({ body: verifyEmailSchema }),
  verifyEmailHandler,
);
authRouter.post(
  '/forgot-password',
  forgotPasswordIpLimiter,
  forgotPasswordEmailLimiter,
  validateRequest({ body: forgotPasswordSchema }),
  forgotPasswordHandler,
);
authRouter.post(
  '/reset-password',
  tokenFlowLimiter,
  validateRequest({ body: resetPasswordSchema }),
  resetPasswordHandler,
);
authRouter.post(
  '/accept-invite',
  tokenFlowLimiter,
  validateRequest({ body: acceptInviteSchema }),
  acceptInviteHandler,
);

if (env.NODE_ENV === 'development') {
  authRouter.post('/dev-login', validateRequest({ body: devLoginSchema }), devLoginHandler);
}

// Authenticated flows
authRouter.get('/me', requireAuth, meHandler);
authRouter.post('/resend-verification', requireAuth, tokenFlowLimiter, resendVerificationHandler);
authRouter.get('/sessions', requireAuth, listSessionsHandler);
authRouter.delete(
  '/sessions/:id',
  requireAuth,
  validateRequest({ params: sessionIdParamsSchema }),
  revokeSessionHandler,
);
authRouter.post('/logout-all', requireAuth, logoutAllHandler);
authRouter.post(
  '/change-password',
  requireAuth,
  validateRequest({ body: changePasswordSchema }),
  changePasswordHandler,
);

export { authRouter };
