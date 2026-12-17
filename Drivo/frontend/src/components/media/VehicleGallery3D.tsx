'use client';

import { ChevronLeft, ChevronRight, Expand, X, ZoomIn } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CarImage } from '@/components/media/CarImage';
import { Button } from '@/components/ui/button';
import { DepthCard } from '@/components/ui/DepthCard';
import { cn } from '@/lib/utils';
import type { PhotoSlot, VehiclePhotoDto } from '@/types/listings';

const ORDERED_SLOTS: PhotoSlot[] = ['FRONT', 'SIDE', 'REAR', 'INTERIOR'];

interface VehicleGallery3DProps {
  photos: VehiclePhotoDto[];
  vehicleTitle: string;
}

/**
 * Layer C 3D-depth 4-photo vehicle gallery with CSS perspective tilt, smooth crossfade,
 * keyboard thumbnail navigation, and accessible zoom lightbox.
 * Note: Future 24-36 frame 360-degree spin mode can plug in as an alternate stage tab here.
 */
export function VehicleGallery3D({ photos, vehicleTitle }: VehicleGallery3DProps) {
  const orderedPhotos: Array<{ slot: PhotoSlot; photo: VehiclePhotoDto | null }> =
    ORDERED_SLOTS.map((slot) => ({
      slot,
      photo: photos.find((p) => p.slot === slot) ?? null,
    }));

  const firstRealIndex = Math.max(
    0,
    orderedPhotos.findIndex((item) => item.photo !== null),
  );

  const [activeIndex, setActiveIndex] = useState(firstRealIndex);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (!lightboxOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxOpen(false);
      } else if (event.key === 'ArrowRight') {
        setActiveIndex((idx) => (idx + 1) % orderedPhotos.length);
      } else if (event.key === 'ArrowLeft') {
        setActiveIndex((idx) => (idx - 1 + orderedPhotos.length) % orderedPhotos.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, orderedPhotos.length]);

  const activeItem = orderedPhotos[activeIndex] ?? orderedPhotos[0]!;

  return (
    <div className="space-y-3">
      <DepthCard maxTiltDeg={2.2}>
        <div className="group relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]">
          {/* Crossfade stack across the 4 fixed slots */}
          <div className="relative aspect-[16/10] w-full">
            {orderedPhotos.map((entry, idx) => (
              <div
                key={entry.slot}
                aria-hidden={idx !== activeIndex}
                className={cn(
                  'absolute inset-0 transition-opacity duration-200',
                  idx === activeIndex ? 'z-10 opacity-100' : 'pointer-events-none z-0 opacity-0',
                )}
              >
                <CarImage
                  photo={entry.photo}
                  priority={idx === firstRealIndex}
                  alt={`${vehicleTitle} ${entry.slot.toLowerCase()} view`}
                  sizes="(max-width: 768px) 100vw, 66vw"
                  showPlaceholderBadge={!entry.photo}
                />
              </div>
            ))}
          </div>

          <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-center justify-between">
            <span className="rounded-full border border-[#101D35]/15 bg-white/92 px-3 py-1 text-xs font-bold text-[#101D35]">
              {activeItem.slot}
            </span>
            {activeItem.photo && (
              <button
                type="button"
                onClick={() => {
                  setZoomed(false);
                  setLightboxOpen(true);
                }}
                aria-label="Open full-screen photo lightbox"
                className="pointer-events-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#101D35]/15 bg-white/92 px-3.5 text-xs font-bold text-[#101D35] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                <Expand className="h-3.5 w-3.5" aria-hidden="true" />
                Enlarge
              </button>
            )}
          </div>

          <div className="pointer-events-none absolute inset-y-0 left-2 right-2 z-20 flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                setActiveIndex((idx) => (idx - 1 + orderedPhotos.length) % orderedPhotos.length)
              }
              aria-label="Previous vehicle photo"
              className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E2E8F0] bg-white/92 text-[#101D35] shadow-sm transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((idx) => (idx + 1) % orderedPhotos.length)}
              aria-label="Next vehicle photo"
              className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E2E8F0] bg-white/92 text-[#101D35] shadow-sm transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </DepthCard>

      {/* 4-Slot Thumbnail Strip */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3" role="group" aria-label="Vehicle photo views">
        {orderedPhotos.map((entry, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={entry.slot}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-pressed={isActive}
              className={cn(
                'min-h-[44px] overflow-hidden rounded-xl border bg-white p-1 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]',
                isActive
                  ? 'border-[#00C2B8] ring-2 ring-[#00C2B8]/30'
                  : 'border-[#E2E8F0] hover:border-[#94A3B8]',
              )}
            >
              <CarImage
                photo={entry.photo}
                alt={`${vehicleTitle} ${entry.slot.toLowerCase()} thumbnail`}
                sizes="160px"
                className="rounded-lg"
              />
              <span className="mt-1 block truncate px-1 text-[11px] font-semibold text-[#64748B]">
                {entry.slot}
              </span>
            </button>
          );
        })}
      </div>

      {/* Lightbox Modal */}
      {lightboxOpen && activeItem.photo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${vehicleTitle} ${activeItem.slot} photo viewer`}
          className="fixed inset-0 z-50 flex flex-col bg-[#101D35]/92 p-4 backdrop-blur-sm sm:p-6"
        >
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between text-white">
            <p className="text-sm font-bold">
              {vehicleTitle} — {activeItem.slot}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setZoomed((z) => !z)}
                className="min-h-[44px] border-white/25 bg-white/10 text-white hover:bg-white/20"
              >
                <ZoomIn className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {zoomed ? 'Reset zoom' : 'Zoom'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close photo lightbox"
                className="min-h-[44px] border-white/25 bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="relative mx-auto mt-4 flex w-full max-w-5xl flex-1 items-center justify-center overflow-auto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={
                activeItem.photo.variants['1600']?.url ??
                activeItem.photo.variants['960']?.url ??
                activeItem.photo.variants['480']?.url
              }
              alt={`${vehicleTitle} ${activeItem.slot.toLowerCase()} full view`}
              className="max-h-[78dvh] max-w-full rounded-xl object-contain transition-transform duration-200"
              style={{ transform: zoomed ? 'scale(1.5)' : 'scale(1)' }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
