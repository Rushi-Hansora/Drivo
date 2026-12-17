'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  Building2,
  CalendarClock,
  CheckCircle2,
  Maximize2,
  PlayCircle,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { RoleGuard } from '@/components/auth/role-guard';
import { CarImage } from '@/components/media/CarImage';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { formatRupeesFromPaise } from '@/components/ui/money-input';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState, ListingSkeleton } from '@/components/ui/state-blocks';
import { StatusChip } from '@/components/ui/status-chip';
import {
  approveAdminVehicleRequest,
  fetchAdminVehicleByIdRequest,
  mapListingApiError,
  reinstateAdminVehicleRequest,
  rejectAdminVehicleRequest,
  takedownAdminVehicleRequest,
} from '@/lib/api/listings';
import type { PhotoSlot, VehiclePhotoDto } from '@/types/listings';

type ActionMode = 'reject' | 'takedown' | 'reinstate' | null;

function AdminVehicleReviewInner() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [lightboxPhoto, setLightboxPhoto] = useState<VehiclePhotoDto | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [actionMode, setActionMode] = useState<ActionMode>(null);
  const [reasonText, setReasonText] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['admin', 'vehicles', 'detail', id],
    queryFn: () => fetchAdminVehicleByIdRequest(id),
  });

  const refreshQueueAndDetail = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'vehicles'] });
  };

  const approveMutation = useMutation({
    mutationFn: (expectedVersion: number) => approveAdminVehicleRequest(id, expectedVersion),
    onSuccess: async () => {
      toast.success('Vehicle listing approved and published live.');
      await refreshQueueAndDetail();
    },
    onError: (err) => toast.error(mapListingApiError(err)),
  });

  const reasonMutation = useMutation({
    mutationFn: async () => {
      const car = detailQuery.data;
      if (!car) throw new Error('Listing not loaded');
      const trimmed = reasonText.trim();
      if (actionMode === 'reject') {
        return rejectAdminVehicleRequest(id, trimmed, car.version);
      }
      if (actionMode === 'takedown') {
        return takedownAdminVehicleRequest(id, trimmed);
      }
      return reinstateAdminVehicleRequest(id, trimmed || undefined);
    },
    onSuccess: async () => {
      const labels: Record<Exclude<ActionMode, null>, string> = {
        reject: 'Vehicle rejected with feedback sent to owner record.',
        takedown: 'Vehicle suspended and removed from public search.',
        reinstate: 'Vehicle reinstated to PAUSED status.',
      };
      if (actionMode) {
        toast.success(labels[actionMode]);
      }
      setActionMode(null);
      setReasonText('');
      setActionError(null);
      await refreshQueueAndDetail();
    },
    onError: (err) => setActionError(mapListingApiError(err)),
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
          title="Could not load listing detail"
          message={mapListingApiError(detailQuery.error)}
          onRetry={() => void detailQuery.refetch()}
        />
      </div>
    );
  }

  const car = detailQuery.data;
  const title = car.make && car.model ? `${car.make} ${car.model}` : 'Untitled vehicle';

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <PageHeader
        title={title}
        description={`Read-only moderation view · ${car.registrationNumber ?? 'No plate'} · Version ${car.version}`}
        backHref="/admin/vehicles"
        backLabel="Vehicle queue"
        badge={<StatusChip status={car.listingStatus} />}
        actions={
          <div className="flex flex-wrap gap-2">
            {car.listingStatus === 'PENDING_REVIEW' && (
              <>
                <Button
                  type="button"
                  variant="brand"
                  disabled={approveMutation.isPending}
                  onClick={() => approveMutation.mutate(car.version)}
                  className="min-h-[44px] gap-1.5 font-bold text-[#101D35]"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {approveMutation.isPending ? 'Approving...' : 'Approve car'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setActionError(null);
                    setReasonText('');
                    setActionMode('reject');
                  }}
                  className="min-h-[44px] gap-1.5 border-[#DC2626]/40 text-[#DC2626] hover:bg-red-50"
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  Reject car
                </Button>
              </>
            )}

            {(car.listingStatus === 'LIVE' || car.listingStatus === 'PAUSED') && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setActionError(null);
                  setReasonText('');
                  setActionMode('takedown');
                }}
                className="min-h-[44px] gap-1.5 border-[#DC2626]/40 text-[#DC2626] hover:bg-red-50"
              >
                <Ban className="h-4 w-4" aria-hidden="true" />
                Take down car
              </Button>
            )}

            {car.listingStatus === 'SUSPENDED' && (
              <Button
                type="button"
                variant="brand"
                onClick={() => {
                  setActionError(null);
                  setReasonText('');
                  setActionMode('reinstate');
                }}
                className="min-h-[44px] gap-1.5 font-bold text-[#101D35]"
              >
                <PlayCircle className="h-4 w-4" aria-hidden="true" />
                Reinstate to paused
              </Button>
            )}
          </div>
        }
      />

      {/* Owner Business Summary */}
      {car.business && (
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-[#E6FAF9] p-2.5 text-[#007A74]">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-heading text-sm font-bold text-[#101D35]">
                  {car.business.businessName}
                </p>
                <p className="text-xs text-[#64748B]">
                  Owner: {car.business.ownerName} ({car.business.ownerEmail})
                </p>
              </div>
            </div>
            <StatusChip status={car.business.status} />
          </CardContent>
        </Card>
      )}

      {/* 4 Photos with Click-to-Lightbox */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(['FRONT', 'REAR', 'SIDE', 'INTERIOR'] as PhotoSlot[]).map((slot) => {
          const photo = car.photos.find((p) => p.slot === slot) ?? null;
          return (
            <button
              key={slot}
              type="button"
              disabled={!photo}
              onClick={() => {
                if (photo) {
                  setZoomed(false);
                  setLightboxPhoto(photo);
                }
              }}
              className="group relative text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <CarImage photo={photo} alt={`${title} ${slot.toLowerCase()} view`} />
              <div className="mt-1.5 flex items-center justify-between text-xs font-semibold text-[#64748B]">
                <span>{slot}</span>
                {photo && (
                  <span className="inline-flex items-center gap-1 text-[#007A74]">
                    <Maximize2 className="h-3 w-3" aria-hidden="true" />
                    Inspect
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Read-only Car Specifications */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="text-base text-[#101D35]">Specifications & location</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-[#64748B]">Registration plate</p>
              <p className="font-bold text-[#101D35]">{car.registrationNumber ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Model & year</p>
              <p className="font-semibold text-[#101D35]">
                {title} ({car.year ?? '—'})
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Category / Colour</p>
              <p className="font-semibold text-[#101D35]">
                {car.bodyCategory ?? '—'} · {car.color ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Powertrain</p>
              <p className="font-semibold text-[#101D35]">
                {car.fuelType ?? '—'} · {car.transmission ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Daily rate / Deposit</p>
              <p className="font-bold text-[#101D35]">
                {car.dailyRatePaise ? formatRupeesFromPaise(car.dailyRatePaise) : '—'} /{' '}
                {formatRupeesFromPaise(car.securityDepositPaise)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Insurance expiry</p>
              <p className="font-semibold text-[#101D35]">
                {car.insuranceValidUntil ? car.insuranceValidUntil.slice(0, 10) : '—'}
              </p>
            </div>
            <div className="col-span-2">
              <p className="text-xs text-[#64748B]">Branch</p>
              <p className="font-semibold text-[#101D35]">
                {car.branch
                  ? `${car.branch.name}, ${car.branch.address}, ${car.branch.city}`
                  : 'No branch attached'}
              </p>
            </div>
            {car.description && (
              <div className="col-span-2 border-t border-[#E2E8F0] pt-3">
                <p className="text-xs text-[#64748B]">Owner notes</p>
                <p className="mt-1 text-sm text-[#475569]">{car.description}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-[#101D35]">
              <CalendarClock className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Moderation & status history
            </CardTitle>
          </CardHeader>
          <CardContent>
            {car.statusEvents.length === 0 ? (
              <p className="text-sm text-[#64748B]">No events yet.</p>
            ) : (
              <ol className="space-y-3">
                {car.statusEvents.map((ev) => (
                  <li key={ev.id} className="border-l-2 border-[#00C2B8] pl-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusChip status={ev.toStatus} />
                      <span className="text-xs text-[#64748B]">
                        {ev.actorName} ({ev.actorRole})
                      </span>
                    </div>
                    {ev.reason && <p className="mt-1 text-xs text-[#475569]">{ev.reason}</p>}
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Lightbox Modal for High-Res 1600px Photo Inspection */}
      <Dialog
        open={Boolean(lightboxPhoto)}
        onOpenChange={(open) => {
          if (!open) setLightboxPhoto(null);
        }}
        labelledBy="admin-photo-lightbox-title"
        className="max-w-3xl"
      >
        {lightboxPhoto && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 id="admin-photo-lightbox-title" className="font-heading text-base font-bold text-[#101D35]">
                {title} — {lightboxPhoto.slot}
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setZoomed((z) => !z)}
                className="min-h-[40px] gap-1.5"
              >
                <ZoomIn className="h-4 w-4" aria-hidden="true" />
                {zoomed ? 'Reset zoom' : 'Zoom 1.5x'}
              </Button>
            </div>
            <div className="overflow-auto rounded-xl border border-[#E2E8F0] bg-[#101D35]/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={
                  lightboxPhoto.variants['1600']?.url ??
                  lightboxPhoto.variants['960']?.url ??
                  lightboxPhoto.variants['480']?.url
                }
                alt={`${title} ${lightboxPhoto.slot}`}
                className="mx-auto max-h-[68dvh] w-full object-contain transition-transform duration-200"
                style={{ transform: zoomed ? 'scale(1.5)' : 'scale(1)' }}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* Reject / Takedown / Reinstate Reason Dialog */}
      <Dialog
        open={Boolean(actionMode)}
        onOpenChange={(open) => {
          if (!open) setActionMode(null);
        }}
        labelledBy="admin-moderation-dialog-title"
      >
        {actionMode && (
          <div className="space-y-4">
            <div>
              <h2 id="admin-moderation-dialog-title" className="font-heading text-lg font-bold text-[#101D35]">
                {actionMode === 'reject'
                  ? 'Reject listing submission'
                  : actionMode === 'takedown'
                    ? 'Take down vehicle listing'
                    : 'Reinstate suspended listing'}
              </h2>
              <p className="mt-1 text-sm text-[#64748B]">
                {actionMode === 'reinstate'
                  ? 'This returns the vehicle to PAUSED status so the owner can verify and resume it.'
                  : 'Enter a clear reason (10 to 500 characters) visible to the fleet owner.'}
              </p>
            </div>

            {actionError && (
              <p role="alert" className="rounded-lg bg-red-50 p-3 text-xs font-medium text-[#DC2626]">
                {actionError}
              </p>
            )}

            <textarea
              rows={4}
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder={
                actionMode === 'reinstate'
                  ? 'Optional note for the audit trail...'
                  : 'Describe what needs to be fixed or why this listing was taken down...'
              }
              className="w-full rounded-lg border border-[#CBD5E1] p-3 text-sm text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            />

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActionMode(null)}
                className="min-h-[44px]"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={actionMode === 'reinstate' ? 'brand' : 'default'}
                disabled={
                  reasonMutation.isPending ||
                  (actionMode !== 'reinstate' && reasonText.trim().length < 10)
                }
                onClick={() => reasonMutation.mutate()}
                className={
                  actionMode === 'reinstate'
                    ? 'min-h-[44px] font-bold text-[#101D35]'
                    : 'min-h-[44px] bg-[#DC2626] font-semibold text-white hover:bg-[#B91C1C]'
                }
              >
                {reasonMutation.isPending ? 'Saving...' : 'Confirm action'}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

export default function AdminVehicleDetailPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <main className="min-h-[calc(100dvh-4.25rem)] bg-[#F8FAFC]">
        <AdminVehicleReviewInner />
      </main>
    </RoleGuard>
  );
}
