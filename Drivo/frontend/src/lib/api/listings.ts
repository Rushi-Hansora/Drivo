import { ApiClientError, apiFetch, apiUploadXhr } from '@/lib/api/client';
import type {
  AdminVehicleDto,
  BodyCategory,
  DiscountType,
  FuelType,
  ListingStatus,
  ListingsMetaDto,
  MissingChecklistItem,
  OwnerBranchDto,
  OwnerVehicleDto,
  PhotoSlot,
  PricePreviewDto,
  PublicVehicleDto,
  TransmissionType,
  VehicleDiscountDto,
} from '@/types/listings';

export function mapListingApiError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!(error instanceof ApiClientError)) {
    return error instanceof Error ? error.message : fallback;
  }

  switch (error.code) {
    case 'VERSION_CONFLICT':
      return 'This car was changed in another tab. Reload to continue.';
    case 'OWNER_NOT_APPROVED':
    case 'NOT_APPROVED':
      return 'Your business account must be approved by an admin before listing cars.';
    case 'LISTING_LOCKED':
      return error.message || 'This field cannot be changed while the car is live.';
    case 'DUPLICATE_REGISTRATION':
      return 'Another active listing already uses this registration number.';
    case 'MAX_DRAFTS_EXCEEDED':
      return error.message;
    case 'DISCOUNT_EXCEEDS_LIMIT':
      return error.message;
    case 'MAX_DISCOUNTS_EXCEEDED':
      return 'You can have at most 5 active discounts on a single car.';
    case 'PHOTO_TOO_LARGE':
    case 'PHOTO_BAD_TYPE':
    case 'PHOTO_TOO_SMALL':
    case 'PHOTO_CORRUPT':
    case 'PHOTO_SLOT_INVALID':
    case 'UPLOAD_INCOMPLETE':
      return error.message;
    case 'LISTING_INCOMPLETE':
      return 'Complete all required fields, valid dates, and four photos before submitting.';
    case 'RATE_LIMITED':
      return error.retryAfterSeconds
        ? `Too many requests. Wait ${error.retryAfterSeconds} seconds before trying again.`
        : 'Too many requests. Please wait a moment and try again.';
    default:
      return error.message || fallback;
  }
}

export function extractMissingChecklist(error: unknown): MissingChecklistItem[] {
  if (
    error instanceof ApiClientError &&
    error.code === 'LISTING_INCOMPLETE' &&
    error.details &&
    typeof error.details === 'object' &&
    'missing' in error.details &&
    Array.isArray((error.details as { missing?: unknown }).missing)
  ) {
    return (error.details as { missing: MissingChecklistItem[] }).missing;
  }
  return [];
}

export async function fetchListingsMetaRequest(): Promise<ListingsMetaDto> {
  const { data } = await apiFetch<ListingsMetaDto>('/listings/meta', {
    method: 'GET',
    skipAuth: true,
    skipGlobalLoader: true,
  });
  return data;
}

export interface OwnerVehiclesListResponse {
  items: OwnerVehicleDto[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  counts: Record<ListingStatus, number>;
}

export async function fetchOwnerVehiclesRequest(params?: {
  status?: ListingStatus;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<OwnerVehiclesListResponse> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.search) qs.set('search', params.search);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  const { data } = await apiFetch<OwnerVehiclesListResponse>(
    `/owner/vehicles${query ? `?${query}` : ''}`,
    { method: 'GET', skipGlobalLoader: true },
  );
  return data;
}

export async function fetchOwnerVehicleByIdRequest(id: string): Promise<OwnerVehicleDto> {
  const { data } = await apiFetch<OwnerVehicleDto>(`/owner/vehicles/${id}`, {
    method: 'GET',
    skipGlobalLoader: true,
  });
  return data;
}

export async function createOwnerVehicleDraftRequest(payload: Record<string, unknown> = {}): Promise<OwnerVehicleDto> {
  const { data } = await apiFetch<OwnerVehicleDto>('/owner/vehicles', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipGlobalLoader: true,
  });
  return data;
}

