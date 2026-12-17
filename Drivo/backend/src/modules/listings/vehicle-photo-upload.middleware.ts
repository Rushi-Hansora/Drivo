import type { NextFunction, Request, Response } from 'express';
import multer, { MulterError } from 'multer';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/appError';
import { MAX_PHOTO_REQUEST_BYTES } from './listing.constants';

const uploadSingle = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_PHOTO_BYTES,
    files: 1,
    fields: 4,
    parts: 6,
  },
}).single('photo');

function formatMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

/**
 * Runs cheapest checks (vehicle ownership + Content-Length ceiling) BEFORE buffering multipart data.
 */
export async function preUploadVehicleCheck(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const vehicleId = typeof req.params.id === 'string' ? req.params.id : req.params.id?.[0];
    if (!vehicleId || !req.ownerBusiness) {
      throw new AppError('Vehicle listing not found', 404, 'NOT_FOUND');
    }

    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, businessId: req.ownerBusiness.id },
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

    const rawLength = req.header('content-length');
    if (rawLength !== undefined) {
      const contentLength = Number(rawLength);
      if (Number.isFinite(contentLength) && contentLength > MAX_PHOTO_REQUEST_BYTES) {
        throw new AppError(
          `This photo is ${formatMb(contentLength)} MB. The limit is ${Math.round(env.MAX_PHOTO_BYTES / (1024 * 1024))} MB.`,
          413,
          'PHOTO_TOO_LARGE',
        );
      }
    }

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Parses a single `photo` multipart field into memory with strict error mapping.
 */
export function parseSingleVehiclePhoto(req: Request, res: Response, next: NextFunction): void {
  uploadSingle(req, res, (err: unknown) => {
    if (err instanceof MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        const rawLength = req.header('content-length');
        const contentLength = rawLength !== undefined ? Number(rawLength) : NaN;
        const limitMb = Math.round(env.MAX_PHOTO_BYTES / (1024 * 1024));
        const message = Number.isFinite(contentLength)
          ? `This photo is ${formatMb(contentLength)} MB. The limit is ${limitMb} MB.`
          : `This photo exceeds the ${limitMb} MB limit.`;
        next(new AppError(message, 413, 'PHOTO_TOO_LARGE'));
        return;
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        next(
          new AppError(
            'Upload exactly one photo under the "photo" form field.',
            400,
            'PHOTO_SLOT_INVALID',
          ),
        );
        return;
      }
      next(
        new AppError('Multipart upload exceeded field or file limits.', 400, 'UPLOAD_INCOMPLETE'),
      );
      return;
    }

    if (err instanceof Error) {
      next(
        new AppError(
          'The photo upload was interrupted or incomplete. Please try again.',
          400,
          'UPLOAD_INCOMPLETE',
        ),
      );
      return;
    }

    if (!req.file) {
      next(new AppError('No photo file received in the upload request.', 400, 'UPLOAD_INCOMPLETE'));
      return;
    }

    next();
  });
}
