import {
  beginNetworkTransfer,
  completeNetworkTransfer,
  updateNetworkTransfer,
} from '@/lib/network/network-progress';
import { apiFetch } from '@/lib/api/client';

export type MediaPurpose = 'VEHICLE_IMAGE' | 'INSPECTION_PHOTO' | 'KYC_DOCUMENT' | 'AVATAR';

export const ALLOWED_MEDIA_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_MEDIA_FILE_BYTES = 5 * 1024 * 1024;

export interface MediaConfigResponse {
  configured: boolean;
  cloudName: string | null;
  uploadFolder: string;
  maxFileBytes: number;
  allowedMimeTypes: string[];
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

export interface UploadedCloudinaryImage {
  secureUrl: string;
  publicId: string;
  width: number;
  height: number;
  bytes: number;
  format: string;
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_MEDIA_MIME_TYPES.includes(file.type as (typeof ALLOWED_MEDIA_MIME_TYPES)[number])) {
    return 'Please select a JPEG, PNG, or WebP image.';
  }
  if (file.size <= 0) {
    return 'Selected file is empty.';
  }
  if (file.size > MAX_MEDIA_FILE_BYTES) {
    return 'Image size must be 5 MB or less.';
  }
  return null;
}

export async function fetchMediaConfig(): Promise<MediaConfigResponse> {
  const { data } = await apiFetch<MediaConfigResponse>('/media/config', {
    skipAuth: true,
    skipGlobalLoader: true,
  });
  return data;
}

export async function deleteCloudinaryImage(publicId: string): Promise<void> {
  await apiFetch('/media', {
    method: 'DELETE',
    body: JSON.stringify({ publicId }),
  });
}

export async function uploadImageToCloudinary(
  file: File,
  purpose: MediaPurpose,
  onProgress?: (percent: number) => void,
): Promise<UploadedCloudinaryImage> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const { data: signed } = await apiFetch<SignedUploadPayload>('/media/sign-upload', {
    method: 'POST',
    body: JSON.stringify({
      purpose,
      mimeType: file.type,
      fileSizeBytes: file.size,
    }),
    skipGlobalLoader: true,
  });

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signed.apiKey);
  formData.append('timestamp', String(signed.timestamp));
  formData.append('signature', signed.signature);
  formData.append('folder', signed.folder);
  formData.append('public_id', signed.publicId);
  formData.append('allowed_formats', signed.allowedFormats);

  const transferId = beginNetworkTransfer(file.size);

  return new Promise<UploadedCloudinaryImage>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', signed.uploadUrl);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        updateNetworkTransfer(transferId, event.loaded, event.total);
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      completeNetworkTransfer(transferId, file.size);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText) as {
            secure_url: string;
            public_id: string;
            width?: number;
            height?: number;
            bytes?: number;
            format?: string;
          };
          onProgress?.(100);
          resolve({
            secureUrl: parsed.secure_url,
            publicId: parsed.public_id,
            width: parsed.width ?? 0,
            height: parsed.height ?? 0,
            bytes: parsed.bytes ?? file.size,
            format: parsed.format ?? 'webp',
          });
        } catch {
          reject(new Error('Unexpected response from Cloudinary upload.'));
        }
        return;
      }

      try {
        const errBody = JSON.parse(xhr.responseText) as { error?: { message?: string } };
        reject(new Error(errBody.error?.message ?? 'Cloudinary image upload failed.'));
      } catch {
        reject(new Error('Cloudinary image upload failed.'));
      }
    };

    xhr.onerror = () => {
      completeNetworkTransfer(transferId, 0);
      reject(new Error('Network error while uploading image to Cloudinary.'));
    };

    xhr.send(formData);
  });
}

export function getOptimizedCloudinaryUrl(
  sourceUrlOrPublicId: string,
  options: { width?: number; height?: number; crop?: 'fill' | 'fit' | 'limit'; cloudName?: string } = {},
): string {
  const { width, height, crop = 'fill', cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME } =
    options;

  const transforms = ['f_auto', 'q_auto'];
  if (width) transforms.push(`w_${width}`);
  if (height) transforms.push(`h_${height}`);
  if (width || height) transforms.push(`c_${crop}`);
  const transformSegment = transforms.join(',');

  if (sourceUrlOrPublicId.startsWith('https://res.cloudinary.com/')) {
    return sourceUrlOrPublicId.replace('/image/upload/', `/image/upload/${transformSegment}/`);
  }

  if (!cloudName || sourceUrlOrPublicId.startsWith('http')) {
    return sourceUrlOrPublicId;
  }

  const cleanId = sourceUrlOrPublicId.replace(/^\/+/, '');
  return `https://res.cloudinary.com/${cloudName}/image/upload/${transformSegment}/${cleanId}`;
}
