'use client';

import { Camera, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { type DragEvent, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CarImage } from '@/components/media/CarImage';
import { Button } from '@/components/ui/button';
import {
  deleteVehiclePhotoRequest,
  mapListingApiError,
  uploadVehiclePhotoRequest,
} from '@/lib/api/listings';
import { cn } from '@/lib/utils';
import type {
  ListingStatus,
  ListingsMetaDto,
  OwnerVehicleDto,
  PhotoSlot,
} from '@/types/listings';

const SLOT_META: Array<{ slot: PhotoSlot; title: string; tip: string }> = [
  { slot: 'FRONT', title: 'Front view', tip: 'Daylight, whole car front in frame, no people' },
  { slot: 'REAR', title: 'Rear view', tip: 'Full rear bumper and taillights clearly visible' },
  { slot: 'SIDE', title: 'Side profile', tip: 'Full side length from wheels to roofline' },
  { slot: 'INTERIOR', title: 'Interior cabin', tip: 'Dashboard and front seats in clean daylight' },
];

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

interface SlotUploadState {
  progress: number | null;
  previewUrl: string | null;
  pendingFile: File | null;
  error: string | null;
  busy: boolean;
}

interface PhotoUploaderProps {
  vehicle: OwnerVehicleDto;
  meta: ListingsMetaDto | null;
  onVehicleUpdated: (next: OwnerVehicleDto) => void;
}

function readImageDimensions(file: File): Promise<{ width: number; height: number; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        previewUrl: objectUrl,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read image dimensions. Pick a valid JPEG, PNG, or WebP photo.'));
    };
    img.src = objectUrl;
  });
}

