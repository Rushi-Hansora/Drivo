import type { PublicVehiclesListResponse } from '@/lib/api/listings';
import type { BodyCategory, FuelType, PublicVehicleDto, TransmissionType } from '@/types/listings';

export interface PublicVehicleServerFilters {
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
}

function getBackendBaseUrl(): string {
  return (process.env.BACKEND_INTERNAL_URL ?? 'http://localhost:5000').replace(/\/$/, '');
}

export async function getPublicVehiclesServer(
  filters: PublicVehicleServerFilters = {},
): Promise<PublicVehiclesListResponse | null> {
  const qs = new URLSearchParams();
  if (filters.city) qs.set('city', filters.city);
  if (filters.fuel) qs.set('fuel', filters.fuel);
  if (filters.transmission) qs.set('transmission', filters.transmission);
  if (filters.seats) qs.set('seats', String(filters.seats));
  if (filters.minPricePaise !== undefined) qs.set('minPricePaise', String(filters.minPricePaise));
  if (filters.maxPricePaise !== undefined) qs.set('maxPricePaise', String(filters.maxPricePaise));
  if (filters.category) qs.set('category', filters.category);
  if (filters.search) qs.set('search', filters.search);
  if (filters.sort) qs.set('sort', filters.sort);
  if (filters.page) qs.set('page', String(filters.page));
  if (filters.limit) qs.set('limit', String(filters.limit));

  const query = qs.toString();
  try {
    const response = await fetch(
      `${getBackendBaseUrl()}/api/v1/vehicles${query ? `?${query}` : ''}`,
      {
        cache: 'no-store',
        signal: AbortSignal.timeout(2500),
      },
    );
    if (!response.ok) {
      return null;
    }
    const json = (await response.json()) as { success?: boolean; data?: PublicVehiclesListResponse };
    return json.success && json.data ? json.data : null;
  } catch {
    return null;
  }
}

export async function getPublicVehicleByIdServer(id: string): Promise<PublicVehicleDto | null> {
  try {
    const response = await fetch(
      `${getBackendBaseUrl()}/api/v1/vehicles/${encodeURIComponent(id)}`,
      {
        cache: 'no-store',
        signal: AbortSignal.timeout(2500),
      },
    );
    if (!response.ok) {
      return null;
    }
    const json = (await response.json()) as { success?: boolean; data?: PublicVehicleDto };
    return json.success && json.data ? json.data : null;
  } catch {
    return null;
  }
}
