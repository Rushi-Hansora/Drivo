'use client';

import { useQuery } from '@tanstack/react-query';
import { Building2, Eye, Search } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { CarImage } from '@/components/media/CarImage';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatRupeesFromPaise } from '@/components/ui/money-input';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState, ListingSkeleton } from '@/components/ui/state-blocks';
import { StatusChip } from '@/components/ui/status-chip';
import { fetchAdminVehiclesRequest, mapListingApiError } from '@/lib/api/listings';
import { cn } from '@/lib/utils';
import type { ListingStatus } from '@/types/listings';

const QUEUE_TABS: Array<{ label: string; value?: ListingStatus }> = [
  { label: 'In review', value: 'PENDING_REVIEW' },
  { label: 'Live', value: 'LIVE' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Suspended', value: 'SUSPENDED' },
  { label: 'Paused', value: 'PAUSED' },
  { label: 'All' },
];

function AdminVehiclesQueueInner() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get('status') as ListingStatus | null;

  const [statusFilter, setStatusFilter] = useState<ListingStatus | undefined>(
    initialStatus ?? 'PENDING_REVIEW',
  );
  const [searchInput, setSearchInput] = useState('');

  const queueQuery = useQuery({
    queryKey: ['admin', 'vehicles', 'queue', statusFilter ?? 'ALL', searchInput.trim()],
    queryFn: () =>
      fetchAdminVehiclesRequest({
        status: statusFilter,
        search: searchInput.trim() || undefined,
        limit: 24,
      }),
  });

  const counts = queueQuery.data?.counts;
  const items = queueQuery.data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <PageHeader
        title="Vehicle moderation"
        description="Inspect owner vehicle submissions, approve or reject listings, and manage takedowns."
        backHref="/admin"
        backLabel="Admin overview"
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {QUEUE_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            const count = tab.value
              ? counts?.[tab.value]
              : counts
                ? Object.values(counts).reduce((sum, n) => sum + n, 0)
                : undefined;

            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={cn(
                  'min-h-[44px] shrink-0 rounded-lg border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]',
                  active
                    ? 'border-[#101D35] bg-[#101D35] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#101D35] hover:border-[#00C2B8]',
                )}
              >
                {tab.label}
                {count !== undefined && (
                  <span className={cn('ml-1.5 text-xs', active ? 'text-[#00C2B8]' : 'text-[#64748B]')}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search car, plate, or business..."
            aria-label="Search vehicle queue"
            className="min-h-[44px] border-[#CBD5E1] bg-white pl-9 text-sm text-[#101D35]"
          />
        </div>
      </div>

      {queueQuery.isLoading ? (
        <ListingSkeleton cards={6} />
      ) : queueQuery.isError ? (
        <ErrorState
          title="Could not load moderation queue"
          message={mapListingApiError(queueQuery.error)}
          onRetry={() => void queueQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={
            statusFilter === 'PENDING_REVIEW'
              ? 'No vehicles waiting for review'
              : 'No vehicles in this view'
          }
          description="Vehicles submitted for moderation or matching your filter will appear here."
          action={
            statusFilter !== undefined ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setStatusFilter(undefined);
                  setSearchInput('');
                }}
                className="min-h-[44px]"
              >
                Show all statuses
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((car) => {
            const heroPhoto = car.photos.find((p) => p.slot === 'FRONT') ?? car.photos[0] ?? null;
            const title = car.make && car.model ? `${car.make} ${car.model}` : 'Untitled draft';

            return (
              <Card key={car.id} className="flex flex-col rounded-xl border-[#E2E8F0] bg-white shadow-none">
                <CardContent className="flex flex-1 flex-col gap-3 p-4">
                  <CarImage photo={heroPhoto} alt={title} showPlaceholderBadge />

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate font-heading text-base font-bold text-[#101D35]">
                        {title} {car.year ? `(${car.year})` : ''}
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        {car.registrationNumber ?? 'No plate'} ·{' '}
                        {car.dailyRatePaise ? formatRupeesFromPaise(car.dailyRatePaise) : 'Unpriced'}/day
                      </p>
                    </div>
                    <StatusChip status={car.listingStatus} />
                  </div>

                  {car.business && (
                    <p className="flex items-center gap-1.5 text-xs font-medium text-[#475569]">
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-[#007A74]" aria-hidden="true" />
                      <span className="truncate">{car.business.businessName}</span>
                    </p>
                  )}

                  <div className="mt-auto pt-2">
                    <Link href={`/admin/vehicles/${car.id}`} className="block">
                      <Button variant="brand" className="min-h-[44px] w-full gap-1.5 font-bold text-[#101D35]">
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        Review listing
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminVehiclesPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <main className="min-h-[calc(100dvh-4.25rem)] bg-[#F8FAFC]">
        <Suspense
          fallback={
            <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
              <ListingSkeleton cards={6} />
            </div>
          }
        >
          <AdminVehiclesQueueInner />
        </Suspense>
      </main>
    </RoleGuard>
  );
}
