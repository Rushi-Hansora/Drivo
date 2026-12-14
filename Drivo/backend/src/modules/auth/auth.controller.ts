import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import type {
  AcceptInviteInput,
  ChangePasswordInput,
  DevLoginInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  RegisterOwnerInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from './auth.schemas';
import {
  acceptStaffInvite,
  changePassword,
  devLoginByRole,
  getCurrentUser,
  loginWithPassword,
  registerCustomer,
  registerOwner,
  requestPasswordReset,
  resendVerificationEmail,
  resetPassword,
  verifyEmail,
} from './auth.service';
import {
  type RequestMeta,
  listActiveSessions,
  logoutAllSessions,
  logoutByRefreshToken,
  refreshAuthSession,
  revokeUserSession,
} from './session.service';
import { clearRefreshCookie, setRefreshCookie } from './token.service';

function extractRequestMeta(req: Request): RequestMeta {
  return {
    ipAddress: req.ip,
    userAgent: req.header('user-agent'),
  };
}

function toPublicAuthPayload(result: Awaited<ReturnType<typeof loginWithPassword>>) {
  return {
    accessToken: result.accessToken,
    tokenType: result.tokenType,
    expiresIn: result.expiresIn,
    user: result.user,
  };
}

export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await registerCustomer(req.body as RegisterInput, extractRequestMeta(req));
    res.setHeader('Cache-Control', 'no-store');
    res.status(202).json({
      message:
        'If your registration can be processed, please check your email for a verification link.',
    });
  } catch (error) {
    next(error);
  }
}

export async function registerOwnerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await registerOwner(req.body as RegisterOwnerInput, extractRequestMeta(req));
    res.setHeader('Cache-Control', 'no-store');
    res.status(202).json({
      message:
        'If your registration can be processed, please check your email for a verification link.',
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyEmailHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await verifyEmail(req.body as VerifyEmailInput, extractRequestMeta(req));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ message: 'Email verified successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function resendVerificationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await resendVerificationEmail(req.auth!.userId);
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.alreadyVerified ? 200 : 202).json({
      message: result.alreadyVerified ? 'Email is already verified.' : 'Verification email sent.',
    });
  } catch (error) {
    next(error);
  }
}

export async function forgotPasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await requestPasswordReset(req.body as ForgotPasswordInput, extractRequestMeta(req));
    res.setHeader('Cache-Control', 'no-store');
    res.status(202).json({
      message: "If an account exists for this email, we've sent a reset link.",
    });
  } catch (error) {
    next(error);
  }
}

export async function resetPasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await resetPassword(req.body as ResetPasswordInput, extractRequestMeta(req));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ message: 'Password reset successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function acceptInviteHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await acceptStaffInvite(req.body as AcceptInviteInput, extractRequestMeta(req));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ message: 'Invite accepted. You may now log in.' });
  } catch (error) {
    next(error);
  }
}

export async function changePasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await changePassword(
      req.auth!.userId,
      req.auth!.sessionId,
      req.body as ChangePasswordInput,
      extractRequestMeta(req),
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ message: 'Password changed successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function listSessionsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const sessions = await listActiveSessions(req.auth!.userId, req.auth!.sessionId);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ sessions });
  } catch (error) {
    next(error);
  }
}

export async function revokeSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await revokeUserSession(req.auth!.userId, String(req.params.id), extractRequestMeta(req));
    if (String(req.params.id) === req.auth!.sessionId) {
      clearRefreshCookie(res);
    }
    res.setHeader('Cache-Control', 'no-store');
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function loginHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await loginWithPassword(req.body as LoginInput, extractRequestMeta(req));
    setRefreshCookie(res, result.rawRefreshToken, result.sessionExpiresAt);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(toPublicAuthPayload(result));
  } catch (error) {
    next(error);
  }
}

export async function devLoginHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { role } = req.body as DevLoginInput;
    const result = await devLoginByRole(role, extractRequestMeta(req));
    setRefreshCookie(res, result.rawRefreshToken, result.sessionExpiresAt);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(toPublicAuthPayload(result));
  } catch (error) {
    next(error);
  }
}

export async function refreshHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawCookie = (req.cookies as Record<string, string | undefined> | undefined)?.[
      env.REFRESH_COOKIE_NAME
    ];
    const result = await refreshAuthSession(rawCookie, extractRequestMeta(req));
    setRefreshCookie(res, result.rawRefreshToken, result.sessionExpiresAt);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(toPublicAuthPayload(result));
  } catch (error) {
    clearRefreshCookie(res);
    next(error);
  }
}

export async function logoutHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawCookie = (req.cookies as Record<string, string | undefined> | undefined)?.[
      env.REFRESH_COOKIE_NAME
    ];
    await logoutByRefreshToken(rawCookie, extractRequestMeta(req));
    clearRefreshCookie(res);
    res.setHeader('Cache-Control', 'no-store');
    res.status(204).send();
  } catch (error) {
    clearRefreshCookie(res);
    next(error);
  }
}

export async function logoutAllHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await logoutAllSessions(req.auth!.userId, req.auth!.sessionId, extractRequestMeta(req));
    clearRefreshCookie(res);
    res.setHeader('Cache-Control', 'no-store');
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function meHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await getCurrentUser(req.auth!.userId);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
}