export function PhotoUploader({ vehicle, meta, onVehicleUpdated }: PhotoUploaderProps) {
  const maxBytes = meta?.limits.maxPhotoBytes ?? 5 * 1024 * 1024;
  const minW = meta?.limits.minPhotoWidth ?? 800;
  const minH = meta?.limits.minPhotoHeight ?? 600;
  const maxMbLabel = Math.round(maxBytes / (1024 * 1024));

  const [slotStates, setSlotStates] = useState<Partial<Record<PhotoSlot, SlotUploadState>>>({});
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [dragOverSlot, setDragOverSlot] = useState<PhotoSlot | null>(null);

  const fileInputRefs = useRef<Partial<Record<PhotoSlot, HTMLInputElement | null>>>({});
  const cameraInputRefs = useRef<Partial<Record<PhotoSlot, HTMLInputElement | null>>>({});
  const previewUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const updateSlotState = (slot: PhotoSlot, patch: Partial<SlotUploadState>) => {
    setSlotStates((prev) => {
      const current: SlotUploadState = prev[slot] ?? {
        progress: null,
        previewUrl: null,
        pendingFile: null,
        error: null,
        busy: false,
      };
      return { ...prev, [slot]: { ...current, ...patch } };
    });
  };

  async function processAndUpload(slot: PhotoSlot, file: File) {
    if (!ALLOWED_TYPES.has(file.type)) {
      const msg = 'Use JPEG, PNG, or WebP format (SVG, GIF, or HEIC are not supported).';
      updateSlotState(slot, { error: msg, progress: null, busy: false });
      setLiveAnnouncement(`${slot} photo rejected: ${msg}`);
      return;
    }

    if (file.size > maxBytes) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      const msg = `This photo is ${mb} MB. The limit is ${maxMbLabel} MB.`;
      updateSlotState(slot, { error: msg, progress: null, busy: false });
      setLiveAnnouncement(`${slot} photo rejected: ${msg}`);
      return;
    }

    let dimensions: { width: number; height: number; previewUrl: string };
    try {
      dimensions = await readImageDimensions(file);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to read this image file.';
      updateSlotState(slot, { error: msg, progress: null, busy: false });
      setLiveAnnouncement(`${slot} photo rejected: ${msg}`);
      return;
    }

    if (dimensions.width < minW || dimensions.height < minH) {
      URL.revokeObjectURL(dimensions.previewUrl);
      const msg = `Photo is ${dimensions.width}x${dimensions.height}. Minimum size is ${minW}x${minH} pixels.`;
      updateSlotState(slot, { error: msg, progress: null, busy: false });
      setLiveAnnouncement(`${slot} photo rejected: ${msg}`);
      return;
    }

    previewUrlsRef.current.push(dimensions.previewUrl);
    updateSlotState(slot, {
      previewUrl: dimensions.previewUrl,
      pendingFile: file,
      progress: 0,
      error: null,
      busy: true,
    });
    setLiveAnnouncement(`Uploading ${slot.toLowerCase()} photo...`);

    try {
      const updated = await uploadVehiclePhotoRequest(vehicle.id, slot, file, (pct) => {
        updateSlotState(slot, { progress: pct });
      });
      URL.revokeObjectURL(dimensions.previewUrl);
      updateSlotState(slot, {
        previewUrl: null,
        pendingFile: null,
        progress: null,
        error: null,
        busy: false,
      });
      onVehicleUpdated(updated);
      setLiveAnnouncement(`${slot.toLowerCase()} photo uploaded.`);
    } catch (err) {
      const msg = mapListingApiError(err, 'Photo upload failed. Retry or choose another image.');
      updateSlotState(slot, {
        progress: null,
        error: msg,
        busy: false,
      });
      setLiveAnnouncement(`${slot.toLowerCase()} photo upload failed: ${msg}`);
    }
  }

  async function handleRemove(slot: PhotoSlot, photoId: string) {
    updateSlotState(slot, { busy: true, error: null });
    try {
      const updated = await deleteVehiclePhotoRequest(vehicle.id, photoId);
      updateSlotState(slot, { busy: false, error: null });
      onVehicleUpdated(updated);
      setLiveAnnouncement(`${slot.toLowerCase()} photo removed.`);
    } catch (err) {
      const msg = mapListingApiError(err);
      updateSlotState(slot, { busy: false, error: msg });
      toast.error(msg);
      setLiveAnnouncement(msg);
    }
  }

  function handleDrop(slot: PhotoSlot, event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOverSlot(null);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processAndUpload(slot, file);
    }
  }

  const isLiveListing: ListingStatus = vehicle.listingStatus;

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <p className="text-sm text-[#64748B]">
        Upload four clear photos (JPEG, PNG, or WebP, at least {minW}x{minH} px, under {maxMbLabel}{' '}
        MB each). GPS location data is removed automatically.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        {SLOT_META.map(({ slot, title, tip }) => {
          const uploaded = vehicle.photos.find((p) => p.slot === slot) ?? null;
          const state = slotStates[slot];
          const isBusy = Boolean(state?.busy);
          const previewSrc = state?.previewUrl;

          return (
            <div
              key={slot}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverSlot(slot);
              }}
              onDragLeave={() => setDragOverSlot(null)}
              onDrop={(e) => handleDrop(slot, e)}
              className={cn(
                'flex flex-col justify-between rounded-xl border bg-white p-4 transition-colors',
                dragOverSlot === slot
                  ? 'border-[#00C2B8] bg-[#E6FAF9]/40'
                  : state?.error
                    ? 'border-[#DC2626]/50'
                    : 'border-[#E2E8F0]',
              )}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-heading text-sm font-bold text-[#101D35]">{title}</h3>
                    <p className="text-xs text-[#64748B]">{tip}</p>
                  </div>
                  <span
                    className={cn(
                      'rounded px-2 py-0.5 text-[11px] font-semibold',
                      uploaded
                        ? 'bg-[#E6FAF9] text-[#007A74]'
                        : 'bg-[#F1F5F9] text-[#64748B]',
                    )}
                  >
                    {uploaded ? 'Saved' : 'Required'}
                  </span>
                </div>

                {previewSrc ? (
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#F1F5F9]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewSrc}
                      alt={`${title} upload preview`}
                      className="h-full w-full object-cover opacity-80"
                    />
                  </div>
                ) : (
                  <CarImage
                    photo={uploaded}
                    alt={`${title} car photo`}
                    showPlaceholderBadge={!uploaded}
                  />
                )}

                {state?.progress !== null && state?.progress !== undefined && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-[#101D35]">
                      <span>Uploading...</span>
                      <span>{state.progress}%</span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]"
                      role="progressbar"
                      aria-label={`${title} upload progress`}
                      aria-valuenow={state.progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full bg-[#00C2B8] transition-all duration-150"
                        style={{ width: `${state.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {state?.error && (
                  <p role="alert" className="text-xs font-medium text-[#DC2626]">
                    {state.error}
                  </p>
                )}
              </div>

              <input
                ref={(el) => {
                  fileInputRefs.current[slot] = el;
                }}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label={`Choose ${title} photo file`}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) {
                    void processAndUpload(slot, file);
                  }
                }}
              />

              <input
                ref={(el) => {
                  cameraInputRefs.current[slot] = el;
                }}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="sr-only"
                aria-label={`Take ${title} photo with camera`}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) {
                    void processAndUpload(slot, file);
                  }
                }}
              />

              <div className="mt-4 flex flex-wrap gap-2">
                {state?.error && state.pendingFile && (
                  <Button
                    type="button"
                    variant="brand"
                    disabled={isBusy}
                    onClick={() => void processAndUpload(slot, state.pendingFile!)}
                    className="min-h-[44px] flex-1 gap-1.5 font-bold text-[#101D35]"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Retry upload
                  </Button>
                )}

                <Button
                  type="button"
                  variant={uploaded ? 'outline' : 'brand'}
                  disabled={isBusy}
                  onClick={() => fileInputRefs.current[slot]?.click()}
                  className={cn(
                    'min-h-[44px] flex-1 gap-1.5',
                    uploaded
                      ? 'border-[#CBD5E1] text-[#101D35]'
                      : 'font-bold text-[#101D35]',
                  )}
                >
                  <UploadCloud className="h-4 w-4" aria-hidden="true" />
                  {uploaded ? 'Replace photo' : 'Upload photo'}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  disabled={isBusy}
                  onClick={() => cameraInputRefs.current[slot]?.click()}
                  className="min-h-[44px] border-[#CBD5E1] px-3 text-[#101D35] sm:hidden"
                  aria-label={`Take ${title} with camera`}
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                </Button>

                {uploaded && isLiveListing !== 'LIVE' && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => void handleRemove(slot, uploaded.id)}
                    className="min-h-[44px] border-[#CBD5E1] px-3 text-[#DC2626] hover:bg-red-50"
                    aria-label={`Remove ${title} photo`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