export async function updateOwnerVehicleRequest(
  id: string,
  payload: Record<string, unknown>,
): Promise<OwnerVehicleDto> {
  const { data } = await apiFetch<OwnerVehicleDto>(`/owner/vehicles/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
    skipGlobalLoader: true,
  });
  return data;
}

export async function submitOwnerVehicleRequest(id: string): Promise<OwnerVehicleDto> {
  const { data } = await apiFetch<OwnerVehicleDto>(`/owner/vehicles/${id}/submit`, {
    method: 'POST',
  });
  return data;
}

export async function pauseOwnerVehicleRequest(id: string): Promise<OwnerVehicleDto> {
  const { data } = await apiFetch<OwnerVehicleDto>(`/owner/vehicles/${id}/pause`, {
    method: 'POST',
  });
  return data;
}

export async function resumeOwnerVehicleRequest(id: string): Promise<OwnerVehicleDto> {
  const { data } = await apiFetch<OwnerVehicleDto>(`/owner/vehicles/${id}/resume`, {
    method: 'POST',
  });
  return data;
}

export async function archiveOwnerVehicleRequest(id: string): Promise<OwnerVehicleDto> {
  const { data } = await apiFetch<OwnerVehicleDto>(`/owner/vehicles/${id}`, {
    method: 'DELETE',
  });
  return data;
}

export async function uploadVehiclePhotoRequest(
  vehicleId: string,
  slot: PhotoSlot,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<OwnerVehicleDto> {
  const formData = new FormData();
  formData.append('slot', slot);
  formData.append('photo', file);
  const { data } = await apiUploadXhr<OwnerVehicleDto>(
    `/owner/vehicles/${vehicleId}/photos`,
    formData,
    {
      onProgress: (pct) => onProgress?.(pct),
    },
  );
  return data;
}

export async function deleteVehiclePhotoRequest(
  vehicleId: string,
  photoId: string,
): Promise<OwnerVehicleDto> {
  const { data } = await apiFetch<OwnerVehicleDto>(`/owner/vehicles/${vehicleId}/photos/${photoId}`, {
    method: 'DELETE',
    skipGlobalLoader: true,
  });
  return data;
}

export async function createVehicleDiscountRequest(
  vehicleId: string,
  payload: {
    label: string;
    type: DiscountType;
    value: number;
    minRentalDays: number;
    startsAt?: string | null;
    endsAt?: string | null;
    isActive: boolean;
  },
): Promise<VehicleDiscountDto> {
  const { data } = await apiFetch<VehicleDiscountDto>(`/owner/vehicles/${vehicleId}/discounts`, {
    method: 'POST',
    body: JSON.stringify(payload),
    skipGlobalLoader: true,
  });
  return data;
}

export async function updateVehicleDiscountRequest(
  vehicleId: string,
  discountId: string,
  payload: Partial<{
    label: string;
    type: DiscountType;
    value: number;
    minRentalDays: number;
    startsAt: string | null;
    endsAt: string | null;
    isActive: boolean;
  }>,
): Promise<VehicleDiscountDto> {
  const { data } = await apiFetch<VehicleDiscountDto>(
    `/owner/vehicles/${vehicleId}/discounts/${discountId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
      skipGlobalLoader: true,
    },
  );
  return data;
}

export async function deleteVehicleDiscountRequest(
  vehicleId: string,
  discountId: string,
): Promise<void> {
  await apiFetch(`/owner/vehicles/${vehicleId}/discounts/${discountId}`, {
    method: 'DELETE',
    skipGlobalLoader: true,
  });
}

export async function fetchVehiclePricePreviewRequest(
  vehicleId: string,
  days = 3,
): Promise<PricePreviewDto> {
  const { data } = await apiFetch<PricePreviewDto>(
    `/owner/vehicles/${vehicleId}/price-preview?days=${days}`,
    { method: 'GET', skipGlobalLoader: true },
  );
  return data;
}

export async function fetchOwnerBranchesRequest(): Promise<OwnerBranchDto[]> {
  const { data } = await apiFetch<OwnerBranchDto[]>('/owner/branches', {
    method: 'GET',
    skipGlobalLoader: true,
  });
  return data;
}

