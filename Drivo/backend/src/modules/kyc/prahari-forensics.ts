// Added 2026-12-29 (Ticket KYC-03)

import type { KycDocumentSlot } from '@prisma/client';
import sharp from 'sharp';
import { AppError } from '../../utils/appError';

export const MIN_BLUR_VARIANCE = 18;
export const MAX_GLARE_RATIO = 0.35;
export const MIN_MEAN_LUMINANCE = 32;
export const DUPLICATE_DHASH_MAX_DISTANCE = 5;

export interface ImageForensicsResult {
  blurVariance: number;
  glareRatio: number;
  meanLuminance: number;
  dHash: string;
  passed: boolean;
  warnings: string[];
}

function computeLaplacianStats(
  pixels: Uint8Array,
  width: number,
  height: number,
): {
  blurVariance: number;
  glareRatio: number;
  meanLuminance: number;
} {
  const totalPixels = width * height;
  if (totalPixels === 0 || width < 3 || height < 3) {
    return { blurVariance: 0, glareRatio: 0, meanLuminance: 0 };
  }

  let lumSum = 0;
  let glareCount = 0;
  for (let i = 0; i < totalPixels; i += 1) {
    const val = pixels[i]!;
    lumSum += val;
    if (val >= 250) {
      glareCount += 1;
    }
  }

  // 3x3 discrete Laplacian kernel [0,1,0; 1,-4,1; 0,1,0] measures high-frequency edge sharpness.

  let lapSum = 0;
  let lapSqSum = 0;
  const interiorCount = (width - 2) * (height - 2);

  for (let y = 1; y < height - 1; y += 1) {
    const row = y * width;
    for (let x = 1; x < width - 1; x += 1) {
      const idx = row + x;
      const lap =
        pixels[idx - width]! +
        pixels[idx - 1]! +
        pixels[idx + 1]! +
        pixels[idx + width]! -
        4 * pixels[idx]!;
      lapSum += lap;
      lapSqSum += lap * lap;
    }
  }

  const lapMean = lapSum / interiorCount;
  const blurVariance = Math.max(0, lapSqSum / interiorCount - lapMean * lapMean);

  return {
    blurVariance: Number(blurVariance.toFixed(2)),
    glareRatio: Number((glareCount / totalPixels).toFixed(4)),
    meanLuminance: Number((lumSum / totalPixels).toFixed(2)),
  };
}

/**
 * Computes a 64-bit difference hash (dHash) over a 9x8 grayscale grid
 * to catch duplicate or slightly recompressed photos across KYC slots.
 */

export async function computeDHash(buffer: Buffer): Promise<string> {
  // Flatten alpha, blur at a normalized resolution, and use Mitchell downsampling
  // so PNG/WebP/JPEG re-encodes don't flip hash bits on hard vector edges.
  const { data } = await sharp(buffer)
    .flatten({ background: '#f1f5f9' })
    .grayscale()
    .resize(72, 64, { fit: 'fill' })
    .blur(1.5)
    .resize(9, 8, { fit: 'fill', kernel: 'mitchell' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  let bits = 0n;
  for (let y = 0; y < 8; y += 1) {
    const rowOffset = y * 9;
    for (let x = 0; x < 8; x += 1) {
      bits = (bits << 1n) | (data[rowOffset + x]! > data[rowOffset + x + 1]! ? 1n : 0n);
    }
  }

  return bits.toString(16).padStart(16, '0');
}

/** Returns Hamming bit distance (0..64) between two 16-hex dHash strings. */
export function hammingDistanceHex(hashA: string, hashB: string): number {
  if (!/^[0-9a-fA-F]{16}$/.test(hashA) || !/^[0-9a-fA-F]{16}$/.test(hashB)) {
    throw new AppError('Invalid perceptual dHash format', 400, 'INVALID_DHASH');
  }

  let xor = BigInt(`0x${hashA}`) ^ BigInt(`0x${hashB}`);
  let dist = 0;
  while (xor > 0n) {
    dist += Number(xor & 1n);
    xor >>= 1n;
  }
  return dist;
}

/** Runs 100% free Sharp pixel forensics (blur variance, flash glare, darkness, and dHash). */

export async function analyzeImageForensics(buffer: Buffer): Promise<ImageForensicsResult> {
  const [{ data, info }, dHash] = await Promise.all([
    sharp(buffer)
      .grayscale()
      .resize({ width: 360, withoutEnlargement: true })
      .raw()
      .toBuffer({ resolveWithObject: true }),
    computeDHash(buffer),
  ]);

  const stats = computeLaplacianStats(data, info.width, info.height);
  const warnings: string[] = [];

  if (stats.blurVariance < MIN_BLUR_VARIANCE) {
    warnings.push('Image looks blurry or lacks crisp text edges.');
  }
  if (stats.glareRatio > MAX_GLARE_RATIO) {
    warnings.push('Excessive bright glare detected over the document.');
  }
  if (stats.meanLuminance < MIN_MEAN_LUMINANCE) {
    warnings.push('Photo is too dark for clear verification.');
  }

  return {
    ...stats,
    dHash,
    passed: warnings.length === 0,
    warnings,
  };
}

/** Throws explicit 422 operational errors when quality checks fail hard gates. */
export function assertDocumentQualityPassed(
  slot: KycDocumentSlot,
  forensics: ImageForensicsResult,
): void {
  if (forensics.meanLuminance < MIN_MEAN_LUMINANCE) {
    throw new AppError(
      `${slot} image is too dark to verify clearly. Retake in bright lighting.`,
      422,
      'KYC_PHOTO_TOO_DARK',
    );
  }
  if (forensics.glareRatio > MAX_GLARE_RATIO) {
    throw new AppError(
      `${slot} image has heavy flash glare. Retake without direct reflection.`,
      422,
      'KYC_PHOTO_GLARE',
    );
  }
  if (forensics.blurVariance < MIN_BLUR_VARIANCE) {
    throw new AppError(
      `${slot} image appears blurry or unreadable. Hold steady and capture sharp text.`,
      422,
      'KYC_PHOTO_BLURRY',
    );
  }
}

/** Prevents uploading identical or near-identical photos across distinct KYC slots. */
export function assertDistinctSlotImage(params: {
  targetSlot: KycDocumentSlot;
  newSha256: string;
  newDHash: string;
  existingDocs: Array<{ slot: KycDocumentSlot; sha256: string; dHash: string }>;
}): void {
  for (const doc of params.existingDocs) {
    if (doc.slot === params.targetSlot) {
      continue;
    }
    if (doc.sha256 === params.newSha256) {
      throw new AppError(
        `You already uploaded this exact photo for ${doc.slot}. Upload the actual ${params.targetSlot}.`,
        422,
        'DUPLICATE_DOCUMENT_IMAGE',
      );
    }
    if (hammingDistanceHex(doc.dHash, params.newDHash) <= DUPLICATE_DHASH_MAX_DISTANCE) {
      throw new AppError(
        `${params.targetSlot} appears visually identical to ${doc.slot}. Upload a distinct document photo.`,
        422,
        'DUPLICATE_DOCUMENT_IMAGE',
      );
    }
  }
}
