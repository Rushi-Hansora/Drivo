// Added 2026-12-30 (Ticket KYC-05)
'use client';

import { m } from 'motion/react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { PageHeader } from '@/components/ui/page-header';
import { StatusChip } from '@/components/ui/status-chip';
import { fetchAdminKycListRequest, mapKycApiError } from '@/lib/api/kyc';
import { cn } from '@/lib/utils';
import type { AdminKycListResponse, KycStatus } from '@/types/kyc';

const TABS: ReadonlyArray<{ id: KycStatus; label: string }> = [
    { id: 'PENDING', label: 'Pending' },
    { id: 'CHANGES_REQUESTED', label: 'Changes needed' },
    { id: 'APPROVED', label: 'Approved' },
    { id: 'REJECTED', label: 'Rejected' },
    { id: 'NOT_SUBMITTED', label: 'Drafts' },
];

function AdminKycListContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const rawStatus = searchParams.get('status') as KycStatus | null;
    const activeTab: KycStatus =
        rawStatus && TABS.some((t) => t.id === rawStatus) ? rawStatus : 'PENDING';

    const [page, setPage] = useState(1);
    const [data, setData] = useState<AdminKycListResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadList = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetchAdminKycListRequest({
                status: activeTab,
                page,
                limit: 15,
                skipGlobalLoader: true,
            });
            setData(res);
        } catch (err) {
            setError(mapKycApiError(err, 'Unable to load customer KYC queue.'));
        } finally {
            setLoading(false);
        }
    }, [activeTab, page]);

    useEffect(() => {
        void loadList();
    }, [loadList]);

    const counts = data?.counts ?? {
        NOT_SUBMITTED: 0,
        PENDING: 0,
        CHANGES_REQUESTED: 0,
        APPROVED: 0,
        REJECTED: 0,
    };

    return (
        <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
            <PageHeader
                backHref="/admin"
                backLabel="Back to admin overview"
                title="Customer KYC Review"
                description="Tier-1 driver identity pre-verification. Summary views display masked license numbers only."
                actions={
                    <Button variant="outline" size="sm" onClick={() => void loadList()}>
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        Refresh
                    </Button>
                }
            />

            <div className="flex flex-wrap gap-2">
                {TABS.map((tab) => {
                    const active = tab.id === activeTab;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                                setPage(1);
                                router.replace(`/admin/kyc?status=${tab.id}`, { scroll: false });
                            }}
                            className={cn(
                                'inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors',
                                active
                                    ? 'border-[#101D35] bg-[#101D35] text-white'
                                    : 'border-[#E2E8F0] bg-white text-[#101D35] hover:border-[#00C2B8]',
                            )}
                        >
                            <span>{tab.label}</span>
                            <span
                                className={cn(
                                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                                    active ? 'bg-[#00C2B8] text-[#101D35]' : 'bg-[#F1F5F9] text-[#64748B]',
                                )}
                            >
                                {counts[tab.id] ?? 0}
                            </span>
                        </button>
                    );
                })}
            </div>

            {error && <Alert variant="error">{error}</Alert>}

            {loading ? (
                <div className="flex min-h-[40vh] items-center justify-center">
                    <DrivoLoader />
                </div>
            ) : !data || data.profiles.length === 0 ? (
                <Card>
                    <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                        <ShieldCheck className="h-8 w-8 text-[#007A74]" aria-hidden="true" />
                        <p className="font-semibold text-[#101D35]">No KYC profiles in this queue</p>
                        <p className="text-xs text-[#64748B]">Switch status tabs or check back later.</p>
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-3">
                    {data.profiles.map((item) => (
                        <m.div
                            key={item.id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.18 }}
                        >
                            <Card className="transition-colors hover:border-[#00C2B8]/70">
                                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="font-heading text-sm font-bold text-[#101D35]">
                                                {item.customer.fullName}
                                            </p>
                                            <StatusChip status={item.kycStatus} />
                                            <span
                                                className={cn(
                                                    'rounded border px-2 py-0.5 text-[11px] font-semibold capitalize',
                                                    item.prahariVerdict === 'verified'
                                                        ? 'border-[#00C2B8]/40 bg-[#E6FAF9] text-[#007A74]'
                                                        : item.prahariVerdict === 'flagged'
                                                            ? 'border-[#DC2626]/40 bg-red-50 text-[#DC2626]'
                                                            : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]',
                                                )}
                                            >
                                                Prahari: {item.prahariVerdict}
                                            </span>
                                        </div>
                                        <p className="text-xs text-[#64748B]">
                                            {item.customer.email} • DL: {item.licenseNumberMasked ?? 'Not provided'} •{' '}
                                            {item.documentCount}/4 docs
                                        </p>
                                    </div>
                                    <Link href={`/admin/kyc/${item.id}`}>
                                        <Button variant="brand" size="sm">
                                            Review KYC
                                        </Button>
                                    </Link>
                                </CardContent>
                            </Card>
                        </m.div>
                    ))}

                    {data.pagination.totalPages > 1 && (
                        <div className="flex items-center justify-between pt-2 text-xs text-[#64748B]">
                            <span>
                                Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total}{' '}
                                total)
                            </span>
                            <div className="flex gap-2">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={page <= 1}
                                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                                >
                                    Previous
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={page >= data.pagination.totalPages}
                                    onClick={() => setPage((p) => p + 1)}
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </main>
    );
}

export default function AdminKycPage() {
    return (
        <RoleGuard allowedRoles={['ADMIN']}>
            <Suspense
                fallback={
                    <div className="flex min-h-[50vh] items-center justify-center">
                        <DrivoLoader />
                    </div>
                }
            >
                <AdminKycListContent />
            </Suspense>
        </RoleGuard>
    );
}