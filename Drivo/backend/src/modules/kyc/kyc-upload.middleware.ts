// Added 2026-12-28 (Ticket KYC-02)
import type { NextFunction, Request, Response } from 'express';
import multer, { MulterError } from 'multer';
import { env } from '../../config/env';
import { AppError } from '../../utils/appError';

const MULTIPART_HEADER_OVERHEAD_BYTES = 64 * 1024;
const MAX_KYC_REQUEST_BYTES = env.MAX_PHOTO_BYTES + MULTIPART_HEADER_OVERHEAD_BYTES;

const uploadSingleDocument = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_PHOTO_BYTES,
    files: 1,
    fields: 4,
    parts: 6,
  },
}).single('document');

function formatMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

/** Rejects oversized payloads via Content-Length before Multer allocates memory buffers. */
export function preUploadKycDocCheck(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
    return;
  }

  const rawLength = req.header('content-length');
  if (rawLength !== undefined) {
    const contentLength = Number(rawLength);
    if (Number.isFinite(contentLength) && contentLength > MAX_KYC_REQUEST_BYTES) {
      const limitMb = Math.round(env.MAX_PHOTO_BYTES / (1024 * 1024));
      next(
        new AppError(
          `This document is ${formatMb(contentLength)} MB. The limit is ${limitMb} MB.`,
          413,
          'PHOTO_TOO_LARGE',
        ),
      );
      return;
    }
  }

  next();
}

/** Parses a single `document` multipart file into RAM with deterministic AppError mapping. */
export function parseSingleKycDocument(req: Request, res: Response, next: NextFunction): void {
  uploadSingleDocument(req, res, (err: unknown) => {
    if (err instanceof MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        const rawLength = req.header('content-length');
        const contentLength = rawLength !== undefined ? Number(rawLength) : NaN;
        const limitMb = Math.round(env.MAX_PHOTO_BYTES / (1024 * 1024));
        const message = Number.isFinite(contentLength)
          ? `This document is ${formatMb(contentLength)} MB. The limit is ${limitMb} MB.`
          : `This document exceeds the ${limitMb} MB limit.`;
        next(new AppError(message, 413, 'PHOTO_TOO_LARGE'));
        return;
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        next(
          new AppError(
            'Upload exactly one file under the "document" form field.',
            400,
            'KYC_UPLOAD_INVALID',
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
          'The document upload was interrupted or incomplete. Please try again.',
          400,
          'UPLOAD_INCOMPLETE',
        ),
      );
      return;
    }

    if (!req.file) {
      next(
        new AppError('No document file received in the upload request.', 400, 'UPLOAD_INCOMPLETE'),
      );
      return;
    }

    next();
  });
}
