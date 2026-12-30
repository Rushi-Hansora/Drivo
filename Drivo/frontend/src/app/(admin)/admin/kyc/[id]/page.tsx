// Added 2026-12-30 (Ticket KYC-05)
'use client';

import { CheckCircle2, PencilLine, XCircle } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { PrahariClaimCard } from '@/components/kyc/PrahariClaimCard';
import { SecureKycDocumentViewer } from '@/components/kyc/SecureKycDocumentViewer';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { PageHeader } from '@/components/ui/page-header';
import { StatusChip } from '@/components/ui/status-chip';
import {
    approveAdminKycRequest,
    fetchAdminKycDetailRequest,
    fetchAdminKycSignedDocsRequest,
    mapKycApiError,
    rejectAdminKycRequest,
    requestAdminKycChangesRequest,
} from '@/lib/api/kyc';
import type {
    AdminKycDetailResponse,
    KycFlaggableField,
    SignedKycDocumentsResponse,
} from '@/types/kyc';

const FLAGGABLE_FIELDS: ReadonlyArray<{ id: KycFlaggableField; label: string }> = [
    { id: 'fullNameOnLicense', label: 'Full Name' },
    { id: 'dateOfBirth', label: 'Date of Birth' },
    { id: 'addressLine', label: 'Address' },
    { id: 'licenseNumber', label: 'License Number' },
    { id: 'licenseExpiry', label: 'License Expiry' },
    { id: 'secondaryIdLast4', label: 'Secondary ID Last 4' },
    { id: 'licenseFront', label: 'DL Front Photo' },
    { id: 'licenseBack', label: 'DL Back Photo' },
    { id: 'secondaryId', label: 'Secondary ID Photo' },
    { id: 'selfie', label: 'Live Selfie' },
];

