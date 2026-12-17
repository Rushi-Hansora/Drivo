'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Eye,
  PauseCircle,
  PencilLine,
  PlayCircle,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { toast } from 'sonner';
import { RoleGuard } from '@/components/auth/role-guard';
import { CarImage } from '@/components/media/CarImage';
import { OwnerBusinessGate } from '@/components/owner/OwnerBusinessGate';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DepthCard } from '@/components/ui/DepthCard';
import { Input } from '@/components/ui/input';
import { formatRupeesFromPaise } from '@/components/ui/money-input';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState, ListingSkeleton } from '@/components/ui/state-blocks';
import { StatusChip } from '@/components/ui/status-chip';
import {
  archiveOwnerVehicleRequest,
  fetchOwnerVehiclesRequest,
  mapListingApiError,
  pauseOwnerVehicleRequest,
  resumeOwnerVehicleRequest,
} from '@/lib/api/listings';
import { cn } from '@/lib/utils';
import type { ListingStatus, OwnerVehicleDto } from '@/types/listings';

const FILTER_TABS: Array<{ label: string; value?: ListingStatus }> = [
  { label: 'All' },
  { label: 'Live', value: 'LIVE' },
  { label: 'Drafts', value: 'DRAFT' },
  { label: 'In review', value: 'PENDING_REVIEW' },
  { label: 'Paused', value: 'PAUSED' },
  { label: 'Rejected', value: 'REJECTED' },
];

