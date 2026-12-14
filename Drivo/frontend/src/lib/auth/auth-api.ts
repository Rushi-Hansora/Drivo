import { apiFetch } from '@/lib/api/client';
import type {
  AdminNotificationsResponse,
  AdminOwnerApplicationDetailResponse,
  AdminOwnerApplicationsResponse,
  AuthTokenResponse,
  AuthUser,
  CustomerSignupPayload,
  OwnerApprovalStatus,
  OwnerBusinessDto,
  OwnerFlaggableField,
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

export async function registerOwnerRequest(
  payload: OwnerSignupPayload,
): Promise<{ message: string }> {
  const { data } = await apiFetch<{ message: string }>('/auth/register-owner', {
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

export async function fetchOwnerBusinessRequest(options?: {
  skipGlobalLoader?: boolean;
}): Promise<OwnerBusinessDto> {
  const { data } = await apiFetch<OwnerBusinessDto>('/owner/business', {
    skipGlobalLoader: options?.skipGlobalLoader ?? false,
  });
  return data;
}

export async function resubmitOwnerBusinessRequest(payload: {
  businessName: string;
  businessAddress: string;
  phone: string;
}): Promise<OwnerBusinessDto> {
  const { data } = await apiFetch<OwnerBusinessDto>('/owner/business', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return data;
}

export async function fetchAdminOwnerApplicationsRequest(params: {
  status?: OwnerApprovalStatus;
  search?: string;
  page?: number;
  limit?: number;
  skipGlobalLoader?: boolean;
}): Promise<AdminOwnerApplicationsResponse> {
  const searchParams = new URLSearchParams();
  if (params.status) searchParams.set('status', params.status);
  if (params.search?.trim()) searchParams.set('search', params.search.trim());
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  const query = searchParams.toString();

  const { data } = await apiFetch<AdminOwnerApplicationsResponse>(
    query ? `/admin/owner-applications?${query}` : '/admin/owner-applications',
    { skipGlobalLoader: params.skipGlobalLoader ?? false },
  );
  return data;
}

export async function fetchAdminOwnerApplicationDetailRequest(
  id: string,
  options?: { skipGlobalLoader?: boolean },
): Promise<AdminOwnerApplicationDetailResponse> {
  const { data } = await apiFetch<AdminOwnerApplicationDetailResponse>(
    `/admin/owner-applications/${encodeURIComponent(id)}`,
    { skipGlobalLoader: options?.skipGlobalLoader ?? false },
  );
  return data;
}

export async function approveAdminOwnerApplicationRequest(
  id: string,
  version: number,
): Promise<AdminOwnerApplicationDetailResponse> {
  const { data } = await apiFetch<AdminOwnerApplicationDetailResponse>(
    `/admin/owner-applications/${encodeURIComponent(id)}/approve`,
    {
      method: 'POST',
      body: JSON.stringify({ version }),
    },
  );
  return data;
}

export async function requestChangesAdminOwnerApplicationRequest(
  id: string,
  payload: { message: string; fields: OwnerFlaggableField[]; version: number },
): Promise<AdminOwnerApplicationDetailResponse> {
  const { data } = await apiFetch<AdminOwnerApplicationDetailResponse>(
    `/admin/owner-applications/${encodeURIComponent(id)}/request-changes`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return data;
}

export async function rejectAdminOwnerApplicationRequest(
  id: string,
  payload: { reason: string; version: number },
): Promise<AdminOwnerApplicationDetailResponse> {
  const { data } = await apiFetch<AdminOwnerApplicationDetailResponse>(
    `/admin/owner-applications/${encodeURIComponent(id)}/reject`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return data;
}

export async function fetchAdminNotificationsRequest(options?: {
  skipGlobalLoader?: boolean;
}): Promise<AdminNotificationsResponse> {
  const { data } = await apiFetch<AdminNotificationsResponse>('/admin/notifications', {
    skipGlobalLoader: options?.skipGlobalLoader ?? true,
  });
  return data;
}

export async function markAdminNotificationReadRequest(id: string): Promise<void> {
  await apiFetch(`/admin/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
    skipGlobalLoader: true,
  });
}

export async function markAllAdminNotificationsReadRequest(): Promise<void> {
  await apiFetch('/admin/notifications/read-all', {
    method: 'POST',
  });
}
