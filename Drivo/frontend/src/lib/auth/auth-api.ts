import { apiFetch } from '@/lib/api/client';
import type {
  AuthTokenResponse,
  AuthUser,
  CustomerSignupPayload,
  OwnerApplicationResponse,
  OwnerSignupPayload,
  UserRole,
} from '@/types/auth';

export async function loginRequest(email: string, password: string): Promise<AuthTokenResponse> {
  const { data } = await apiFetch<AuthTokenResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    skipAuth: true,
    skipAuthRetry: true,
    suppressAuthRedirect: true,
  });
  return data;
}

export async function devLoginRequest(role: UserRole): Promise<AuthTokenResponse> {
  const { data } = await apiFetch<AuthTokenResponse>('/auth/dev-login', {
    method: 'POST',
    body: JSON.stringify({ role }),
    skipAuth: true,
    skipAuthRetry: true,
    suppressAuthRedirect: true,
  });
  return data;
}

export async function registerCustomerRequest(
  payload: CustomerSignupPayload,
): Promise<{ message: string }> {
  const { data } = await apiFetch<{ message: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
    skipAuthRetry: true,
    suppressAuthRedirect: true,
  });
  return data;
}

export async function forgotPasswordRequest(email: string): Promise<{ message: string }> {
  const { data } = await apiFetch<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
    skipAuth: true,
    skipAuthRetry: true,
    suppressAuthRedirect: true,
  });
  return data;
}

export async function resetPasswordRequest(
  token: string,
  newPassword: string,
): Promise<{ message: string }> {
  const { data } = await apiFetch<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
    skipAuth: true,
    skipAuthRetry: true,
    suppressAuthRedirect: true,
  });
  return data;
}

export async function verifyEmailRequest(token: string): Promise<{ message: string }> {
  const { data } = await apiFetch<{ message: string }>('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
    skipAuth: true,
    skipAuthRetry: true,
    suppressAuthRedirect: true,
  });
  return data;
}

export async function resendVerificationAuthenticatedRequest(): Promise<{ message: string }> {
  const { data } = await apiFetch<{ message: string }>('/auth/resend-verification', {
    method: 'POST',
  });
  return data;
}

export async function fetchCurrentUserRequest(): Promise<AuthUser> {
  const { data } = await apiFetch<{ user: AuthUser }>('/auth/me');
  return data.user;
}

/**
 * MOCK: Backend does not yet expose an Owner signup contract (`OWNER` role,
 * business details, and approval status). This typed placeholder stays isolated
 * in `auth-api.ts` until the backend Owner module is implemented.
 */
export async function registerOwnerMock(
  payload: OwnerSignupPayload,
): Promise<{ message: string; application: OwnerApplicationResponse }> {
  await new Promise((resolve) => setTimeout(resolve, 650));
  const application: OwnerApplicationResponse = {
    status: 'PENDING',
    businessName: payload.businessName,
    businessEmail: payload.businessEmail,
    submittedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem('drivo_mock_owner_application', JSON.stringify(application));
  }

  return {
    message:
      'Business application submitted for Admin review. Check your business email for verification updates.',
    application,
  };
}

/**
 * MOCK: Reads the locally simulated Owner application status for `/owner/pending`
 * and `/owner/rejected` until backend Owner status endpoints are available.
 */
export function getOwnerApplicationStatusMock(): OwnerApplicationResponse {
  if (typeof window !== 'undefined') {
    const raw = window.sessionStorage.getItem('drivo_mock_owner_application');
    if (raw) {
      try {
        return JSON.parse(raw) as OwnerApplicationResponse;
      } catch {
        // Fallback to default pending application preview
      }
    }
  }
  return {
    status: 'PENDING',
    businessName: 'Your Fleet Partner',
    businessEmail: 'partner@drivo-fleet.example',
    submittedAt: new Date().toISOString(),
  };
}

/**
 * MOCK: Backend `POST /api/v1/auth/resend-verification` requires an authenticated
 * session (`requireAuth`). Used only when an unauthenticated user lands on
 * `/verify-email` with an expired link and requests a resend by email.
 */
export async function resendVerificationByEmailMock(email: string): Promise<{ message: string }> {
  await new Promise((resolve) => setTimeout(resolve, 500));
  return {
    message: `If an unverified account exists for ${email}, a verification link request has been queued.`,
  };
}
