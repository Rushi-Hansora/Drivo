// Added 2026-12-30 (Ticket KYC-05)
'use client';

import { AlertTriangle, CheckCircle2, HelpCircle, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { PrahariClaimStatus, PrahariKycReport, PrahariVerdict } from '@/types/kyc';

const VERDICT_META: Record<PrahariVerdict | string, { label: string; classes: string }> = {
    verified: {
        label: 'All OCR claims matched',
        classes: 'border-[#00C2B8]/40 bg-[#E6FAF9] text-[#007A74]',
    },
    partial: {
        label: 'Partial match — review remaining fields',
        classes: 'border-amber-300 bg-amber-50 text-[#92400E]',
    },
    flagged: {
        label: 'Mismatch detected — inspect carefully',
        classes: 'border-[#DC2626]/40 bg-red-50 text-[#DC2626]',
    },
    unverified: {
        label: 'Manual review required',
        classes: 'border-[#CBD5E1] bg-[#F1F5F9] text-[#475569]',
    },
};

function ClaimIcon({ status }: { status: PrahariClaimStatus }) {
    if (status === 'verified') {
        return <CheckCircle2 className="h-4 w-4 shrink-0 text-[#007A74]" aria-hidden="true" />;
    }
    if (status === 'mismatch') {
        return <AlertTriangle className="h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />;
    }
    return <HelpCircle className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />;
}

export function PrahariClaimCard({ report }: { report: PrahariKycReport | null }) {
    if (!report) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base text-[#101D35]">
                        <ShieldCheck className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                        Prahari OCR Pre-Screen
                    </CardTitle>
                    <CardDescription>No automated OCR report recorded for this profile yet.</CardDescription>
                </CardHeader>
            </Card>
        );
    }

    const verdictStyle = VERDICT_META[report.verdict] ?? VERDICT_META.unverified;

    return (
        <Card>
            <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-base text-[#101D35]">
                        <ShieldCheck className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                        Prahari OCR Pre-Screen
                    </CardTitle>
                    <span
                        className={cn(
                            'rounded-md border px-2.5 py-1 text-xs font-semibold',
                            verdictStyle.classes,
                        )}
                    >
                        {verdictStyle.label}
                    </span>
                </div>
                <CardDescription>
                    {report.ocrAvailable
                        ? `Offline OCR confidence: ${report.ocrConfidence}% • ${report.durationMs} ms`
                        : `OCR unavailable (${report.notes ?? 'fallback'}). Manual verification required.`}
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
                {report.claims.map((claim) => (
                    <div
                        key={claim.id}
                        className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                    >
                        <div className="flex items-start gap-2">
                            <ClaimIcon status={claim.status} />
                            <div>
                                <p className="font-semibold text-[#101D35]">{claim.label}</p>
                                <p className="text-[#64748B]">Expected: {claim.expectedMasked}</p>
                                {claim.detectedValue && (
                                    <p className="text-[#101D35]">Detected: {claim.detectedValue}</p>
                                )}
                            </div>
                        </div>
                        <span
                            className={cn(
                                'rounded px-2 py-0.5 text-[11px] font-semibold capitalize',
                                claim.status === 'verified'
                                    ? 'bg-[#E6FAF9] text-[#007A74]'
                                    : claim.status === 'mismatch'
                                        ? 'bg-red-50 text-[#DC2626]'
                                        : 'bg-[#E2E8F0] text-[#475569]',
                            )}
                        >
                            {claim.status}
                        </span>
                    </div>
                ))}
            </CardContent>
        </Card>
    );
}