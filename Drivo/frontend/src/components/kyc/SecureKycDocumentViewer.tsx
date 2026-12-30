// Added 2026-12-30 (Ticket KYC-05)
'use client';

import { RefreshCw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { resolveKycDocumentUrl } from '@/lib/api/kyc';
import { cn } from '@/lib/utils';
import type { KycDocumentSlot, SignedKycDocument } from '@/types/kyc';

const SLOT_LABELS: Record<KycDocumentSlot, string> = {
    LICENSE_FRONT: 'DL Front',
    LICENSE_BACK: 'DL Back',
    SECONDARY_ID: 'Secondary ID',
    SELFIE: 'Live Selfie',
};

interface SecureKycDocumentViewerProps {
    documents: SignedKycDocument[];
    expiresInSeconds: number;
    refreshing?: boolean;
    onRefresh: () => Promise<void> | void;
}

export function SecureKycDocumentViewer({
    documents,
    expiresInSeconds,
    refreshing = false,
    onRefresh,
}: SecureKycDocumentViewerProps) {
    const [selectedSlot, setSelectedSlot] = useState<KycDocumentSlot>(
        documents[0]?.slot ?? 'LICENSE_FRONT',
    );
    const [zoom, setZoom] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [secondsLeft, setSecondsLeft] = useState(expiresInSeconds);

    useEffect(() => {
        setSecondsLeft(expiresInSeconds);
    }, [documents, expiresInSeconds]);

    useEffect(() => {
        if (secondsLeft <= 0) return;
        const id = setInterval(() => {
            setSecondsLeft((prev) => Math.max(0, prev - 1));
        }, 1000);
        return () => clearInterval(id);
    }, [secondsLeft]);

    useEffect(() => {
        if (documents.length > 0 && !documents.some((d) => d.slot === selectedSlot)) {
            setSelectedSlot(documents[0].slot);
        }
    }, [documents, selectedSlot]);

    if (documents.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-sm text-[#64748B]">
                No private documents uploaded yet.
            </div>
        );
    }

    const activeDoc = documents.find((d) => d.slot === selectedSlot) ?? documents[0];
    const expired = secondsLeft <= 0;

    return (
        <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                    {documents.map((doc) => (
                        <Button
                            key={doc.slot}
                            type="button"
                            size="sm"
                            variant={doc.slot === activeDoc.slot ? 'default' : 'outline'}
                            onClick={() => {
                                setSelectedSlot(doc.slot);
                                setZoom(1);
                                setRotation(0);
                            }}
                        >
                            {SLOT_LABELS[doc.slot]}
                        </Button>
                    ))}
                </div>
                <span
                    className={cn(
                        'text-xs font-semibold tabular-nums',
                        expired ? 'text-[#DC2626]' : secondsLeft < 25 ? 'text-[#92400E]' : 'text-[#64748B]',
                    )}
                >
                    {expired ? 'Link expired' : `Signed URL: ${secondsLeft}s`}
                </span>
            </div>

            <div className="relative flex h-80 items-center justify-center overflow-auto rounded-lg border border-[#E2E8F0] bg-[#101D35]/5 p-2">
                {expired ? (
                    <div className="space-y-2 text-center">
                        <p className="text-sm font-semibold text-[#101D35]">Private link expired</p>
                        <Button type="button" size="sm" variant="brand" onClick={() => void onRefresh()}>
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            Refresh signed links
                        </Button>
                    </div>
                ) : (
                    /* Signed private KYC assets intentionally bypass Next.js image optimizer caching. */
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                        src={resolveKycDocumentUrl(activeDoc.url)}
                        alt={`${SLOT_LABELS[activeDoc.slot]} verification image`}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain transition-transform duration-150"
                        style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
                    />
                )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                <span>
                    {activeDoc.width}×{activeDoc.height} px • Sharpness {Math.round(activeDoc.blurVariance)} •
                    Glare {(activeDoc.glareRatio * 100).toFixed(1)}%
                </span>
                <div className="flex flex-wrap gap-1.5">
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                        aria-label="Zoom out"
                    >
                        <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                        aria-label="Zoom in"
                    >
                        <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setRotation((r) => (r + 90) % 360)}
                        aria-label="Rotate 90 degrees"
                    >
                        <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={refreshing}
                        onClick={() => void onRefresh()}
                    >
                        <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} aria-hidden="true" />
                        Refresh
                    </Button>
                </div>
            </div>
        </div>
    );
}