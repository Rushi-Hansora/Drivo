import { z } from 'zod';
import { ALLOWED_IMAGE_MIME_TYPES, MAX_MEDIA_UPLOAD_BYTES } from '../../config/cloudinary';

export const MEDIA_PURPOSES = [
  'VEHICLE_IMAGE',
  'INSPECTION_PHOTO',
  'KYC_DOCUMENT',
  'AVATAR',
] as const;

export const signUploadSchema = z
  .object({
    purpose: z.enum(MEDIA_PURPOSES),
    mimeType: z.enum(ALLOWED_IMAGE_MIME_TYPES).optional(),
    fileSizeBytes: z
      .number()
      .int()
      .positive('File size must be positive')
      .max(MAX_MEDIA_UPLOAD_BYTES, 'Image file size must not exceed 5 MB')
      .optional(),
  })
  .strict();

export const deleteMediaSchema = z
  .object({
    publicId: z
      .string()
      .trim()
      .min(3, 'publicId is required')
      .max(255, 'publicId is too long')
      .refine((id) => !id.includes('..') && /^[A-Za-z0-9/_-]+$/.test(id), {
        message: 'Invalid Cloudinary publicId format',
      }),
  })
  .strict();

export type MediaPurpose = (typeof MEDIA_PURPOSES)[number];
export type SignUploadInput = z.infer<typeof signUploadSchema>;
export type DeleteMediaInput = z.infer<typeof deleteMediaSchema>;
