'use client';

import {
  Ban,
  Building2,
  CarFront,
  CheckCircle2,
  Clock,
  LogOut,
  Mail,
  MapPin,
  PencilLine,
  Phone,
  Plus,
  RefreshCw,
  Shield,
  XCircle,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RoleGuard } from '@/components/auth/role-guard';
import { AuthToast } from '@/components/auth/auth-toast';
import { CarImage } from '@/components/media/CarImage';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DepthCard } from '@/components/ui/DepthCard';
import { Dialog } from '@/components/ui/dialog';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatRupeesFromPaise } from '@/components/ui/money-input';
import { EmptyState, ErrorState, ListingSkeleton } from '@/components/ui/state-blocks';
import { StatusChip } from '@/components/ui/status-chip';
import { ApiClientError } from '@/lib/api/client';
import { fetchOwnerVehiclesRequest, mapListingApiError } from '@/lib/api/listings';
import { fetchOwnerBusinessRequest, resubmitOwnerBusinessRequest } from '@/lib/auth/auth-api';
import { useAuth } from '@/lib/auth/auth-store';
import { cn } from '@/lib/utils';
import type { OwnerBusinessDto } from '@/types/auth';

const APPROVAL_ACK_PREFIX = 'drivo_owner_approved_ack_';

function formatDate(dateIso: string): string {
  return new Date(dateIso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function OwnerWorkspaceContent() {
  const { user, logout } = useAuth();

  const [business, setBusiness] = useState<OwnerBusinessDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showEditForm, setShowEditForm] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [submittingEdit, setSubmittingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [approvedAcknowledged, setApprovedAcknowledged] = useState(true);

  const syncFormValues = useCallback((next: OwnerBusinessDto) => {
    setBusinessName(next.businessName);
    setBusinessAddress(next.businessAddress);
    setPhone(next.phone);
  }, []);

  const loadBusiness = useCallback(
    async (silent = false) => {
      if (silent) {
        setCheckingStatus(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);

      try {
        const data = await fetchOwnerBusinessRequest({ skipGlobalLoader: true });
        setBusiness(data);
        syncFormValues(data);

        if (data.status === 'APPROVED' && typeof window !== 'undefined') {
          const ackKey = `${APPROVAL_ACK_PREFIX}${data.id}`;
          const seen = window.localStorage.getItem(ackKey) === '1';
          setApprovedAcknowledged(seen);
        } else {
          setApprovedAcknowledged(false);
        }
      } catch (err) {
        if (!silent) {
          setLoadError(
            err instanceof ApiClientError ? err.message : 'Unable to load your business profile.',
          );
        }
      } finally {
        setLoading(false);
        setCheckingStatus(false);
      }
    },
    [syncFormValues],
  );

  useEffect(() => {
    void loadBusiness(false);

    const intervalId = setInterval(() => {
      void loadBusiness(true);
    }, 60_000);

    const handleFocus = () => {
      void loadBusiness(true);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [loadBusiness]);

  async function handleResubmit(event: FormEvent) {
    event.preventDefault();
    if (submittingEdit) {
      return;
    }
    setEditError(null);
    setSubmittingEdit(true);

    try {
      const updated = await resubmitOwnerBusinessRequest({
        businessName: businessName.trim(),
        businessAddress: businessAddress.trim(),
        phone: phone.trim(),
      });
      setBusiness(updated);
      syncFormValues(updated);
      setShowEditForm(false);
    } catch (err) {
      setEditError(
        err instanceof ApiClientError ? err.message : 'Unable to resubmit your business details.',
      );
    } finally {
      setSubmittingEdit(false);
    }
  }

  function acknowledgeApproval() {
    if (business && typeof window !== 'undefined') {
      window.localStorage.setItem(`${APPROVAL_ACK_PREFIX}${business.id}`, '1');
    }
    setApprovedAcknowledged(true);
  }

  if (loading) {
    return (
      <main className="flex min-h-[calc(100dvh-3.5rem)] items-center justify-center bg-[#F8FAFC] px-4">
        <DrivoLoader size="md" showLabel label="Loading business status..." />
      </main>
    );
  }

  if (loadError || !business) {
    return (
      <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-lg items-center px-4 py-10">
        <Card className="w-full border-[#E2E8F0] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="font-heading text-lg text-[#101D35]">
              Unable to load business status
            </CardTitle>
            <CardDescription>{loadError ?? 'Please try again.'}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2.5">
            <Button
              type="button"
              variant="brand"
              onClick={() => void loadBusiness(false)}
              className="gap-1.5"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
            <Button type="button" variant="outline" onClick={() => void logout()} className="gap-1.5">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  const shouldShowStatusDialog =
    business.status !== 'APPROVED' || (business.status === 'APPROVED' && !approvedAcknowledged);

  const flaggedSet = new Set(business.flaggedFields);

  return (
    <main className="min-h-[calc(100dvh-3.5rem)] bg-[#F8FAFC]">
      {/* Non-dismissible Status / First-Approval Dialog */}
      <Dialog
        open={shouldShowStatusDialog}
        preventClose
        labelledBy="owner-status-dialog-title"
      >
        {business.status === 'PENDING' && (
          <div className="space-y-5 text-left">
            <div className="flex justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <Image
                src="/illustrations/review-pending.svg"
                alt="Waiting for admin approval"
                width={220}
                height={150}
                priority
                className="h-32 w-auto"
              />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#101D35]">
                <Clock className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
                <span>Submitted {formatDate(business.submittedAt)}</span>
              </div>
              <h2
                id="owner-status-dialog-title"
                className="font-heading text-xl font-bold text-[#101D35]"
              >
                Waiting for admin approval
              </h2>
              <p className="text-sm text-[#64748B]">
                <span className="font-semibold text-[#101D35]">{business.businessName}</span> is
                under review by an administrator. You will receive an email update as soon as it is
                processed.
              </p>
            </div>

            {/* 3-step approval line */}
            <ol
              aria-label="Approval progress"
              className="grid grid-cols-3 gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
            >
              <li className="flex items-center gap-1.5 font-medium text-[#101D35]">
                <CheckCircle2
                  className={cn(
                    'h-4 w-4 shrink-0',
                    business.emailVerified ? 'text-[#007A74]' : 'text-[#B45309]',
                  )}
                  aria-hidden="true"
                />
                <span>{business.emailVerified ? 'Email verified' : 'Verify email'}</span>
              </li>
              <li className="flex items-center gap-1.5 font-semibold text-[#101D35]">
                <Clock className="h-4 w-4 shrink-0 text-[#00C2B8]" aria-hidden="true" />
                <span>Under review</span>
              </li>
              <li className="flex items-center gap-1.5 text-[#64748B]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#CBD5E1]" aria-hidden="true" />
                <span>Approved</span>
              </li>
            </ol>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                variant="brand"
                disabled={checkingStatus}
                onClick={() => void loadBusiness(true)}
                className="w-full gap-1.5 rounded-lg sm:flex-1"
              >
                <RefreshCw
                  className={cn('h-4 w-4', checkingStatus && 'animate-spin')}
                  aria-hidden="true"
                />
                {checkingStatus ? 'Checking...' : 'Check again'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void logout()}
                className="w-full gap-1.5 rounded-lg border-[#E2E8F0] text-[#101D35] sm:flex-1"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </div>
        )}

        {business.status === 'CHANGES_REQUESTED' && !showEditForm && (
          <div className="space-y-5 text-left">
            <div className="flex justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <Image
                src="/illustrations/changes-requested.svg"
                alt="Some details need changes"
                width={220}
                height={150}
                priority
                className="h-32 w-auto"
              />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[#B45309]/30 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-[#B45309]">
                <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Action required</span>
              </div>
              <h2
                id="owner-status-dialog-title"
                className="font-heading text-xl font-bold text-[#101D35]"
              >
                Some details need changes
              </h2>
              <p className="text-sm text-[#64748B]">
                Review the feedback below and update the highlighted details to resubmit for
                approval.
              </p>
            </div>

            {business.reviewMessage && (
              <div className="rounded-lg border border-[#B45309]/30 bg-amber-50/70 p-3.5 text-sm text-[#101D35]">
                <p className="text-xs font-semibold text-[#B45309]">Administrator message</p>
                <p className="mt-1">{business.reviewMessage}</p>
              </div>
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                variant="brand"
                onClick={() => setShowEditForm(true)}
                className="w-full gap-1.5 rounded-lg sm:flex-1"
              >
                <PencilLine className="h-4 w-4" aria-hidden="true" />
                Update details
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void logout()}
                className="w-full gap-1.5 rounded-lg border-[#E2E8F0] text-[#101D35] sm:flex-1"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </div>
        )}

        {business.status === 'CHANGES_REQUESTED' && showEditForm && (
          <div className="space-y-4 text-left">
            <div className="space-y-1">
              <h2
                id="owner-status-dialog-title"
                className="font-heading text-xl font-bold text-[#101D35]"
              >
                Update business details
              </h2>
              <p className="text-sm text-[#64748B]">
                Edit the requested information and submit back for administrator review.
              </p>
            </div>

            {business.reviewMessage && (
              <div className="rounded-lg border border-[#B45309]/35 bg-amber-50 p-3 text-sm text-[#101D35]">
                <p className="text-xs font-semibold text-[#B45309]">Requested changes</p>
                <p className="mt-1">{business.reviewMessage}</p>
              </div>
            )}

            {editError && <AuthToast variant="error">{editError}</AuthToast>}

            <form onSubmit={(e) => void handleResubmit(e)} className="space-y-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="edit-businessName">Business name</Label>
                  {flaggedSet.has('businessName') && (
                    <span className="text-xs font-semibold text-[#B45309]">Needs update</span>
                  )}
                </div>
                <Input
                  id="edit-businessName"
                  required
                  minLength={2}
                  maxLength={120}
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className={cn(
                    flaggedSet.has('businessName') &&
                      'border-[#B45309] focus-visible:ring-[#B45309]',
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="edit-businessAddress">Business address</Label>
                  {flaggedSet.has('businessAddress') && (
                    <span className="text-xs font-semibold text-[#B45309]">Needs update</span>
                  )}
                </div>
                <Input
                  id="edit-businessAddress"
                  required
                  minLength={5}
                  maxLength={250}
                  value={businessAddress}
                  onChange={(e) => setBusinessAddress(e.target.value)}
                  className={cn(
                    flaggedSet.has('businessAddress') &&
                      'border-[#B45309] focus-visible:ring-[#B45309]',
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="edit-phone">Business phone</Label>
                  {flaggedSet.has('phone') && (
                    <span className="text-xs font-semibold text-[#B45309]">Needs update</span>
                  )}
                </div>
                <Input
                  id="edit-phone"
                  type="tel"
                  required
                  minLength={7}
                  maxLength={20}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={cn(
                    flaggedSet.has('phone') && 'border-[#B45309] focus-visible:ring-[#B45309]',
                  )}
                />
              </div>

              <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submittingEdit}
                  onClick={() => setShowEditForm(false)}
                  className="rounded-lg border-[#E2E8F0] text-[#101D35]"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="brand"
                  disabled={submittingEdit}
                  className="flex-1 rounded-lg font-bold text-[#101D35]"
                >
                  {submittingEdit ? 'Resubmitting...' : 'Save & resubmit'}
                </Button>
              </div>
            </form>
          </div>
        )}

        {business.status === 'REJECTED' && (
          <div className="space-y-5 text-left">
            <div className="flex justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <Image
                src="/illustrations/not-approved.svg"
                alt="Application not approved"
                width={220}
                height={150}
                priority
                className="h-32 w-auto"
              />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[#DC2626]/30 bg-red-50 px-2.5 py-1 text-xs font-semibold text-[#DC2626]">
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Not approved</span>
              </div>
              <h2
                id="owner-status-dialog-title"
                className="font-heading text-xl font-bold text-[#101D35]"
              >
                Application not approved
              </h2>
              <p className="text-sm text-[#64748B]">
                Your application for{' '}
                <span className="font-semibold text-[#101D35]">{business.businessName}</span> was
                not approved.
              </p>
            </div>

            {business.reviewMessage && (
              <div className="rounded-lg border border-[#DC2626]/30 bg-red-50 p-3.5 text-sm text-[#DC2626]">
                {business.reviewMessage}
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={() => void logout()}
              className="w-full gap-1.5 rounded-lg border-[#E2E8F0] text-[#101D35]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        )}

        {business.status === 'SUSPENDED' && (
          <div className="space-y-5 text-left">
            <div className="inline-flex rounded-full bg-red-50 p-3 text-[#DC2626]">
              <Ban className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2
                id="owner-status-dialog-title"
                className="font-heading text-xl font-bold text-[#101D35]"
              >
                Listing is paused for your business
              </h2>
              <p className="text-sm text-[#64748B]">
                <span className="font-semibold text-[#101D35]">{business.businessName}</span> is
                currently suspended. Your published cars are hidden from customers until an
                administrator lifts the suspension.
              </p>
            </div>
            {business.reviewMessage && (
              <div className="rounded-lg border border-[#DC2626]/30 bg-red-50/70 p-3.5 text-sm text-[#101D35]">
                <p className="text-xs font-semibold text-[#DC2626]">Administrator note</p>
                <p className="mt-1">{business.reviewMessage}</p>
              </div>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => void logout()}
              className="w-full gap-1.5 rounded-lg border-[#E2E8F0] text-[#101D35]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        )}

        {business.status === 'APPROVED' && !approvedAcknowledged && (
          <div className="space-y-5 text-left">
            <div className="flex justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <Image
                src="/illustrations/approved.svg"
                alt="Your Drivo business is approved"
                width={220}
                height={150}
                priority
                className="h-32 w-auto"
              />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[#00C2B8]/40 bg-[#E6FAF9] px-2.5 py-1 text-xs font-semibold text-[#007A74]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Approved</span>
              </div>
              <h2
                id="owner-status-dialog-title"
                className="font-heading text-xl font-bold text-[#101D35]"
              >
                You can now start your business
              </h2>
              <p className="text-sm text-[#64748B]">
                Your information has been verified. You can now start your business on Drivo.
              </p>
            </div>

            <Button
              type="button"
              variant="brand"
              onClick={acknowledgeApproval}
              className="w-full rounded-lg font-bold text-[#101D35]"
            >
              Go to dashboard
            </Button>
          </div>
        )}
      </Dialog>

      {/* Approved Flat Owner Dashboard */}
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div className="space-y-1">
            <h1 className="font-heading text-2xl font-bold text-[#101D35]">
              {business.businessName}
            </h1>
            <p className="text-sm text-[#64748B]">
              Signed in as {user?.fullName} ({user?.email})
            </p>
          </div>
          <Link href="/account/security">
            <Button variant="outline" size="sm" className="gap-1.5 border-[#E2E8F0] text-[#101D35]">
              <Shield className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Account Security
            </Button>
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-[#101D35]">
                <CheckCircle2 className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                Approval status
              </CardTitle>
              <CardDescription>Business verification</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[#00C2B8]/40 bg-[#E6FAF9] px-2.5 py-1 text-xs font-semibold text-[#007A74]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{business.status}</span>
              </div>
              {business.reviewedAt && (
                <p className="text-xs text-[#64748B]">
                  Verified on {formatDate(business.reviewedAt)}
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-[#101D35]">
                <Building2 className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                Business profile
              </CardTitle>
              <CardDescription>Verified details visible on your partner workspace</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2 text-[#101D35]">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                <span>{business.ownerEmail}</span>
              </div>
              <div className="flex items-start gap-2 text-[#101D35]">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                <span>{business.phone}</span>
              </div>
              <div className="flex items-start gap-2 text-[#101D35] sm:col-span-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                <span>{business.businessAddress}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <OwnerFleetOverview enabled={business.status === 'APPROVED'} />
      </div>
    </main>
  );
}

function OwnerFleetOverview({ enabled }: { enabled: boolean }) {
  const fleetQuery = useQuery({
    queryKey: ['owner', 'vehicles', 'summary'],
    enabled,
    queryFn: () => fetchOwnerVehiclesRequest({ limit: 4 }),
  });

  if (fleetQuery.isLoading) {
    return <ListingSkeleton cards={3} />;
  }

  if (fleetQuery.isError) {
    return (
      <ErrorState
        title="Could not load fleet summary"
        message={mapListingApiError(fleetQuery.error)}
        onRetry={() => void fleetQuery.refetch()}
      />
    );
  }

  const data = fleetQuery.data;
  const counts = data?.counts;

  return (
    <section aria-labelledby="owner-fleet-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="owner-fleet-heading" className="font-heading text-lg font-bold text-[#101D35]">
            Your fleet listings
          </h2>
          <p className="text-sm text-[#64748B]">
            Add vehicles, upload photos, and manage pricing in one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/owner/vehicles">
            <Button variant="outline" className="min-h-[44px] border-[#CBD5E1] text-[#101D35]">
              <CarFront className="mr-1.5 h-4 w-4" aria-hidden="true" />
              All cars
            </Button>
          </Link>
          <Link href="/owner/vehicles/new">
            <Button variant="brand" className="min-h-[44px] font-bold text-[#101D35]">
              <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Add a car
            </Button>
          </Link>
        </div>
      </div>

      {counts && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: 'Live', value: counts.LIVE ?? 0, href: '/owner/vehicles?status=LIVE' },
            { label: 'Drafts', value: counts.DRAFT ?? 0, href: '/owner/vehicles?status=DRAFT' },
            {
              label: 'In review',
              value: counts.PENDING_REVIEW ?? 0,
              href: '/owner/vehicles?status=PENDING_REVIEW',
            },
            { label: 'Paused', value: counts.PAUSED ?? 0, href: '/owner/vehicles?status=PAUSED' },
            {
              label: 'Rejected',
              value: counts.REJECTED ?? 0,
              href: '/owner/vehicles?status=REJECTED',
            },
          ].map((stat) => (
            <Link
              key={stat.label}
              href={stat.href}
              className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 transition-colors hover:border-[#00C2B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <p className="text-xs font-medium text-[#64748B]">{stat.label}</p>
              <p className="mt-1 font-heading text-2xl font-extrabold text-[#101D35]">
                {stat.value}
              </p>
            </Link>
          ))}
        </div>
      )}

      {!data || data.items.length === 0 ? (
        <EmptyState
          title="No cars listed yet"
          description="Create your first vehicle draft with photos and daily rates in about five minutes."
          action={
            <Link href="/owner/vehicles/new">
              <Button variant="brand" className="min-h-[44px] font-bold text-[#101D35]">
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Add your first car
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.items.map((car) => {
            const frontPhoto = car.photos.find((p) => p.slot === 'FRONT') ?? car.photos[0] ?? null;
            const title =
              car.make && car.model ? `${car.make} ${car.model}` : 'Untitled draft car';
            return (
              <DepthCard key={car.id}>
                <Card className="h-full rounded-xl border-[#E2E8F0] bg-white shadow-none">
                  <CardContent className="space-y-3 p-4">
                    <CarImage
                      photo={frontPhoto}
                      alt={title}
                      showPlaceholderBadge
                      sizes="(max-width: 640px) 100vw, 48vw"
                    />
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-heading text-base font-bold text-[#101D35]">{title}</h3>
                        <p className="text-xs text-[#64748B]">
                          {car.registrationNumber ?? 'Plate not added'} ·{' '}
                          {car.dailyRatePaise
                            ? `${formatRupeesFromPaise(car.dailyRatePaise)} / day`
                            : 'Rate not set'}
                        </p>
                      </div>
                      <StatusChip status={car.listingStatus} />
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Link href={`/owner/vehicles/${car.id}/edit`}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="min-h-[44px] border-[#CBD5E1] text-[#101D35]"
                        >
                          {car.listingStatus === 'DRAFT' ? 'Continue draft' : 'Edit listing'}
                        </Button>
                      </Link>
                      <Link href={`/owner/vehicles/${car.id}`}>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="min-h-[44px] text-[#007A74]"
                        >
                          Details
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </DepthCard>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function OwnerHomePage() {
  return (
    <RoleGuard allowedRoles={['OWNER']}>
      <OwnerWorkspaceContent />
    </RoleGuard>
  );
}
