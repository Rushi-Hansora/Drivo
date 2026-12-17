import fs from 'node:fs/promises';
import path from 'node:path';
import { getConfiguredCloudinary, isCloudinaryConfigured } from '../../config/cloudinary';
import { env } from '../../config/env';
import { AppError } from '../../utils/appError';

export interface MediaStorage {
  put(key: string, buffer: Buffer): Promise<void>;
  delete(keys: readonly string[]): Promise<void>;
  publicUrl(key: string): string;
}

export class LocalDiskStorage implements MediaStorage {
  private readonly rootDir: string;
  private readonly publicBaseUrl: string;

  constructor(options?: { rootDir?: string; publicBaseUrl?: string }) {
    this.rootDir = path.resolve(options?.rootDir ?? env.UPLOAD_DIR);
    this.publicBaseUrl = (options?.publicBaseUrl ?? env.MEDIA_PUBLIC_BASE_URL).replace(/\/+$/, '');
  }

  private resolveSafePath(key: string): string {
    const normalizedKey = key.replace(/^\/+/, '');
    if (
      !normalizedKey ||
      normalizedKey.includes('..') ||
      normalizedKey.includes('\\') ||
      normalizedKey.includes('\0')
    ) {
      throw new AppError('Invalid media storage key', 400, 'INVALID_STORAGE_KEY');
    }

    const resolved = path.resolve(this.rootDir, normalizedKey);
    if (!resolved.startsWith(`${this.rootDir}${path.sep}`)) {
      throw new AppError('Invalid media storage path', 400, 'INVALID_STORAGE_KEY');
    }
    return resolved;
  }

  async put(key: string, buffer: Buffer): Promise<void> {
    const filePath = this.resolveSafePath(key);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, buffer);
  }

  async delete(keys: readonly string[]): Promise<void> {
    await Promise.all(
      keys.map(async (key) => {
        try {
          const filePath = this.resolveSafePath(key);
          await fs.unlink(filePath);
        } catch (err) {
          const code = (err as NodeJS.ErrnoException | undefined)?.code;
          if (code !== 'ENOENT') {
            throw err;
          }
        }
      }),
    );
  }

  publicUrl(key: string): string {
    const normalizedKey = key.replace(/^\/+/, '');
    return `${this.publicBaseUrl}/${normalizedKey}`;
  }
}

export class CloudinaryMediaStorage implements MediaStorage {
  private readonly baseFolder: string;

  constructor(options?: { baseFolder?: string }) {
    this.baseFolder = (options?.baseFolder ?? env.CLOUDINARY_UPLOAD_FOLDER ?? 'drivo').replace(
      /^\/+|\/+$/g,
      '',
    );
  }

  private toPublicId(key: string): string {
    const normalized = key.replace(/^\/+/, '').replace(/\.webp$/i, '');
    if (
      !normalized ||
      normalized.includes('..') ||
      normalized.includes('\\') ||
      normalized.includes('\0')
    ) {
      throw new AppError('Invalid media storage key', 400, 'INVALID_STORAGE_KEY');
    }
    return `${this.baseFolder}/${normalized}`;
  }

  async put(key: string, buffer: Buffer): Promise<void> {
    const cld = getConfiguredCloudinary();
    const publicId = this.toPublicId(key);

    await new Promise<void>((resolve, reject) => {
      const stream = cld.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: 'image',
          format: 'webp',
          overwrite: true,
          invalidate: true,
        },
        (error) => {
          if (error) {
            reject(
              new AppError(
                'Failed to store processed vehicle photo in Cloudinary.',
                502,
                'MEDIA_UPLOAD_FAILED',
              ),
            );
            return;
          }
          resolve();
        },
      );
      stream.end(buffer);
    });
  }

  async delete(keys: readonly string[]): Promise<void> {
    const cld = getConfiguredCloudinary();
    await Promise.all(
      keys.map(async (key) => {
        const publicId = this.toPublicId(key);
        await cld.uploader.destroy(publicId, {
          resource_type: 'image',
          invalidate: true,
        });
      }),
    );
  }

  publicUrl(key: string): string {
    const cld = getConfiguredCloudinary();
    const publicId = this.toPublicId(key);
    return cld.url(publicId, {
      secure: true,
      resource_type: 'image',
      format: 'webp',
    });
  }
}

export const defaultLocalStorage = new LocalDiskStorage();

/**
 * Selects Cloudinary storage when configured outside isolated test runs,
 * otherwise falls back cleanly to LocalDiskStorage under UPLOAD_DIR.
 */
export function resolveDefaultMediaStorage(): MediaStorage {
  if (env.NODE_ENV !== 'test' && isCloudinaryConfigured()) {
    return new CloudinaryMediaStorage();
  }
  return defaultLocalStorage;
}
