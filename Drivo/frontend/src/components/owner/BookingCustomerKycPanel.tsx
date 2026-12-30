// Added 2026-12-30 (Ticket KYC-05)
'use client';

import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { SecureKycDocumentViewer } from '@/components/kyc/SecureKycDocumentViewer';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { StatusChip } from '@/components/ui/status-chip';
import {
    fetchOwnerBookingKycRequest,
    mapKycApiError,
    verifyOwnerBookingKycRequest,
} from '@/lib/api/kyc';
import type { OwnerBookingKycResponse } from '@/types/kyc';

export function BookingCustomerKycPanel({ bookingId }: { bookingId: string }) {
    const [data, setData] = useState<OwnerBookingKycResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);
    const [actionMessage, setActionMessage] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    const loadHandover = useCallback(
        async (silent = false) => {
            if (silent) setRefreshing(true);
            else setLoading(true);
            setError(null);
            try {
                const res = await fetchOwnerBookingKycRequest(bookingId);
                setData(res);
            } catch (err) {
                setError(mapKycApiError(err, 'Unable to load booking KYC details.'));
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [bookingId],
    );

    useEffect(() => {
        void loadHandover(false);
    }, [loadHandover]);

    async function submitDecision(decision: 'VERIFIED' | 'FLAGGED') {
        if (decision === 'FLAGGED' && notes.trim().length < 10) {
            setActionError('Provide at least 10 characters describing the mismatch before flagging.');
            return;
        }
        setSaving(true);
        setActionError(null);
        setActionMessage(null);
        try {
            const res = await verifyOwnerBookingKycRequest(bookingId, {
                decision,
                ...(notes.trim() ? { notes: notes.trim() } : {}),
            });
            setData((prev) =>
                prev
                    ? {
                        ...prev,
                        booking: {
                            ...prev.booking,
                            ownerKycStatus: res.ownerKycStatus,
                            ownerKycVerifiedAt: res.ownerKycVerifiedAt,
                            ownerKycNotes: res.ownerKycNotes,
                        },
                    }
                    : prev,
            );
            setActionMessage(
                decision === 'VERIFIED'
                    ? 'Handover KYC verified. Keys cleared for pickup.'
                    : 'Mismatch flagged and escalated to Admin immediately.',
            );
        } catch (err) {
            setActionError(mapKycApiError(err, 'Could not submit handover check.'));
        } finally {
            setSaving(false);
        }
    }

    if (loading) {
        return (
            <div className="flex min-h-[30vh] items-center justify-center">
                <DrivoLoader />
            </div>
        );
    }

    if (error || !data) {
        return <Alert variant="error">{error ?? 'Booking KYC data unavailable.'}</Alert>;
    }

    const canDecide = data.booking.ownerKycStatus === 'PENDING_CHECK';
    const eligible = data.kyc?.kycStatus === 'APPROVED' && data.kyc.expiryCoversBooking;

    return (
        <div className="space-y-5">
            {actionMessage && <Alert variant="success">{actionMessage}</Alert>}
            {actionError && <Alert variant="error">{actionError}</Alert>}

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                    <div>
                        <CardTitle className="flex items-center gap-2 text-base text-[#101D35]">
                            <ShieldCheck className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                            Booking {data.booking.bookingCode} — Handover KYC Check
                        </CardTitle>
                        <CardDescription>
                            Customer: {data.customer.fullName} • {data.booking.vehicle.make}{' '}
                            {data.booking.vehicle.model} ({data.booking.vehicle.licensePlate ?? 'No plate'})
                        </CardDescription>
                    </div>
                    <StatusChip status={data.booking.ownerKycStatus} />
                </CardHeader>
                <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
                    <div>
                        <p className="text-xs text-[#64748B]">Tier-1 Admin Status</p>
                        <div className="mt-1">
                            <StatusChip status={data.kyc?.kycStatus ?? 'NOT_SUBMITTED'} />
                        </div>
                    </div>
                    <div>
                        <p className="text-xs text-[#64748B]">Masked License</p>
                        <p className="mt-1 font-semibold text-[#101D35]">
                            {data.kyc?.licenseNumberMasked ?? '—'}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs text-[#64748B]">Validity vs Return Date</p>
                        <p
                            className={
                                data.kyc?.expiryCoversBooking
                                    ? 'mt-1 font-semibold text-[#007A74]'
                                    : 'mt-1 font-semibold text-[#DC2626]'
                            }
                        >
                            {data.kyc?.expiryCoversBooking
                                ? `Valid through ${data.kyc.licenseExpiry?.slice(0, 10)}`
                                : 'Expired or missing'}
                        </p>
                    </div>
                </CardContent>
            </Card>

            <SecureKycDocumentViewer
                documents={data.documents}
                expiresInSeconds={data.expiresInSeconds}
                refreshing={refreshing}
                onRefresh={() => loadHandover(true)}
            />

            {canDecide && (
                <Card>
                    <CardContent className="space-y-3 pt-5">
                        <textarea
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Optional pickup note (required min 10 chars when flagging mismatch)..."
                            className="w-full rounded-md border border-[#CBD5E1] bg-white p-2.5 text-sm text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                        />
                        <div className="flex flex-wrap gap-2.5">
                            <Button
                                type="button"
                                variant="brand"
                                disabled={saving || !eligible}
                                onClick={() => void submitDecision('VERIFIED')}
                            >
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                Verify &amp; Allow Handover
                            </Button>
                            <Button
                                type="button"
                                variant="default"
                                className="bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                                disabled={saving}
                                onClick={() => void submitDecision('FLAGGED')}
                            >
                                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                                Flag Mismatch to Admin
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}