export async function createOwnerBranchRequest(payload: {
  name: string;
  address: string;
  area?: string | null;
  city: string;
  state?: string;
  postalCode: string;
  phone?: string;
}): Promise<OwnerBranchDto> {
  const { data } = await apiFetch<OwnerBranchDto>('/owner/branches', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipGlobalLoader: true,
  });
  return data;
}

export interface AdminVehiclesListResponse {
  items: AdminVehicleDto[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  counts: Record<ListingStatus, number>;
}

export async function fetchAdminVehiclesRequest(params?: {
  status?: ListingStatus;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<AdminVehiclesListResponse> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.search) qs.set('search', params.search);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  const { data } = await apiFetch<AdminVehiclesListResponse>(
    `/admin/vehicles${query ? `?${query}` : ''}`,
    { method: 'GET', skipGlobalLoader: true },
  );
  return data;
}

export async function fetchAdminVehicleByIdRequest(id: string): Promise<AdminVehicleDto> {
  const { data } = await apiFetch<AdminVehicleDto>(`/admin/vehicles/${id}`, {
    method: 'GET',
    skipGlobalLoader: true,
  });
  return data;
}

export async function approveAdminVehicleRequest(
  id: string,
  expectedVersion: number,
): Promise<AdminVehicleDto> {
  const { data } = await apiFetch<AdminVehicleDto>(`/admin/vehicles/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ expectedVersion }),
  });
  return data;
}

export async function rejectAdminVehicleRequest(
  id: string,
  reason: string,
  expectedVersion: number,
): Promise<AdminVehicleDto> {
  const { data } = await apiFetch<AdminVehicleDto>(`/admin/vehicles/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason, expectedVersion }),
  });
  return data;
}

export async function takedownAdminVehicleRequest(
  id: string,
  reason: string,
): Promise<AdminVehicleDto> {
  const { data } = await apiFetch<AdminVehicleDto>(`/admin/vehicles/${id}/takedown`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  return data;
}

export async function reinstateAdminVehicleRequest(
  id: string,
  reason?: string,
): Promise<AdminVehicleDto> {
  const { data } = await apiFetch<AdminVehicleDto>(`/admin/vehicles/${id}/reinstate`, {
    method: 'POST',
    body: JSON.stringify(reason ? { reason } : {}),
  });
  return data;
}

export interface PublicVehiclesListResponse {
  items: PublicVehicleDto[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export async function fetchPublicVehiclesRequest(params?: {
  city?: string;
  fuel?: FuelType;
  transmission?: TransmissionType;
  seats?: number;
  minPricePaise?: number;
  maxPricePaise?: number;
  category?: BodyCategory;
  search?: string;
  sort?: 'price_asc' | 'price_desc' | 'newest';
  page?: number;
  limit?: number;
}): Promise<PublicVehiclesListResponse> {
  const qs = new URLSearchParams();
  if (params?.city) qs.set('city', params.city);
  if (params?.fuel) qs.set('fuel', params.fuel);
  if (params?.transmission) qs.set('transmission', params.transmission);
  if (params?.seats) qs.set('seats', String(params.seats));
  if (params?.minPricePaise !== undefined) qs.set('minPricePaise', String(params.minPricePaise));
  if (params?.maxPricePaise !== undefined) qs.set('maxPricePaise', String(params.maxPricePaise));
  if (params?.category) qs.set('category', params.category);
  if (params?.search) qs.set('search', params.search);
  if (params?.sort) qs.set('sort', params.sort);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();

  const { data } = await apiFetch<PublicVehiclesListResponse>(
    `/vehicles${query ? `?${query}` : ''}`,
    { method: 'GET', skipAuth: true, skipGlobalLoader: true },
  );
  return data;
}

export async function fetchPublicVehicleByIdRequest(id: string): Promise<PublicVehicleDto> {
  const { data } = await apiFetch<PublicVehicleDto>(`/vehicles/${id}`, {
    method: 'GET',
    skipAuth: true,
    skipGlobalLoader: true,
  });
  return data;
}
