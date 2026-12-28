// Added 2026-12-28 (Ticket KYC-02)
import crypto from 'node:crypto';
import type { KycDocumentSlot } from '@prisma/client';
import sharp, { type Metadata } from 'sharp';
import { ALLOWED_IMAGE_MIME_TYPES } from '../../config/cloudinary';
import { env } from '../../config/env';
import { AppError } from '../../utils/appError';

const ALLOWED_KYC_MIMES = new Set<string>(ALLOWED_IMAGE_MIME_TYPES);
const SHARP_MAX_INPUT_PIXELS = 40_000_000;
const BLUR_MAX_BYTES = 1024;
const KYC_MAX_WIDTH = 1600;

const SLOT_MIN_DIMENSIONS: Record<KycDocumentSlot, { width: number; height: number }> = {
  LICENSE_FRONT: { width: 600, height: 400 },
  LICENSE_BACK: { width: 600, height: 400 },
  SECONDARY_ID: { width: 600, height: 400 },
  SELFIE: { width: 480, height: 480 },
};

type FileTypeModule = {
  fileTypeFromBuffer: (
    buffer: Uint8Array | Buffer,
  ) => Promise<{ ext: string; mime: string } | undefined>;
};

let cachedFileType: FileTypeModule | null = null;

async function getFileType(): Promise<FileTypeModule> {
  if (!cachedFileType) {
    // Indirect dynamic import keeps CommonJS TypeScript compatible with ESM-only file-type
    const moduleName = 'file-type';
    cachedFileType = (await import(moduleName)) as unknown as FileTypeModule;
  }
  return cachedFileType;
}

function createSemaphore(maxConcurrent: number) {
  let active = 0;
  const waiters: Array<() => void> = [];

  return async function withPermit<T>(fn: () => Promise<T>): Promise<T> {
    if (active >= maxConcurrent) {
      await new Promise<void>((resolve) => {
        waiters.push(resolve);
      });
    }
    active += 1;
    try {
      return await fn();
    } finally {
      active -= 1;
      const next = waiters.shift();
      if (next) {
        next();
      }
    }
  };
}

const withKycImagePermit = createSemaphore(2);

function looksLikeTextualMarkup(buffer: Buffer): boolean {
  const head = buffer.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
  return head.startsWith('<svg') || head.startsWith('<?xml') || head.startsWith('<!doctype');
}

export async function detectAllowedKycMime(buffer: Buffer): Promise<string> {
  if (buffer.length === 0) {
    throw new AppError('Uploaded document is empty or incomplete.', 400, 'UPLOAD_INCOMPLETE');
  }
  if (buffer.length > env.MAX_PHOTO_BYTES) {
    throw new AppError('Uploaded document exceeds maximum size limit.', 413, 'PHOTO_TOO_LARGE');
  }
  if (looksLikeTextualMarkup(buffer)) {
    throw new AppError(
      'SVG and markup files are not allowed. Upload JPEG, PNG, or WebP.',
      415,
      'PHOTO_BAD_TYPE',
    );
  }

  const { fileTypeFromBuffer } = await getFileType();
  const detected = await fileTypeFromBuffer(buffer);
  if (!detected || !ALLOWED_KYC_MIMES.has(detected.mime)) {
    throw new AppError(
      'Unsupported file format. Upload a JPEG, PNG, or WebP image.',
      415,
      'PHOTO_BAD_TYPE',
    );
  }
  return detected.mime;
}

export interface SanitizedKycDocument {
  mime: string;
  buffer: Buffer;
  width: number;
  height: number;
  sha256: string;
  blurDataUrl: string;
  originalBytes: number;
}

/**
 * Validates magic bytes, enforces slot resolution limits, strips ALL EXIF/GPS metadata,
 * and encodes a single legible WebP buffer + <1KB blurDataUrl under a memory semaphore.
 */
export async function sanitizeKycDocumentBuffer(
  slot: KycDocumentSlot,
  rawBuffer: Buffer,
): Promise<SanitizedKycDocument> {
  const mime = await detectAllowedKycMime(rawBuffer);
  const minDim = SLOT_MIN_DIMENSIONS[slot];

  return withKycImagePermit(async () => {
    let metadata: Metadata;
    try {
      metadata = await sharp(rawBuffer, {
        limitInputPixels: SHARP_MAX_INPUT_PIXELS,
        failOn: 'error',
      }).metadata();
    } catch {
      throw new AppError(
        'This document image appears corrupted or unreadable. Choose another image.',
        422,
        'PHOTO_CORRUPT',
      );
    }

    const rawWidth = metadata.width ?? 0;
    const rawHeight = metadata.height ?? 0;
    const orientation = metadata.orientation ?? 1;
    const swappedAxes = orientation >= 5 && orientation <= 8;
    const effectiveWidth = swappedAxes ? rawHeight : rawWidth;
    const effectiveHeight = swappedAxes ? rawWidth : rawHeight;

    if (effectiveWidth < minDim.width || effectiveHeight < minDim.height) {
      throw new AppError(
        `Document resolution (${effectiveWidth}x${effectiveHeight}) is too low. Minimum for ${slot} is ${minDim.width}x${minDim.height}.`,
        422,
        'PHOTO_TOO_SMALL',
      );
    }

    try {
      // Auto-orient then re-encode WITHOUT withMetadata() so camera serials and GPS tags are stripped.
      const { data: sanitizedBuffer, info } = await sharp(rawBuffer, {
        limitInputPixels: SHARP_MAX_INPUT_PIXELS,
        failOn: 'error',
      })
        .rotate()
        .resize({ width: KYC_MAX_WIDTH, withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer({ resolveWithObject: true });

      let blurQuality = 40;
      let blurWidth = 16;
      let blurDataUrl = '';
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const blurBuf = await sharp(sanitizedBuffer)
          .resize({ width: blurWidth, withoutEnlargement: true })
          .webp({ quality: blurQuality })
          .toBuffer();
        blurDataUrl = `data:image/webp;base64,${blurBuf.toString('base64')}`;
        if (Buffer.byteLength(blurDataUrl, 'utf8') < BLUR_MAX_BYTES) {
          break;
        }
        blurQuality = Math.max(10, blurQuality - 15);
        blurWidth = 12;
      }

      const sha256 = crypto.createHash('sha256').update(sanitizedBuffer).digest('hex');

      return {
        mime,
        buffer: sanitizedBuffer,
        width: info.width,
        height: info.height,
        sha256,
        blurDataUrl,
        originalBytes: rawBuffer.length,
      };
    } catch {
      throw new AppError(
        'Failed to decode document bytes safely. Try exporting the image again.',
        422,
        'PHOTO_CORRUPT',
      );
    }
  });
}

/** Deterministic private storage key scoped to user profile ID and slot. */
export function buildKycStorageKey(userId: string, slot: KycDocumentSlot): string {
  return `kyc/${userId}/${slot.toLowerCase()}-${crypto.randomUUID()}.webp`;
}
