'use client';

import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  PencilLine,
  Phone,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { AuthToast } from '@/components/auth/auth-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { ApiClientError } from '@/lib/api/client';
import {
  approveAdminOwnerApplicationRequest,
  fetchAdminOwnerApplicationDetailRequest,
  rejectAdminOwnerApplicationRequest,
  requestChangesAdminOwnerApplicationRequest,
} from '@/lib/auth/auth-api';
import type {
  AdminOwnerApplicationDetailResponse,
  OwnerApprovalStatus,
  OwnerFlaggableField,
} from '@/types/auth';

const FLAGGABLE_OPTIONS: ReadonlyArray<{ id: OwnerFlaggableField; label: string }> = [
  { id: 'businessName', label: 'Business name' },
  { id: 'businessAddress', label: 'Business address' },
  { id: 'phone', label: 'Business phone' },
];

function StatusBadge({ status }: { status: OwnerApprovalStatus }) {
  switch (status) {
    case 'APPROVED':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#00C2B8]/40 bg-[#E6FAF9] px-2.5 py-1 text-xs font-semibold text-[#007A74]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Approved
        </span>
      );
    case 'CHANGES_REQUESTED':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#B45309]/30 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-[#B45309]">
          <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
          Changes requested
        </span>
      );
    case 'REJECTED':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#DC2626]/30 bg-red-50 px-2.5 py-1 text-xs font-semibold text-[#DC2626]">
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Rejected
        </span>
      );
    case 'PENDING':
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#101D35]">
          <Clock className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
          Pending review
        </span>
      );
  }
}

