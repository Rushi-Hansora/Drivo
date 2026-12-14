import { randomUUID } from 'node:crypto';
import type { UserRole } from '@prisma/client';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_MEDIA_UPLOAD_BYTES,
  getConfiguredCloudinary,
  isCloudinaryConfigured,
} from '../../config/cloudinary';
import { env } from '../../config/env';
import { AppError } from '../../utils/appError';
import type { MediaPurpose } from './media.schemas';

interface PurposePolicy {
  allowedRoles: UserRole[];
  buildFolder: (rootFolder: string, userId: string) => string;
}

const PURPOSE_POLICIES: Record<MediaPurpose, PurposePolicy> = {
  VEHICLE_IMAGE: {
    allowedRoles: ['ADMIN'],
    buildFolder: (root) => `${root}/vehicles`,
  },
  INSPECTION_PHOTO: {
    allowedRoles: ['STAFF', 'ADMIN'],
    buildFolder: (root) => `${root}/inspections`,
  },
  KYC_DOCUMENT: {
    allowedRoles: ['CUSTOMER', 'STAFF', 'ADMIN'],
    buildFolder: (root, userId) => `${root}/kyc/${userId}`,
  },
  AVATAR: {
    allowedRoles: ['CUSTOMER', 'STAFF', 'ADMIN'],
    buildFolder: (root, userId) => `${root}/avatars/${userId}`,
  },
};

export interface MediaConfigStatus {
  configured: boolean;
  cloudName: string | null;
  uploadFolder: string;
  maxFileBytes: number;
  allowedMimeTypes: readonly string[];
}

export interface SignedUploadPayload {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  publicId: string;
  allowedFormats: string;
  maxFileBytes: number;
  uploadUrl: string;
}

export function getMediaConfigStatus(): MediaConfigStatus {
  const configured = isCloudinaryConfigured();
  return {
    configured,
    cloudName: configured ? env.CLOUDINARY_CLOUD_NAME : null,
    uploadFolder: env.CLOUDINARY_UPLOAD_FOLDER,
    maxFileBytes: MAX_MEDIA_UPLOAD_BYTES,
    allowedMimeTypes: ALLOWED_IMAGE_MIME_TYPES,
  };
}

export function createSignedUpload(
  userId: string,
  role: UserRole,
  purpose: MediaPurpose,
): SignedUploadPayload {
  const policy = PURPOSE_POLICIES[purpose];
  if (!policy.allowedRoles.includes(role)) {
    throw new AppError('You do not have permission to upload this media type', 403, 'FORBIDDEN');
  }

  const client = getConfiguredCloudinary();
  const rootFolder = env.CLOUDINARY_UPLOAD_FOLDER.replace(/\/+$/, '');
  const folder = policy.buildFolder(rootFolder, userId);
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = randomUUID();
  const allowedFormats = 'jpg,jpeg,png,webp';

  const paramsToSign = {
    allowed_formats: allowedFormats,
    folder,
    public_id: publicId,
    timestamp,
  };

  const signature = client.utils.api_sign_request(paramsToSign, env.CLOUDINARY_API_SECRET);

  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    timestamp,
    signature,
    folder,
    publicId,
    allowedFormats,
    maxFileBytes: MAX_MEDIA_UPLOAD_BYTES,
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
  };
}

function canDeleteAsset(
  userId: string,
  role: UserRole,
  publicId: string,
  rootFolder: string,
): boolean {
  if (role === 'ADMIN') {
    return publicId.startsWith(`${rootFolder}/`);
  }

  const ownPrefixes = [`${rootFolder}/avatars/${userId}/`, `${rootFolder}/kyc/${userId}/`];
  if (ownPrefixes.some((prefix) => publicId.startsWith(prefix))) {
    return true;
  }

  if (role === 'STAFF' && publicId.startsWith(`${rootFolder}/inspections/`)) {
    return true;
  }

  return false;
}

export async function deleteMediaAsset(
  userId: string,
  role: UserRole,
  publicId: string,
): Promise<{ publicId: string; result: string }> {
  const rootFolder = env.CLOUDINARY_UPLOAD_FOLDER.replace(/\/+$/, '');
  if (!canDeleteAsset(userId, role, publicId, rootFolder)) {
    throw new AppError('You do not have permission to delete this media asset', 403, 'FORBIDDEN');
  }

  const client = getConfiguredCloudinary();
  const response = (await client.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  })) as { result?: string };

  return {
    publicId,
    result: response.result ?? 'ok',
  };
}
