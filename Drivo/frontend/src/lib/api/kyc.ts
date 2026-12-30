// Added 2026-12-30 (Ticket KYC-05)
import { ApiClientError, apiFetch, apiUploadXhr } from '@/lib/api/client';
import type {
    AdminKycDetailResponse,
    AdminKycListResponse,
    CustomerKycResponse,
    KycDocumentMeta,
    KycDocumentSlot,
    KycFlaggableField,
    KycStatus,
    OwnerBookingKycResponse,
    SignedKycDocumentsResponse,
    SubmitKycPayload,
} from '@/types/kyc';

export function resolveKycDocumentUrl(url: string): string {
    if (/^https?:\/\//i.test(url)) {
        return url;
    }
    const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/$/, '');
    return `${apiBase}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function mapKycApiError(
    error: unknown,
    fallback = 'Unable to complete KYC request. Please try again.',
): string {
    if (!(error instanceof ApiClientError)) {
        return error instanceof Error ? error.message : fallback;
    }

    switch (error.code) {
        case 'CONFLICT':
            return 'This KYC record changed in another tab. Refresh and try again.';
        case 'LICENSE_ALREADY_USED':
            return 'This driving license number is already registered with another account.';
        case 'KYC_PHOTO_BLURRY':
        case 'KYC_PHOTO_GLARE':
        case 'KYC_PHOTO_TOO_DARK':
        case 'DUPLICATE_DOCUMENT_IMAGE':
        case 'PHOTO_TOO_LARGE':
        case 'PHOTO_BAD_TYPE':
        case 'PHOTO_TOO_SMALL':
        case 'PHOTO_CORRUPT':
        case 'KYC_DOCUMENTS_INCOMPLETE':
        case 'BOOKING_KYC_WINDOW_CLOSED':
        case 'CUSTOMER_KYC_NOT_ELIGIBLE':
        case 'KYC_EXPIRED':
            return error.message;
        case 'RATE_LIMITED':
            return error.retryAfterSeconds
                ? `Too many requests. Wait ${error.retryAfterSeconds} seconds and try again.`
                : 'Too many requests. Please wait a moment and try again.';
        default:
            return error.message || fallback;
    }
}

export async function fetchCustomerKycRequest(opts?: {
    skipGlobalLoader?: boolean;
}): Promise<CustomerKycResponse> {
    const { data } = await apiFetch<CustomerKycResponse>('/customer/kyc', {
        method: 'GET',
        skipGlobalLoader: opts?.skipGlobalLoader,
    });
    return data;
}

export async function uploadCustomerKycDocRequest(
    slot: KycDocumentSlot,
    file: File,
    onProgress?: (percent: number, loadedBytes: number, totalBytes: number) => void,
    signal?: AbortSignal,
): Promise<{ document: KycDocumentMeta; demotedFromApproved: boolean }> {
    const formData = new FormData();
    formData.append('document', file);
    const { data } = await apiUploadXhr<{
        document: KycDocumentMeta;
        demotedFromApproved: boolean;
    }>(`/customer/kyc/documents/${slot}`, formData, { onProgress, signal });
    return data;
}

export async function deleteCustomerKycDocRequest(slot: KycDocumentSlot): Promise<void> {
    await apiFetch<{ deleted: boolean; slot: KycDocumentSlot }>(`/customer/kyc/documents/${slot}`, {
        method: 'DELETE',
    });
}

export async function fetchCustomerKycDocUrlRequest(
    slot: KycDocumentSlot,
): Promise<{ slot: KycDocumentSlot; url: string; expiresInSeconds: number }> {
    const { data } = await apiFetch<{
        slot: KycDocumentSlot;
        url: string;
        expiresInSeconds: number;
    }>(`/customer/kyc/documents/${slot}/url`, {
        method: 'GET',
        skipGlobalLoader: true,
    });
    return data;
}

export async function submitCustomerKycRequest(
    payload: SubmitKycPayload,
): Promise<CustomerKycResponse> {
    const { data } = await apiFetch<CustomerKycResponse>('/customer/kyc', {
        method: 'PUT',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function fetchAdminKycListRequest(params: {
    status?: KycStatus;
    page?: number;
    limit?: number;
    skipGlobalLoader?: boolean;
}): Promise<AdminKycListResponse> {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    qs.set('page', String(params.page ?? 1));
    qs.set('limit', String(params.limit ?? 15));
    const { data } = await apiFetch<AdminKycListResponse>(`/admin/kyc?${qs.toString()}`, {
        method: 'GET',
        skipGlobalLoader: params.skipGlobalLoader,
    });
    return data;
}

export async function fetchAdminKycDetailRequest(
    profileId: string,
    opts?: { skipGlobalLoader?: boolean },
): Promise<AdminKycDetailResponse> {
    const { data } = await apiFetch<AdminKycDetailResponse>(`/admin/kyc/${profileId}`, {
        method: 'GET',
        skipGlobalLoader: opts?.skipGlobalLoader,
    });
    return data;
}

export async function fetchAdminKycSignedDocsRequest(
    profileId: string,
): Promise<SignedKycDocumentsResponse> {
    const { data } = await apiFetch<SignedKycDocumentsResponse>(
        `/admin/kyc/${profileId}/documents`,
        { method: 'GET', skipGlobalLoader: true },
    );
    return data;
}

export async function approveAdminKycRequest(
    profileId: string,
    version: number,
    note?: string,
): Promise<AdminKycDetailResponse> {
    const { data } = await apiFetch<AdminKycDetailResponse>(`/admin/kyc/${profileId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ version, ...(note?.trim() ? { note: note.trim() } : {}) }),
    });
    return data;
}

export async function requestAdminKycChangesRequest(
    profileId: string,
    payload: { version: number; message: string; flaggedFields: KycFlaggableField[] },
): Promise<AdminKycDetailResponse> {
    const { data } = await apiFetch<AdminKycDetailResponse>(
        `/admin/kyc/${profileId}/request-changes`,
        { method: 'POST', body: JSON.stringify(payload) },
    );
    return data;
}

export async function rejectAdminKycRequest(
    profileId: string,
    payload: { version: number; reason: string },
): Promise<AdminKycDetailResponse> {
    const { data } = await apiFetch<AdminKycDetailResponse>(`/admin/kyc/${profileId}/reject`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function fetchOwnerBookingKycRequest(
    bookingId: string,
): Promise<OwnerBookingKycResponse> {
    const { data } = await apiFetch<OwnerBookingKycResponse>(`/owner/bookings/${bookingId}/kyc`, {
        method: 'GET',
        skipGlobalLoader: true,
    });
    return data;
}

export async function verifyOwnerBookingKycRequest(
    bookingId: string,
    payload: { decision: 'VERIFIED' | 'FLAGGED'; notes?: string },
): Promise<{
    bookingId: string;
    ownerKycStatus: 'VERIFIED' | 'FLAGGED';
    ownerKycVerifiedAt: string;
    ownerKycNotes: string | null;
}> {
    const { data } = await apiFetch<{
        bookingId: string;
        ownerKycStatus: 'VERIFIED' | 'FLAGGED';
        ownerKycVerifiedAt: string;
        ownerKycNotes: string | null;
    }>(`/owner/bookings/${bookingId}/kyc-verify`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

