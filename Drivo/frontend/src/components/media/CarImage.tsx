'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

export interface CarImageVariant {
  url: string;
  width: number;
  height: number;
  bytes: number;
}

export interface CarImagePhotoLike {
  slot?: string;
  variants?: Record<'480' | '960' | '1600', CarImageVariant> | Record<string, CarImageVariant> | null;
  blurDataUrl?: string | null;
}

interface CarImageProps {
  photo?: CarImagePhotoLike | null;
  fallbackSrc?: string;
  alt: string;
  sizes?: string;
  width?: number;
  height?: number;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
  showPlaceholderBadge?: boolean;
}

export function CarImage({
  photo,
  fallbackSrc = '/images/cars/hatchback.svg',
  alt,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
  width = 960,
  height = 600,
  priority = false,
  className,
  imgClassName,
  showPlaceholderBadge = false,
}: CarImageProps) {
  const [failed, setFailed] = useState(false);

  const variants = photo?.variants ?? null;
  const v480 = variants?.['480'];
  const v960 = variants?.['960'];
  const v1600 = variants?.['1600'];

  const hasRealVariants = Boolean(!failed && (v480?.url || v960?.url || v1600?.url));
  const primarySrc = hasRealVariants
    ? (v960?.url ?? v1600?.url ?? v480?.url ?? fallbackSrc)
    : fallbackSrc;

  const srcSet = hasRealVariants
    ? [
        v480 ? `${v480.url} ${v480.width}w` : null,
        v960 ? `${v960.url} ${v960.width}w` : null,
        v1600 ? `${v1600.url} ${v1600.width}w` : null,
      ]
        .filter((entry): entry is string => Boolean(entry))
        .join(', ')
    : undefined;

  const resolvedWidth = hasRealVariants ? (v960?.width ?? v1600?.width ?? width) : width;
  const resolvedHeight = hasRealVariants ? (v960?.height ?? v1600?.height ?? height) : height;
  const blurStyle =
    hasRealVariants && photo?.blurDataUrl
      ? {
          backgroundImage: `url("${photo.blurDataUrl}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : undefined;

  return (
    <div
      className={cn(
        'relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#F1F5F9]',
        className,
      )}
      style={blurStyle}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={primarySrc}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        alt={alt}
        width={resolvedWidth}
        height={resolvedHeight}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => {
          if (!failed) {
            setFailed(true);
          }
        }}
        className={cn(
          'h-full w-full object-cover transition-opacity duration-200',
          !hasRealVariants && 'object-contain p-4',
          imgClassName,
        )}
      />

      {!hasRealVariants && showPlaceholderBadge && (
        <span className="pointer-events-none absolute bottom-2 left-2 rounded-md border border-[#E2E8F0] bg-white/92 px-2 py-0.5 text-[11px] font-semibold text-[#64748B]">
          Placeholder
        </span>
      )}
    </div>
  );
}