function AdminKycDetailContent() {
    const { id: profileId } = useParams<{ id: string }>();

    const [detail, setDetail] = useState<AdminKycDetailResponse | null>(null);
    const [signedDocs, setSignedDocs] = useState<SignedKycDocumentsResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshingDocs, setRefreshingDocs] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [saving, setSaving] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);
    const [actionSuccess, setActionSuccess] = useState<string | null>(null);

    const [confirmMode, setConfirmMode] = useState<'approve' | 'reject' | null>(null);
    const [flaggedFields, setFlaggedFields] = useState<KycFlaggableField[]>([]);
    const [changeMessage, setChangeMessage] = useState('');
    const [rejectReason, setRejectReason] = useState('');

    const loadSignedDocs = useCallback(async () => {
        setRefreshingDocs(true);
        try {
            const docs = await fetchAdminKycSignedDocsRequest(profileId);
            setSignedDocs(docs);
        } catch (err) {
            setActionError(mapKycApiError(err, 'Unable to load private KYC documents.'));
        } finally {
            setRefreshingDocs(false);
        }
    }, [profileId]);

    const loadDetail = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetchAdminKycDetailRequest(profileId, { skipGlobalLoader: true });
            setDetail(res);
            await loadSignedDocs();
        } catch (err) {
            setError(mapKycApiError(err, 'Unable to load KYC profile detail.'));
        } finally {
            setLoading(false);
        }
    }, [profileId, loadSignedDocs]);

    useEffect(() => {
        void loadDetail();
    }, [loadDetail]);

    function toggleField(field: KycFlaggableField) {
        setFlaggedFields((prev) =>
            prev.includes(field) ? prev.filter((item) => item !== field) : [...prev, field],
        );
    }

    async function handleApprove() {
        if (!detail || saving) return;
        setSaving(true);
        setActionError(null);
        setActionSuccess(null);
        try {
            const updated = await approveAdminKycRequest(detail.profile.id, detail.profile.version);
            setDetail(updated);
            setConfirmMode(null);
            setActionSuccess('Customer KYC approved and confirmation email sent.');
        } catch (err) {
            setActionError(mapKycApiError(err, 'Unable to approve KYC.'));
            setConfirmMode(null);
        } finally {
            setSaving(false);
        }
    }

    async function handleRequestChanges() {
        if (!detail || saving) return;
        if (flaggedFields.length === 0 || changeMessage.trim().length < 10) {
            setActionError('Select at least one flagged field and enter a clear message (10+ chars).');
            return;
        }
        setSaving(true);
        setActionError(null);
        setActionSuccess(null);
        try {
            const updated = await requestAdminKycChangesRequest(detail.profile.id, {
                version: detail.profile.version,
                message: changeMessage.trim(),
                flaggedFields,
            });
            setDetail(updated);
            setFlaggedFields([]);
            setChangeMessage('');
            setActionSuccess('Change request sent to customer.');
        } catch (err) {
            setActionError(mapKycApiError(err, 'Unable to send change request.'));
        } finally {
            setSaving(false);
        }
    }

    async function handleReject() {
        if (!detail || saving) return;
        if (rejectReason.trim().length < 10) {
            setActionError('Provide a rejection reason (at least 10 characters).');
            setConfirmMode(null);
            return;
        }
        setSaving(true);
        setActionError(null);
        setActionSuccess(null);
        try {
            const updated = await rejectAdminKycRequest(detail.profile.id, {
                version: detail.profile.version,
                reason: rejectReason.trim(),
            });
            setDetail(updated);
            setRejectReason('');
            setConfirmMode(null);
            setActionSuccess('Customer KYC rejected and notification email sent.');
        } catch (err) {
            setActionError(mapKycApiError(err, 'Unable to reject KYC.'));
            setConfirmMode(null);
        } finally {
            setSaving(false);
        }
    }

    if (loading) {
        return (
            <div className="flex min-h-[50vh] items-center justify-center">
                <DrivoLoader />
            </div>
        );
    }

    if (error || !detail) {
        return (
            <main className="mx-auto max-w-5xl space-y-4 px-4 py-8">
                <Alert variant="error">{error ?? 'KYC profile not found.'}</Alert>
            </main>
        );
    }

    const p = detail.profile;
    const canReviewPending = p.kycStatus === 'PENDING';
    const canReject = p.kycStatus === 'PENDING' || p.kycStatus === 'CHANGES_REQUESTED';

    return (
        <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
            <PageHeader
                backHref="/admin/kyc"
                backLabel="Back to KYC queue"
                title={p.customer.fullName}
                description={`${p.customer.email} • Version v${p.version}`}
                badge={<StatusChip status={p.kycStatus} />}
            />

            {actionSuccess && <Alert variant="success">{actionSuccess}</Alert>}
            {actionError && <Alert variant="error">{actionError}</Alert>}

            <div className="grid gap-6 lg:grid-cols-5">
                <div className="space-y-5 lg:col-span-3">
                    <SecureKycDocumentViewer
                        documents={signedDocs?.documents ?? []}
                        expiresInSeconds={signedDocs?.expiresInSeconds ?? 120}
                        refreshing={refreshingDocs}
                        onRefresh={loadSignedDocs}
                    />

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base text-[#101D35]">Applicant Details</CardTitle>
                            <CardDescription>Read-only snapshot submitted by the customer.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
                            <div>
                                <p className="text-xs text-[#64748B]">Name on license</p>
                                <p className="font-semibold text-[#101D35]">{p.fullNameOnLicense ?? '—'}</p>
                            </div>
                            <div>
                                <p className="text-xs text-[#64748B]">Date of birth</p>
                                <p className="font-semibold text-[#101D35]">{p.dateOfBirth?.slice(0, 10) ?? '—'}</p>
                            </div>
                            <div>
                                <p className="text-xs text-[#64748B]">Driving license</p>
                                <p className="font-semibold text-[#101D35]">
                                    {p.licenseNumber ?? p.licenseNumberMasked ?? '—'}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-[#64748B]">Class / Expiry</p>
                                <p className="font-semibold text-[#101D35]">
                                    {p.licenseVehicleClass ?? '—'} • {p.licenseExpiry?.slice(0, 10) ?? '—'}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-[#64748B]">Secondary ID (masked)</p>
                                <p className="font-semibold text-[#101D35]">
                                    {p.secondaryIdType ?? '—'} ••••{p.secondaryIdLast4 ?? '----'}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-[#64748B]">Emergency contact</p>
                                <p className="font-semibold text-[#101D35]">
                                    {p.emergencyContactName ?? '—'} ({p.emergencyContactRel ?? '—'})
                                </p>
                            </div>
                            <div className="sm:col-span-2">
                                <p className="text-xs text-[#64748B]">Address</p>
                                <p className="font-semibold text-[#101D35]">
                                    {[p.addressLine, p.city, p.state, p.postalCode].filter(Boolean).join(', ') || '—'}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="space-y-5 lg:col-span-2">
                    <PrahariClaimCard report={p.prahariReport} />

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base text-[#101D35]">Tier-1 Admin Decision</CardTitle>
                            <CardDescription>All decisions are version-locked and audit logged.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {canReviewPending && (
                                <Button
                                    type="button"
                                    variant="brand"
                                    className="w-full"
                                    disabled={saving}
                                    onClick={() => setConfirmMode('approve')}
                                >
                                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                    Approve KYC
                                </Button>
                            )}

                            {canReviewPending && (
                                <div className="space-y-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                                    <p className="text-xs font-semibold text-[#101D35]">
                                        Request changes (flag exact fields)
                                    </p>
                                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                                        {FLAGGABLE_FIELDS.map((field) => (
                                            <label key={field.id} className="flex items-center gap-1.5 text-[#101D35]">
                                                <input
                                                    type="checkbox"
                                                    checked={flaggedFields.includes(field.id)}
                                                    onChange={() => toggleField(field.id)}
                                                    className="accent-[#007A74]"
                                                />
                                                {field.label}
                                            </label>
                                        ))}
                                    </div>
                                    <textarea
                                        rows={3}
                                        value={changeMessage}
                                        onChange={(e) => setChangeMessage(e.target.value)}
                                        placeholder="Explain clearly what needs updating (min 10 chars)..."
                                        className="w-full rounded-md border border-[#CBD5E1] bg-white p-2 text-xs text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="w-full"
                                        disabled={saving}
                                        onClick={() => void handleRequestChanges()}
                                    >
                                        <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                                        Send Change Request
                                    </Button>
                                </div>
                            )}

                            {canReject && (
                                <div className="space-y-2 rounded-lg border border-red-200 bg-red-50/50 p-3">
                                    <textarea
                                        rows={2}
                                        value={rejectReason}
                                        onChange={(e) => setRejectReason(e.target.value)}
                                        placeholder="Rejection reason (min 10 chars)..."
                                        className="w-full rounded-md border border-red-200 bg-white p-2 text-xs text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
                                    />
                                    <Button
                                        type="button"
                                        variant="default"
                                        size="sm"
                                        className="w-full bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                                        disabled={saving}
                                        onClick={() => setConfirmMode('reject')}
                                    >
                                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                        Reject KYC
                                    </Button>
                                </div>
                            )}

                            {!canReviewPending && !canReject && (
                                <p className="text-xs text-[#64748B]">
                                    No pending decision actions available for status {p.kycStatus}.
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base text-[#101D35]">Review Timeline</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2.5 text-xs">
                            {p.reviewEvents.length === 0 ? (
                                <p className="text-[#64748B]">No review events recorded yet.</p>
                            ) : (
                                p.reviewEvents.map((ev) => (
                                    <div key={ev.id} className="rounded-lg border border-[#E2E8F0] p-2.5">
                                        <p className="font-semibold text-[#101D35]">{ev.action}</p>
                                        {ev.message && <p className="mt-0.5 text-[#64748B]">{ev.message}</p>}
                                        <p className="mt-1 text-[11px] text-[#64748B]">
                                            {ev.actor?.fullName ?? 'System'} • {new Date(ev.createdAt).toLocaleString()}
                                        </p>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            <ConfirmDialog
                open={confirmMode === 'approve'}
                onOpenChange={(open) => !open && setConfirmMode(null)}
                title="Approve customer KYC?"
                description="This marks the customer verified for vehicle bookings and sends a confirmation email."
                confirmLabel="Confirm Approval"
                busy={saving}
                onConfirm={handleApprove}
            />

            <ConfirmDialog
                open={confirmMode === 'reject'}
                onOpenChange={(open) => !open && setConfirmMode(null)}
                title="Reject customer KYC?"
                description="The customer will receive your rejection reason by email and must resubmit to book."
                confirmLabel="Confirm Rejection"
                destructive
                busy={saving}
                onConfirm={handleReject}
            />
        </main>
    );
}

export default function AdminKycDetailPage() {
    return (
        <RoleGuard allowedRoles={['ADMIN']}>
            <AdminKycDetailContent />
        </RoleGuard>
    );
}