function OwnerVehiclesListInner() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const initialStatus = searchParams.get('status') as ListingStatus | null;
  const [statusFilter, setStatusFilter] = useState<ListingStatus | undefined>(
    initialStatus ?? undefined,
  );
  const [searchInput, setSearchInput] = useState('');
  const [archiveTarget, setArchiveTarget] = useState<OwnerVehicleDto | null>(null);

  const listQuery = useQuery({
    queryKey: ['owner', 'vehicles', 'list', statusFilter ?? 'ALL', searchInput.trim()],
    queryFn: () =>
      fetchOwnerVehiclesRequest({
        status: statusFilter,
        search: searchInput.trim() || undefined,
        limit: 24,
      }),
  });

  const refreshLists = async () => {
    await queryClient.invalidateQueries({ queryKey: ['owner', 'vehicles'] });
  };

  const pauseMutation = useMutation({
    mutationFn: (id: string) => pauseOwnerVehicleRequest(id),
    onSuccess: async () => {
      toast.success('Listing paused and hidden from customers.');
      await refreshLists();
    },
    onError: (err) => {
      toast.error(mapListingApiError(err));
    },
  });

  const resumeMutation = useMutation({
    mutationFn: (id: string) => resumeOwnerVehicleRequest(id),
    onSuccess: async () => {
      toast.success('Listing resumed and visible on the catalog.');
      await refreshLists();
    },
    onError: (err) => {
      toast.error(mapListingApiError(err));
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveOwnerVehicleRequest(id),
    onSuccess: async () => {
      toast.success('Car listing archived.');
      setArchiveTarget(null);
      await refreshLists();
    },
    onError: (err) => {
      toast.error(mapListingApiError(err));
    },
  });

  const counts = listQuery.data?.counts;
  const items = listQuery.data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <PageHeader
        title="My vehicles"
        description="Track drafts, reviews, live cars, and pricing across your fleet."
        backHref="/owner"
        backLabel="Owner dashboard"
        actions={
          <Link href="/owner/vehicles/new">
            <Button variant="brand" className="min-h-[44px] font-bold text-[#101D35]">
              <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Add a car
            </Button>
          </Link>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            const count = tab.value
              ? counts?.[tab.value]
              : counts
                ? Object.entries(counts)
                    .filter(([k]) => k !== 'ARCHIVED')
                    .reduce((sum, [, v]) => sum + v, 0)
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
                  <span
                    className={cn(
                      'ml-1.5 text-xs',
                      active ? 'text-[#00C2B8]' : 'text-[#64748B]',
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search make, model, plate..."
            aria-label="Search your vehicles"
            className="min-h-[44px] border-[#CBD5E1] bg-white pl-9 text-sm text-[#101D35]"
          />
        </div>
      </div>

      {listQuery.isLoading ? (
        <ListingSkeleton cards={6} />
      ) : listQuery.isError ? (
        <ErrorState
          title="Could not load your vehicles"
          message={mapListingApiError(listQuery.error)}
          onRetry={() => void listQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={statusFilter || searchInput ? 'No matching vehicles' : 'No vehicles added yet'}
          description={
            statusFilter || searchInput
              ? 'Try clearing your filter or search term.'
              : 'Add your first car with photos and daily rates to start taking bookings.'
          }
          action={
            statusFilter || searchInput ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setStatusFilter(undefined);
                  setSearchInput('');
                }}
                className="min-h-[44px]"
              >
                Clear filters
              </Button>
            ) : (
              <Link href="/owner/vehicles/new">
                <Button variant="brand" className="min-h-[44px] font-bold text-[#101D35]">
                  <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Add a car
                </Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((car) => {
            const heroPhoto = car.photos.find((p) => p.slot === 'FRONT') ?? car.photos[0] ?? null;
            const title =
              car.make && car.model ? `${car.make} ${car.model}` : 'Untitled car draft';
            const canDelete =
              car.listingStatus === 'DRAFT' ||
              car.listingStatus === 'REJECTED' ||
              car.listingStatus === 'PAUSED';

            return (
              <DepthCard key={car.id}>
                <Card className="flex h-full flex-col rounded-xl border-[#E2E8F0] bg-white shadow-none">
                  <CardContent className="flex flex-1 flex-col gap-3 p-4">
                    <CarImage photo={heroPhoto} alt={title} showPlaceholderBadge />

                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate font-heading text-base font-bold text-[#101D35]">
                          {title}
                        </h2>
                        <p className="text-xs text-[#64748B]">
                          {car.year ?? 'Year unset'} ·{' '}
                          {car.registrationNumber ?? 'Plate not added'}
                        </p>
                      </div>
                      <StatusChip status={car.listingStatus} />
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <span className="font-bold text-[#101D35]">
                        {car.dailyRatePaise
                          ? `${formatRupeesFromPaise(car.dailyRatePaise)} / day`
                          : 'Price not set'}
                      </span>
                      <span className="text-xs font-medium text-[#64748B]">
                        {car.photos.length}/4 photos
                      </span>
                    </div>

                    {car.listingStatus === 'REJECTED' && car.rejectionReason && (
                      <p className="rounded-lg border border-[#DC2626]/25 bg-red-50/70 p-2.5 text-xs text-[#991B1B]">
                        {car.rejectionReason}
                      </p>
                    )}

                    <div className="mt-auto flex flex-wrap gap-2 pt-2">
                      {car.listingStatus !== 'SUSPENDED' && car.listingStatus !== 'ARCHIVED' && (
                        <Link href={`/owner/vehicles/${car.id}/edit`} className="flex-1">
                          <Button
                            variant="outline"
                            className="min-h-[44px] w-full gap-1.5 border-[#CBD5E1] text-[#101D35]"
                          >
                            <PencilLine className="h-4 w-4" aria-hidden="true" />
                            {car.listingStatus === 'DRAFT' ? 'Resume' : 'Edit'}
                          </Button>
                        </Link>
                      )}

                      <Link href={`/owner/vehicles/${car.id}`}>
                        <Button
                          variant="outline"
                          className="min-h-[44px] border-[#CBD5E1] px-3 text-[#101D35]"
                          aria-label={`View ${title}`}
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </Link>

                      {car.listingStatus === 'LIVE' && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={pauseMutation.isPending}
                          onClick={() => pauseMutation.mutate(car.id)}
                          className="min-h-[44px] border-[#CBD5E1] px-3 text-[#101D35]"
                          aria-label={`Pause ${title}`}
                        >
                          <PauseCircle className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      )}

                      {car.listingStatus === 'PAUSED' && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={resumeMutation.isPending}
                          onClick={() => resumeMutation.mutate(car.id)}
                          className="min-h-[44px] border-[#CBD5E1] px-3 text-[#007A74]"
                          aria-label={`Resume ${title}`}
                        >
                          <PlayCircle className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      )}

                      {canDelete && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setArchiveTarget(car)}
                          className="min-h-[44px] border-[#CBD5E1] px-3 text-[#DC2626] hover:bg-red-50"
                          aria-label={`Delete ${title}`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </DepthCard>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        title="Delete car listing?"
        description={
          archiveTarget
            ? `This removes ${archiveTarget.make ?? 'this'} ${archiveTarget.model ?? 'car'} from your active fleet and frees its registration number for reuse.`
            : ''
        }
        confirmLabel="Delete listing"
        destructive
        busy={archiveMutation.isPending}
        onConfirm={async () => {
          if (archiveTarget) {
            await archiveMutation.mutateAsync(archiveTarget.id);
          }
        }}
      />
    </div>
  );
}

export default function OwnerVehiclesPage() {
  return (
    <RoleGuard allowedRoles={['OWNER']}>
      <main className="min-h-[calc(100dvh-4.25rem)] bg-[#F8FAFC]">
        <OwnerBusinessGate>
          {() => (
            <Suspense
              fallback={
                <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
                  <ListingSkeleton cards={6} />
                </div>
              }
            >
              <OwnerVehiclesListInner />
            </Suspense>
          )}
        </OwnerBusinessGate>
      </main>
    </RoleGuard>
  );
}