function AdminOwnerDetailContent() {
  const params = useParams<{ id: string }>();
  const applicationId = params.id;

  const [detail, setDetail] = useState<AdminOwnerApplicationDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmMode, setConfirmMode] = useState<'approve' | 'reject' | null>(null);
  const [selectedFields, setSelectedFields] = useState<OwnerFlaggableField[]>([]);
  const [changeMessage, setChangeMessage] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminOwnerApplicationDetailRequest(applicationId, {
        skipGlobalLoader: true,
      });
      setDetail(res);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load owner application.');
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  function toggleField(field: OwnerFlaggableField) {
    setSelectedFields((prev) =>
      prev.includes(field) ? prev.filter((item) => item !== field) : [...prev, field],
    );
  }

  async function handleApprove() {
    if (!detail || saving) {
      return;
    }
    setSaving(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await approveAdminOwnerApplicationRequest(
        detail.application.id,
        detail.application.version,
      );
      setDetail(updated);
      setConfirmMode(null);
      setActionSuccess('Application approved. Notification email sent to owner.');
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to approve application.');
      setConfirmMode(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleRequestChanges(event: FormEvent) {
    event.preventDefault();
    if (!detail || saving) {
      return;
    }
    if (selectedFields.length === 0) {
      setActionError('Select at least one field that needs changes.');
      return;
    }
    if (changeMessage.trim().length < 10 || changeMessage.trim().length > 500) {
      setActionError('Feedback message must be between 10 and 500 characters.');
      return;
    }

    setSaving(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const updated = await requestChangesAdminOwnerApplicationRequest(detail.application.id, {
        fields: selectedFields,
        message: changeMessage.trim(),
        version: detail.application.version,
      });
      setDetail(updated);
      setSelectedFields([]);
      setChangeMessage('');
      setActionSuccess('Changes requested. Feedback email sent to owner.');
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : 'Unable to send change request.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleReject() {
    if (!detail || saving) {
      return;
    }
    if (rejectReason.trim().length < 5 || rejectReason.trim().length > 500) {
      setActionError('Rejection reason must be between 5 and 500 characters.');
      return;
    }

    setSaving(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await rejectAdminOwnerApplicationRequest(detail.application.id, {
        reason: rejectReason.trim(),
        version: detail.application.version,
      });
      setDetail(updated);
      setConfirmMode(null);
      setRejectReason('');
      setActionSuccess('Application rejected. Notification email sent to owner.');
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to reject application.');
      setConfirmMode(null);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <DrivoLoader size="md" showLabel label="Loading application..." delayMs={0} />
      </main>
    );
  }

  if (error || !detail) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-6">
            <p className="text-sm text-[#DC2626]">{error ?? 'Application not found.'}</p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadDetail()}
                className="gap-1.5"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Retry
              </Button>
              <Link href="/admin/owners">
                <Button variant="outline" size="sm">
                  Back
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>
    );
  }

  const app = detail.application;
  const isPending = app.status === 'PENDING';

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div className="space-y-1.5">
          <Link
            href="/admin/owners"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007A74] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to owner applications
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-2xl font-bold text-[#101D35]">{app.businessName}</h1>
            <StatusBadge status={app.status} />
          </div>
        </div>
      </div>

      {actionSuccess && <AuthToast variant="success">{actionSuccess}</AuthToast>}
      {actionError && (
        <AuthToast variant="error" onDismiss={() => setActionError(null)}>
          <div className="flex flex-wrap items-center gap-2">
            <span>{actionError}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadDetail()}
              className="h-7 text-xs"
            >
              Refresh
            </Button>
          </div>
        </AuthToast>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Owner & Business Details */}
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none lg:col-span-5">
          <CardHeader>
            <CardTitle className="font-heading text-base text-[#101D35]">
              Application details
            </CardTitle>
            <CardDescription>Submitted information for verification</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#64748B]">Owner name</p>
              <p className="font-semibold text-[#101D35]">{app.owner.fullName}</p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium text-[#64748B]">Business email</p>
              <div className="flex flex-wrap items-center gap-2">
                <Mail className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                <span className="font-medium text-[#101D35]">{app.owner.email}</span>
                {app.owner.emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded border border-[#00C2B8]/40 bg-[#E6FAF9] px-1.5 py-0.5 text-[11px] font-semibold text-[#007A74]">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded border border-[#B45309]/30 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    Unverified
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium text-[#64748B]">Business phone</p>
              <p className="flex items-center gap-2 text-[#101D35]">
                <Phone className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                <span>{app.phone}</span>
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium text-[#64748B]">Business name</p>
              <p className="flex items-center gap-2 text-[#101D35]">
                <Building2 className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                <span>{app.businessName}</span>
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium text-[#64748B]">Business address</p>
              <p className="flex items-start gap-2 text-[#101D35]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                <span>{app.businessAddress}</span>
              </p>
            </div>

            <div className="space-y-1 border-t border-[#E2E8F0] pt-3">
              <p className="text-xs font-medium text-[#64748B]">Submitted date</p>
              <p className="flex items-center gap-2 text-xs text-[#101D35]">
                <Clock className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                <span>{new Date(app.submittedAt).toLocaleString()}</span>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Right: Actions & History Timeline */}
        <div className="space-y-6 lg:col-span-7">
          {isPending ? (
            <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
              <CardHeader>
                <CardTitle className="font-heading text-base text-[#101D35]">
                  Review decision
                </CardTitle>
                <CardDescription>
                  Approve this business, request corrections, or reject the application.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex flex-wrap gap-2.5">
                  <Button
                    type="button"
                    variant="brand"
                    disabled={saving}
                    onClick={() => setConfirmMode('approve')}
                    className="gap-1.5 rounded-lg font-bold text-[#101D35]"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Approve application
                  </Button>
                </div>

                <form
                  onSubmit={(e) => void handleRequestChanges(e)}
                  className="space-y-3 border-t border-[#E2E8F0] pt-5"
                >
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#101D35]">
                    <PencilLine className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                    Request changes
                  </h3>
                  <div className="flex flex-wrap gap-3">
                    {FLAGGABLE_OPTIONS.map((opt) => (
                      <label
                        key={opt.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#101D35]"
                      >
                        <input
                          type="checkbox"
                          checked={selectedFields.includes(opt.id)}
                          onChange={() => toggleField(opt.id)}
                          disabled={saving}
                          className="h-4 w-4 accent-[#00C2B8]"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <textarea
                      rows={3}
                      value={changeMessage}
                      onChange={(e) => setChangeMessage(e.target.value)}
                      disabled={saving}
                      maxLength={500}
                      placeholder="Explain what needs to be changed (10 to 500 characters)..."
                      className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#101D35] outline-none focus:border-[#007A74] focus:ring-2 focus:ring-[#00C2B8]/30"
                    />
                    <p className="text-xs text-[#64748B]">
                      {changeMessage.trim().length}/500 characters
                    </p>
                  </div>
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={saving}
                    className="gap-1.5 rounded-lg border-[#B45309]/40 text-[#B45309] hover:bg-amber-50"
                  >
                    <PencilLine className="h-4 w-4" aria-hidden="true" />
                    {saving ? 'Sending...' : 'Request changes'}
                  </Button>
                </form>

                <div className="space-y-3 border-t border-[#E2E8F0] pt-5">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#101D35]">
                    <XCircle className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                    Reject application
                  </h3>
                  <textarea
                    rows={2}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    disabled={saving}
                    maxLength={500}
                    placeholder="Reason for rejection (sent to the applicant by email)..."
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#101D35] outline-none focus:border-[#DC2626]"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving || rejectReason.trim().length < 5}
                    onClick={() => setConfirmMode('reject')}
                    className="gap-1.5 rounded-lg border-[#DC2626]/40 text-[#DC2626] hover:bg-red-50"
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    Reject application
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
              <CardContent className="p-5 text-sm text-[#64748B]">
                This application is currently <strong>{app.status}</strong>. Review actions become
                available again if the owner resubmits updated details after a change request.
              </CardContent>
            </Card>
          )}

          <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="font-heading text-base text-[#101D35]">
                Review history
              </CardTitle>
              <CardDescription>Chronological record of submissions and reviews</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {detail.reviewEvents.length === 0 ? (
                <p className="text-sm text-[#64748B]">No review events recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {detail.reviewEvents.map((ev, idx) => (
                    <motion.div
                      key={ev.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.16, delay: idx * 0.03 }}
                      className="space-y-1 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#101D35]">
                          {ev.action}
                          {ev.actor ? ` • ${ev.actor.fullName}` : ''}
                        </span>
                        <span className="text-xs text-[#64748B]">
                          {new Date(ev.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {ev.message && <p className="text-sm text-[#64748B]">{ev.message}</p>}
                      {ev.fields.length > 0 && (
                        <p className="text-xs text-[#007A74]">Fields: {ev.fields.join(', ')}</p>
                      )}
                    </motion.div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Confirmation Dialogs */}
      <Dialog
        open={confirmMode !== null}
        onOpenChange={(open) => {
          if (!open && !saving) setConfirmMode(null);
        }}
        preventClose={saving}
        labelledBy="confirm-review-title"
      >
        {confirmMode === 'approve' && (
          <div className="space-y-4">
            <h2 id="confirm-review-title" className="font-heading text-lg font-bold text-[#101D35]">
              Approve {app.businessName}?
            </h2>
            <p className="text-sm text-[#64748B]">
              This will unlock full owner access for {app.owner.fullName} and send an approval email
              to {app.owner.email}.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setConfirmMode(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="brand"
                disabled={saving}
                onClick={() => void handleApprove()}
                className="font-bold text-[#101D35]"
              >
                {saving ? 'Approving...' : 'Confirm approve'}
              </Button>
            </div>
          </div>
        )}

        {confirmMode === 'reject' && (
          <div className="space-y-4">
            <h2 id="confirm-review-title" className="font-heading text-lg font-bold text-[#101D35]">
              Reject {app.businessName}?
            </h2>
            <p className="text-sm text-[#64748B]">
              The owner will receive an email stating their application was not approved with the
              reason below:
            </p>
            <div className="rounded-lg border border-[#DC2626]/30 bg-red-50 p-3 text-sm text-[#DC2626]">
              {rejectReason.trim()}
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setConfirmMode(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={() => void handleReject()}
                className="bg-[#DC2626] font-semibold text-white hover:bg-[#DC2626]/90"
              >
                {saving ? 'Rejecting...' : 'Confirm reject'}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </main>
  );
}

export default function AdminOwnerDetailPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <AdminOwnerDetailContent />
    </RoleGuard>
  );
}
