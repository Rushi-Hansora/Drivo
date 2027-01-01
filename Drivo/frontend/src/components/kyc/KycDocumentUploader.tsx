// Added 2026-12-30 (Ticket KYC-05)
'use client';

import { Camera, CheckCircle2, RefreshCw, Trash2, UploadCloud, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    deleteCustomerKycDocRequest,
    fetchCustomerKycDocUrlRequest,
    mapKycApiError,
    resolveKycDocumentUrl,
    uploadCustomerKycDocRequest,
} from '@/lib/api/kyc';
import { cn } from '@/lib/utils';
import type { KycDocumentMeta, KycDocumentSlot } from '@/types/kyc';

interface KycDocumentUploaderProps {
    slot: KycDocumentSlot;
    title: string;
    hint: string;
    doc: KycDocumentMeta | null;
    flagged?: boolean;
    disabled?: boolean;
    allowCamera?: boolean;
    onUploaded: (doc: KycDocumentMeta, demotedFromApproved: boolean) => void;
    onDeleted: (slot: KycDocumentSlot) => void;
}

export function KycDocumentUploader({
    slot,
    title,
    hint,
    doc,
    flagged = false,
    disabled = false,
    allowCamera = false,
    onUploaded,
    onDeleted,
}: KycDocumentUploaderProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [cameraOpen, setCameraOpen] = useState(false);

    const stopCamera = useCallback(() => {
        if (streamRef.current) {
            for (const track of streamRef.current.getTracks()) {
                track.stop();
            }
            streamRef.current = null;
        }
        setCameraOpen(false);
    }, []);

    useEffect(() => stopCamera, [stopCamera]);

    useEffect(() => {
        if (!doc) {
            setPreviewUrl(null);
            return;
        }
        let cancelled = false;
        setLoadingPreview(true);
        void fetchCustomerKycDocUrlRequest(slot)
            .then((res) => {
                if (!cancelled) {
                    setPreviewUrl(resolveKycDocumentUrl(res.url));
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setPreviewUrl(doc.blurDataUrl);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoadingPreview(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [doc, slot]);

    async function handleFileUpload(file: File) {
        setError(null);
        setUploading(true);
        setProgress(0);
        try {
            const res = await uploadCustomerKycDocRequest(slot, file, (pct) => setProgress(pct));
            onUploaded(res.document, res.demotedFromApproved);
        } catch (err) {
            setError(mapKycApiError(err, 'Failed to upload document.'));
        } finally {
            setUploading(false);
            setProgress(0);
            if (inputRef.current) {
                inputRef.current.value = '';
            }
        }
    }

    async function handleDelete() {
        if (!doc || deleting || disabled) return;
        setError(null);
        setDeleting(true);
        try {
            await deleteCustomerKycDocRequest(slot);
            setPreviewUrl(null);
            onDeleted(slot);
        } catch (err) {
            setError(mapKycApiError(err, 'Failed to remove document.'));
        } finally {
            setDeleting(false);
        }
    }

    async function openCamera() {
        setError(null);
        if (!navigator.mediaDevices?.getUserMedia) {
            setError('Camera access is not supported in this browser. Upload a photo instead.');
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 960 } },
                audio: false,
            });
            streamRef.current = stream;
            setCameraOpen(true);
            requestAnimationFrame(() => {
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    void videoRef.current.play();
                }
            });
        } catch {
            setError('Camera permission denied. Please choose an image file instead.');
        }
    }

    function captureSelfie() {
        const video = videoRef.current;
        if (!video || !video.videoWidth || !video.videoHeight) return;

        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        stopCamera();
        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    setError('Could not capture photo. Try again.');
                    return;
                }
                const file = new File([blob], 'live-selfie.webp', { type: blob.type || 'image/jpeg' });
                void handleFileUpload(file);
            },
            'image/jpeg',
            0.92,
        );
    }

    return (
        <div
            className={cn(
                'rounded-xl border bg-white p-4 transition-colors',
                flagged ? 'border-[#DC2626] ring-1 ring-[#DC2626]/20' : 'border-[#E2E8F0]',
            )}
        >
            <div className="flex items-start justify-between gap-2">
                <div>
                    <p className="text-sm font-semibold text-[#101D35]">{title}</p>
                    <p className="mt-0.5 text-xs text-[#64748B]">{hint}</p>
                </div>
                {doc && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#00C2B8]/40 bg-[#E6FAF9] px-2 py-0.5 text-[11px] font-semibold text-[#007A74]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Ready
                    </span>
                )}
            </div>

            {flagged && (
                <p className="mt-2 rounded-md bg-red-50 px-2.5 py-1.5 text-xs font-medium text-[#B91C1C]">
                    Admin requested a clearer replacement for this slot.
                </p>
            )}

            {cameraOpen ? (
                <div className="mt-3 space-y-2.5">
                    <video
                        ref={videoRef}
                        playsInline
                        muted
                        className="aspect-square w-full max-w-xs rounded-lg border border-[#E2E8F0] bg-[#101D35] object-cover"
                    />
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="brand" size="sm" onClick={captureSelfie}>
                            <Camera className="h-4 w-4" aria-hidden="true" />
                            Capture Selfie
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={stopCamera}>
                            <X className="h-4 w-4" aria-hidden="true" />
                            Cancel
                        </Button>
                    </div>
                </div>
            ) : doc ? (
                <div className="mt-3 space-y-3">
                    <div className="relative overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
                        {/* Private short-lived signed KYC previews intentionally bypass Next.js image optimizer caching. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={previewUrl ?? doc.blurDataUrl}
                            alt={`${title} private preview`}
                            referrerPolicy="no-referrer"
                            className={cn(
                                'h-40 w-full object-contain transition-opacity',
                                loadingPreview ? 'opacity-60' : 'opacity-100',
                            )}
                        />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                        <span>
                            {doc.width}×{doc.height} px • Sharpness {Math.round(doc.blurVariance)}
                        </span>
                        {!disabled && (
                            <div className="flex gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={uploading || deleting}
                                    onClick={() => inputRef.current?.click()}
                                >
                                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                                    Replace
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    disabled={uploading || deleting}
                                    onClick={() => void handleDelete()}
                                    className="text-[#B91C1C] hover:bg-red-50 hover:text-[#991B1B]"
                                >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    Remove
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="mt-3 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-6 text-center">
                    <UploadCloud className="h-6 w-6 text-[#007A74]" aria-hidden="true" />
                    <p className="mt-2 text-xs font-medium text-[#101D35]">
                        JPEG, PNG, or WebP • max 5 MB • EXIF stripped automatically
                    </p>
                    <div className="mt-3 flex flex-wrap justify-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={disabled || uploading}
                            onClick={() => inputRef.current?.click()}
                        >
                            Choose File
                        </Button>
                        {allowCamera && (
                            <Button
                                type="button"
                                variant="brand"
                                size="sm"
                                disabled={disabled || uploading}
                                onClick={() => void openCamera()}
                            >
                                <Camera className="h-4 w-4" aria-hidden="true" />
                                Use Camera
                            </Button>
                        )}
                    </div>
                </div>
            )}

            {uploading && (
                <div className="mt-3 space-y-1">
                    <div className="flex justify-between text-[11px] font-medium text-[#101D35]">
                        <span>Uploading &amp; running quality checks...</span>
                        <span>{progress}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                        <div
                            className="h-full rounded-full bg-[#00C2B8] transition-all duration-150"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                </div>
            )}

            {error && (
                <p role="alert" className="mt-2 text-xs font-medium text-[#DC2626]">
                    {error}
                </p>
            )}

            <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={disabled || uploading}
                className="sr-only"
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                        void handleFileUpload(file);
                    }
                }}
            />
        </div>
    );
}