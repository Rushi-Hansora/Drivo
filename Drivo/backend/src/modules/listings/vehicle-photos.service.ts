import crypto from 'node:crypto';
import type { Prisma, VehiclePhotoSlot } from '@prisma/client';
import sharp, { type Metadata } from 'sharp';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/appError';
import {
  MIN_PHOTO_HEIGHT,
  MIN_PHOTO_WIDTH,
  PHOTO_SLOTS,
  PHOTO_VARIANT_WIDTHS,
} from './listing.constants';
import { serializeOwnerVehicle, vehicleDetailInclude } from './listing.serializers';
import { type MediaStorage, resolveDefaultMediaStorage } from './media-storage';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const SHARP_MAX_INPUT_PIXELS = 40_000_000;
const BLUR_MAX_BYTES = 1024;

type FileTypeModule = {
  fileTypeFromBuffer: (
    buffer: Uint8Array | Buffer,
  ) => Promise<{ ext: string; mime: string } | undefined>;
};

let cachedFileType: FileTypeModule | null = null;
async function getFileType(): Promise<FileTypeModule> {
  if (!cachedFileType) {
    // Keep specifier indirect so TypeScript CommonJS + Node moduleResolution does not error on ESM-only exports map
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

const withImageProcessingPermit = createSemaphore(2);

function looksLikeTextualMarkup(buffer: Buffer): boolean {
  const head = buffer.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
  return head.startsWith('<svg') || head.startsWith('<?xml') || head.startsWith('<!doctype');
}

async function detectAllowedImageMime(buffer: Buffer): Promise<string> {
  if (buffer.length === 0) {
    throw new AppError('Uploaded photo is empty or incomplete.', 400, 'UPLOAD_INCOMPLETE');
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
  if (!detected || !ALLOWED_IMAGE_MIMES.has(detected.mime)) {
    throw new AppError(
      'Unsupported file format. Please upload a JPEG, PNG, or WebP image.',
      415,
      'PHOTO_BAD_TYPE',
    );
  }
  return detected.mime;
}

interface ProcessedVariant {
  width: number;
  height: number;
  bytes: number;
  buffer: Buffer;
}

interface ProcessedPhotoOutput {
  variants: Record<(typeof PHOTO_VARIANT_WIDTHS)[number], ProcessedVariant>;
  blurDataUrl: string;
}

async function processPhotoBuffer(buffer: Buffer): Promise<ProcessedPhotoOutput> {
  return withImageProcessingPermit(async () => {
    let metadata: Metadata;
    try {
      metadata = await sharp(buffer, {
        limitInputPixels: SHARP_MAX_INPUT_PIXELS,
        failOn: 'error',
      }).metadata();
    } catch {
      throw new AppError(
        'This photo appears corrupted or unreadable. Choose another image.',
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

    if (effectiveWidth < MIN_PHOTO_WIDTH || effectiveHeight < MIN_PHOTO_HEIGHT) {
      throw new AppError(
        `Photo resolution (${effectiveWidth}x${effectiveHeight}) is too small. Minimum required is ${MIN_PHOTO_WIDTH}x${MIN_PHOTO_HEIGHT}.`,
        422,
        'PHOTO_TOO_SMALL',
      );
    }

    try {
      // Auto-orient pixels then re-encode without calling withMetadata/keepMetadata so all EXIF/GPS tags are removed.
      const variantEntries = await Promise.all(
        PHOTO_VARIANT_WIDTHS.map(async (targetWidth) => {
          const { data, info } = await sharp(buffer, {
            limitInputPixels: SHARP_MAX_INPUT_PIXELS,
            failOn: 'error',
          })
            .rotate()
            .resize({ width: targetWidth, withoutEnlargement: true })
            .webp({ quality: 80 })
            .toBuffer({ resolveWithObject: true });

          return [
            targetWidth,
            {
              width: info.width,
              height: info.height,
              bytes: data.length,
              buffer: data,
            },
          ] as const;
        }),
      );

      let blurQuality = 45;
      let blurBuffer = await sharp(buffer, {
        limitInputPixels: SHARP_MAX_INPUT_PIXELS,
        failOn: 'error',
      })
        .rotate()
        .resize({ width: 16, withoutEnlargement: true })
        .webp({ quality: blurQuality })
        .toBuffer();

      let blurDataUrl = `data:image/webp;base64,${blurBuffer.toString('base64')}`;
      while (Buffer.byteLength(blurDataUrl, 'utf8') >= BLUR_MAX_BYTES && blurQuality > 10) {
        blurQuality -= 15;
        blurBuffer = await sharp(buffer, {
          limitInputPixels: SHARP_MAX_INPUT_PIXELS,
          failOn: 'error',
        })
          .rotate()
          .resize({ width: 12, withoutEnlargement: true })
          .webp({ quality: blurQuality })
          .toBuffer();
        blurDataUrl = `data:image/webp;base64,${blurBuffer.toString('base64')}`;
      }

      const variants = Object.fromEntries(variantEntries) as Record<
        (typeof PHOTO_VARIANT_WIDTHS)[number],
        ProcessedVariant
      >;

      return { variants, blurDataUrl };
    } catch {
      throw new AppError(
        'Failed to decode photo bytes safely. Try exporting the image again.',
        422,
        'PHOTO_CORRUPT',
      );
    }
  });
}

function parseSlot(rawSlot: unknown): VehiclePhotoSlot {
  if (typeof rawSlot !== 'string' || !PHOTO_SLOTS.includes(rawSlot as VehiclePhotoSlot)) {
    throw new AppError(
      'Invalid photo slot. Choose FRONT, REAR, SIDE, or INTERIOR.',
      400,
      'PHOTO_SLOT_INVALID',
    );
  }
  return rawSlot as VehiclePhotoSlot;
}

function collectVariantKeys(storageKey: string): string[] {
  return PHOTO_VARIANT_WIDTHS.map((width) => `${storageKey}-${width}.webp`);
}

export async function uploadVehiclePhoto(params: {
  businessId: string;
  userId: string;
  vehicleId: string;
  rawSlot: unknown;
  buffer: Buffer;
  requestId?: string;
  storage?: MediaStorage;
}) {
  const storage = params.storage ?? resolveDefaultMediaStorage();
  const slot = parseSlot(params.rawSlot);

  try {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: params.vehicleId, businessId: params.businessId },
      select: { id: true, listingStatus: true },
    });

    if (!vehicle) {
      throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
    }

    if (vehicle.listingStatus === 'SUSPENDED' || vehicle.listingStatus === 'ARCHIVED') {
      throw new AppError(
        `Cannot upload photos while listing is ${vehicle.listingStatus}.`,
        409,
        'INVALID_STATUS_TRANSITION',
      );
    }

    await detectAllowedImageMime(params.buffer);
    const processed = await processPhotoBuffer(params.buffer);

    const photoId = crypto.randomUUID();
    const storageKey = `vehicles/${params.vehicleId}/${photoId}`;
    const newKeys = collectVariantKeys(storageKey);

    await Promise.all(
      PHOTO_VARIANT_WIDTHS.map((width) => {
        const key = `${storageKey}-${width}.webp`;
        return storage.put(key, processed.variants[width].buffer);
      }),
    );

    const variantsJson: Prisma.InputJsonValue = Object.fromEntries(
      PHOTO_VARIANT_WIDTHS.map((width) => {
        const v = processed.variants[width];
        return [
          String(width),
          {
            url: storage.publicUrl(`${storageKey}-${width}.webp`),
            width: v.width,
            height: v.height,
            bytes: v.bytes,
          },
        ];
      }),
    );

    let oldKeysToDelete: string[] = [];
    let updatedVehicle;

    try {
      updatedVehicle = await prisma.$transaction(async (tx) => {
        const existingPhoto = await tx.vehiclePhoto.findUnique({
          where: {
            vehicleId_slot: {
              vehicleId: params.vehicleId,
              slot,
            },
          },
          select: { id: true, storageKey: true },
        });

        const currentVehicle = await tx.vehicle.findUniqueOrThrow({
          where: { id: params.vehicleId },
          select: { listingStatus: true },
        });

        if (existingPhoto) {
          oldKeysToDelete = collectVariantKeys(existingPhoto.storageKey);
          await tx.vehiclePhoto.delete({ where: { id: existingPhoto.id } });
        }

        await tx.vehiclePhoto.create({
          data: {
            id: photoId,
            vehicleId: params.vehicleId,
            slot,
            storageKey,
            variants: variantsJson,
            blurDataUrl: processed.blurDataUrl,
            originalBytes: params.buffer.length,
          },
        });

        const needsRecheck =
          Boolean(existingPhoto) &&
          env.LISTING_REVIEW_REQUIRED &&
          (currentVehicle.listingStatus === 'LIVE' || currentVehicle.listingStatus === 'PAUSED');

        await tx.vehicle.update({
          where: { id: params.vehicleId },
          data: {
            ...(needsRecheck ? { listingStatus: 'PENDING_REVIEW' } : {}),
            version: { increment: 1 },
          },
        });

        if (needsRecheck) {
          await tx.vehicleStatusEvent.create({
            data: {
              vehicleId: params.vehicleId,
              fromStatus: currentVehicle.listingStatus,
              toStatus: 'PENDING_REVIEW',
              actorId: params.userId,
              actorRole: 'OWNER',
              reason: `Photo slot ${slot} replaced; verification re-check triggered.`,
            },
          });
        }

        return tx.vehicle.findUniqueOrThrow({
          where: { id: params.vehicleId },
          include: vehicleDetailInclude,
        });
      });
    } catch (txError) {
      await storage.delete(newKeys).catch(() => undefined);
      throw txError;
    }

    if (oldKeysToDelete.length > 0) {
      await storage.delete(oldKeysToDelete).catch((cleanupError) => {
        logger.warn(
          { err: cleanupError, requestId: params.requestId, vehicleId: params.vehicleId, slot },
          'Failed to clean up replaced vehicle photo variants',
        );
      });
    }

    logger.info(
      {
        requestId: params.requestId,
        vehicleId: params.vehicleId,
        slot,
        byteSize: params.buffer.length,
        outcome: oldKeysToDelete.length > 0 ? 'replaced' : 'uploaded',
      },
      'Vehicle photo stored',
    );

    return serializeOwnerVehicle(updatedVehicle);
  } catch (err) {
    logger.warn(
      {
        requestId: params.requestId,
        vehicleId: params.vehicleId,
        slot,
        byteSize: params.buffer.length,
        outcome: 'rejected',
        code: err instanceof AppError ? err.code : 'UNKNOWN',
      },
      'Vehicle photo upload rejected',
    );
    throw err;
  }
}

export async function deleteVehiclePhoto(params: {
  businessId: string;
  vehicleId: string;
  photoId: string;
  requestId?: string;
  storage?: MediaStorage;
}) {
  const storage = params.storage ?? resolveDefaultMediaStorage();

  const { vehicle, storageKeyToDelete, deletedSlot, originalBytes } = await prisma.$transaction(
    async (tx) => {
      const existingVehicle = await tx.vehicle.findFirst({
        where: { id: params.vehicleId, businessId: params.businessId },
        select: { id: true, listingStatus: true },
      });

      if (!existingVehicle) {
        throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
      }

      if (existingVehicle.listingStatus === 'LIVE') {
        throw new AppError(
          'Cannot delete a photo while the listing is live. Pause the listing or replace the photo instead.',
          409,
          'LISTING_LOCKED',
        );
      }

      if (
        existingVehicle.listingStatus === 'SUSPENDED' ||
        existingVehicle.listingStatus === 'ARCHIVED'
      ) {
        throw new AppError(
          `Cannot delete photos while listing is ${existingVehicle.listingStatus}.`,
          409,
          'INVALID_STATUS_TRANSITION',
        );
      }

      const photo = await tx.vehiclePhoto.findFirst({
        where: { id: params.photoId, vehicleId: params.vehicleId },
        select: { id: true, storageKey: true, slot: true, originalBytes: true },
      });

      if (!photo) {
        throw new AppError('Vehicle photo not found', 404, 'NOT_FOUND');
      }

      await tx.vehiclePhoto.delete({ where: { id: photo.id } });
      await tx.vehicle.update({
        where: { id: params.vehicleId },
        data: { version: { increment: 1 } },
      });

      const hydrated = await tx.vehicle.findUniqueOrThrow({
        where: { id: params.vehicleId },
        include: vehicleDetailInclude,
      });

      return {
        vehicle: hydrated,
        storageKeyToDelete: photo.storageKey,
        deletedSlot: photo.slot,
        originalBytes: photo.originalBytes,
      };
    },
  );

  await storage.delete(collectVariantKeys(storageKeyToDelete)).catch((cleanupError) => {
    logger.warn(
      {
        err: cleanupError,
        requestId: params.requestId,
        vehicleId: params.vehicleId,
        slot: deletedSlot,
      },
      'Failed to remove deleted vehicle photo files from disk',
    );
  });

  logger.info(
    {
      requestId: params.requestId,
      vehicleId: params.vehicleId,
      slot: deletedSlot,
      byteSize: originalBytes,
      outcome: 'deleted',
    },
    'Vehicle photo deleted',
  );

  return serializeOwnerVehicle(vehicle);
}
