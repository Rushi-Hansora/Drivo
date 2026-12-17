'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarClock,
  PauseCircle,
  PencilLine,
  PlayCircle,
  Tag,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { RoleGuard } from '@/components/auth/role-guard';
import { CarImage } from '@/components/media/CarImage';
import { OwnerBusinessGate } from '@/components/owner/OwnerBusinessGate';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatRupeesFromPaise } from '@/components/ui/money-input';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState, ListingSkeleton } from '@/components/ui/state-blocks';
import { StatusChip } from '@/components/ui/status-chip';
import {
  archiveOwnerVehicleRequest,
  fetchOwnerVehicleByIdRequest,
  mapListingApiError,
  pauseOwnerVehicleRequest,
  resumeOwnerVehicleRequest,
} from '@/lib/api/listings';

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatDateOnly(value: string | null): string {
  if (!value) return 'Not set';
  return new Date(value).toLocaleDateString('en-IN', { dateStyle: 'medium' });
}

function OwnerVehicleDetailInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['owner', 'vehicles', 'detail', id],
    queryFn: () => fetchOwnerVehicleByIdRequest(id),
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['owner', 'vehicles'] });
  };

  const pauseMutation = useMutation({
    mutationFn: () => pauseOwnerVehicleRequest(id),
    onSuccess: async () => {
      toast.success('Listing paused.');
      await refresh();
    },
    onError: (err) => toast.error(mapListingApiError(err)),
  });

  const resumeMutation = useMutation({
    mutationFn: () => resumeOwnerVehicleRequest(id),
    onSuccess: async () => {
      toast.success('Listing resumed.');
      await refresh();
    },
    onError: (err) => toast.error(mapListingApiError(err)),
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveOwnerVehicleRequest(id),
    onSuccess: async () => {
      toast.success('Listing archived.');
      await queryClient.invalidateQueries({ queryKey: ['owner', 'vehicles'] });
      router.replace('/owner/vehicles');
    },
    onError: (err) => toast.error(mapListingApiError(err)),
  });

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <ListingSkeleton cards={3} />
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <ErrorState
          title="Could not load car details"
          message={mapListingApiError(detailQuery.error)}
          onRetry={() => void detailQuery.refetch()}
        />
      </div>
    );
  }

  const car = detailQuery.data;
  const title = car.make && car.model ? `${car.make} ${car.model}` : 'Untitled car draft';
  const canDelete =
    car.listingStatus === 'DRAFT' ||
    car.listingStatus === 'REJECTED' ||
    car.listingStatus === 'PAUSED';

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <PageHeader
        title={title}
        description={`${car.year ?? 'Year unset'} · ${car.registrationNumber ?? 'Plate not added'} · Version ${car.version}`}
        backHref="/owner/vehicles"
        backLabel="All vehicles"
        badge={<StatusChip status={car.listingStatus} />}
        actions={
          <div className="flex flex-wrap gap-2">
            {car.listingStatus !== 'SUSPENDED' && car.listingStatus !== 'ARCHIVED' && (
              <Link href={`/owner/vehicles/${car.id}/edit`}>
                <Button variant="brand" className="min-h-[44px] font-bold text-[#101D35]">
                  <PencilLine className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Edit listing
                </Button>
              </Link>
            )}
            {car.listingStatus === 'LIVE' && (
              <Button
                type="button"
                variant="outline"
                disabled={pauseMutation.isPending}
                onClick={() => pauseMutation.mutate()}
                className="min-h-[44px] border-[#CBD5E1] text-[#101D35]"
              >
                <PauseCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Pause
              </Button>
            )}
            {car.listingStatus === 'PAUSED' && (
              <Button
                type="button"
                variant="outline"
                disabled={resumeMutation.isPending}
                onClick={() => resumeMutation.mutate()}
                className="min-h-[44px] border-[#CBD5E1] text-[#007A74]"
              >
                <PlayCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Resume
              </Button>
            )}
            {canDelete && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[44px] border-[#CBD5E1] text-[#DC2626] hover:bg-red-50"
              >
                <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Delete
              </Button>
            )}
          </div>
        }
      />

      {(car.listingStatus === 'REJECTED' || car.listingStatus === 'SUSPENDED') &&
        car.rejectionReason && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-[#DC2626]/30 bg-red-50/75 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#101D35]">
                  {car.listingStatus === 'REJECTED'
                    ? 'Changes needed before going live'
                    : 'Listing suspended by administrator'}
                </p>
                <p className="text-sm text-[#475569]">{car.rejectionReason}</p>
              </div>
            </div>
            {car.listingStatus === 'REJECTED' && (
              <Link href={`/owner/vehicles/${car.id}/edit`}>
                <Button variant="outline" className="min-h-[44px] shrink-0 bg-white text-[#101D35]">
                  Fix and resubmit
                </Button>
              </Link>
            )}
          </div>
        )}

      {/* 4 Photos Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(['FRONT', 'REAR', 'SIDE', 'INTERIOR'] as const).map((slot) => {
          const photo = car.photos.find((p) => p.slot === slot) ?? null;
          return (
            <div key={slot} className="space-y-1.5">
              <CarImage photo={photo} alt={`${title} ${slot.toLowerCase()} view`} />
              <p className="text-xs font-semibold text-[#64748B]">{slot}</p>
            </div>
          );
        })}
      </div>

      {/* Specs & Pricing */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="text-base text-[#101D35]">Car details & location</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-[#64748B]">Category</dt>
                <dd className="font-semibold text-[#101D35]">{car.bodyCategory ?? 'Not set'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Transmission</dt>
                <dd className="font-semibold text-[#101D35]">{car.transmission ?? 'Not set'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Fuel</dt>
                <dd className="font-semibold text-[#101D35]">{car.fuelType ?? 'Not set'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Seats / Luggage</dt>
                <dd className="font-semibold text-[#101D35]">
                  {car.seats ?? '-'} seats · {car.luggageBags ?? '-'} bags
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Insurance expiry</dt>
                <dd className="font-semibold text-[#101D35]">
                  {formatDateOnly(car.insuranceValidUntil)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">PUC expiry</dt>
                <dd className="font-semibold text-[#101D35]">{formatDateOnly(car.pucValidUntil)}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-[#64748B]">Pickup branch</dt>
                <dd className="font-semibold text-[#101D35]">
                  {car.branch
                    ? `${car.branch.name}, ${car.branch.area ?? car.branch.city}`
                    : 'Not selected'}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base text-[#101D35]">Pricing & offers</CardTitle>
            <Link
              href={`/owner/vehicles/${car.id}/edit?step=4`}
              className="text-xs font-semibold text-[#007A74] hover:underline"
            >
              Manage offers
            </Link>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-[#64748B]">Daily rental rate</span>
              <span className="font-bold text-[#101D35]">
                {car.dailyRatePaise ? formatRupeesFromPaise(car.dailyRatePaise) : 'Not set'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Refundable security deposit</span>
              <span className="font-semibold text-[#101D35]">
                {formatRupeesFromPaise(car.securityDepositPaise)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Daily distance limit</span>
              <span className="font-semibold text-[#101D35]">
                {car.kmLimitPerDay ? `${car.kmLimitPerDay} km/day` : 'Unlimited'}
              </span>
            </div>

            <div className="border-t border-[#E2E8F0] pt-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#64748B]">
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                Active offers ({car.discounts.filter((d) => d.isActive).length})
              </p>
              {car.discounts.length === 0 ? (
                <p className="text-xs text-[#64748B]">No discount offers added.</p>
              ) : (
                <ul className="space-y-1.5">
                  {car.discounts.map((discount) => (
                    <li
                      key={discount.id}
                      className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#101D35]">{discount.label}</span>
                      <span className="text-[#64748B]">
                        {discount.type === 'PERCENT'
                          ? `${discount.value}% off`
                          : `${formatRupeesFromPaise(discount.value)}/day off`}{' '}
                        ({discount.minRentalDays}+ days)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Status Audit Timeline */}
      <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-[#101D35]">
            <CalendarClock className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
            Status history
          </CardTitle>
        </CardHeader>
        <CardContent>
          {car.statusEvents.length === 0 ? (
            <p className="text-sm text-[#64748B]">No status changes recorded yet.</p>
          ) : (
            <ol className="space-y-3">
              {car.statusEvents.map((ev) => (
                <li
                  key={ev.id}
                  className="flex flex-col gap-1 border-l-2 border-[#00C2B8] pl-3 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip status={ev.toStatus} />
                    <span className="text-xs text-[#64748B]">
                      by {ev.actorName} ({ev.actorRole}) · {formatDateTime(ev.createdAt)}
                    </span>
                  </div>
                  {ev.reason && <p className="text-xs text-[#475569]">{ev.reason}</p>}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete car listing?"
        description="This removes the car from your active fleet and frees its registration number."
        confirmLabel="Delete listing"
        destructive
        busy={archiveMutation.isPending}
        onConfirm={async () => {
          await archiveMutation.mutateAsync();
        }}
      />
    </div>
  );
}

export default function OwnerVehicleDetailPage() {
  return (
    <RoleGuard allowedRoles={['OWNER']}>
      <main className="min-h-[calc(100dvh-4.25rem)] bg-[#F8FAFC]">
        <OwnerBusinessGate>{() => <OwnerVehicleDetailInner />}</OwnerBusinessGate>
      </main>
    </RoleGuard>
  );
}
