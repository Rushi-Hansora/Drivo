// Added 2026-12-28 (Ticket KYC-02)
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getConfiguredCloudinary, isCloudinaryConfigured } from '../../config/cloudinary';
import { env } from '../../config/env';
import { AppError } from '../../utils/appError';

export interface PrivateMediaStorage {
  putPrivate(key: string, buffer: Buffer): Promise<void>;
  deletePrivate(keys: readonly string[]): Promise<void>;
  getSignedReadUrl(key: string, ttlSeconds?: number): string;
  readLocalBytes?(key: string): Promise<Buffer>;
}

export interface VerifiedPrivateFileToken {
  storageKey: string;
  expiresAt: number;
}

/** Validates storage keys cleanly across both local and Cloudinary private adapters. */
export function assertSafeStorageKey(rawKey: string): string {
  const normalized = rawKey.trim().replace(/^\/+/, '');
  if (
    !normalized ||
    normalized.includes('..') ||
    normalized.includes('\\') ||
    normalized.includes('\0')
  ) {
    throw new AppError('Invalid private KYC storage key', 400, 'INVALID_STORAGE_KEY');
  }
  return normalized;
}

function clampTtlSeconds(ttlSeconds?: number): number {
  const raw = ttlSeconds ?? env.KYC_SIGNED_URL_TTL_SECONDS;
  return Math.max(30, Math.min(300, Math.floor(raw)));
}

function getLocalUrlSigningKey(): Buffer {
  return crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update('drivo:kyc:local-private-url:v1')
    .digest();
}

/** Creates a compact, tamper-evident HMAC-SHA256 token bound to key + expiry. */
export function createPrivateFileToken(storageKey: string, ttlSeconds?: number): string {
  const safeKey = assertSafeStorageKey(storageKey);
  const exp = Math.floor(Date.now() / 1000) + clampTtlSeconds(ttlSeconds);
  const payload = Buffer.from(JSON.stringify({ k: safeKey, exp }), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getLocalUrlSigningKey())
    .update(payload)
    .digest('base64url');
  return `v1.${payload}.${sig}`;
}

/** Verifies local private file token signature and expiration using constant-time comparison. */
export function verifyPrivateFileToken(
  token: string,
  nowUnixSec = Math.floor(Date.now() / 1000),
): VerifiedPrivateFileToken {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') {
    throw new AppError('Invalid private document access token', 403, 'FORBIDDEN');
  }

  const [, payload, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getLocalUrlSigningKey())
    .update(payload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new AppError('Invalid private document signature', 403, 'FORBIDDEN');
  }

  let parsed: { k?: unknown; exp?: unknown };
  try {
    parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      k?: unknown;
      exp?: unknown;
    };
  } catch {
    throw new AppError('Malformed private document token', 403, 'FORBIDDEN');
  }

  if (typeof parsed.k !== 'string' || typeof parsed.exp !== 'number') {
    throw new AppError('Malformed private document token payload', 403, 'FORBIDDEN');
  }

  if (parsed.exp <= nowUnixSec) {
    throw new AppError('Signed document link has expired. Refresh to view.', 401, 'TOKEN_EXPIRED');
  }

  return {
    storageKey: assertSafeStorageKey(parsed.k),
    expiresAt: parsed.exp,
  };
}

export class LocalPrivateKycStorage implements PrivateMediaStorage {
  private readonly privateRootDir: string;

  constructor(options?: { privateRootDir?: string }) {
    // Store OUTSIDE env.UPLOAD_DIR so the public /media static handler can never serve KYC files.
    const defaultPrivateDir = path.resolve(path.resolve(env.UPLOAD_DIR), '..', 'private-uploads');
    this.privateRootDir = path.resolve(options?.privateRootDir ?? defaultPrivateDir);
  }

  public getRootDir(): string {
    return this.privateRootDir;
  }

  private resolveSafeFilePath(key: string): string {
    const safeKey = assertSafeStorageKey(key);
    const resolved = path.resolve(this.privateRootDir, safeKey);
    if (!resolved.startsWith(`${this.privateRootDir}${path.sep}`)) {
      throw new AppError('Invalid private KYC file path', 400, 'INVALID_STORAGE_KEY');
    }
    return resolved;
  }

  async putPrivate(key: string, buffer: Buffer): Promise<void> {
    const filePath = this.resolveSafeFilePath(key);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, buffer);
  }

  async readLocalBytes(key: string): Promise<Buffer> {
    const filePath = this.resolveSafeFilePath(key);
    try {
      return await fs.readFile(filePath);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException | undefined)?.code;
      if (code === 'ENOENT') {
        throw new AppError('Private KYC document not found', 404, 'NOT_FOUND');
      }
      throw err;
    }
  }

  async deletePrivate(keys: readonly string[]): Promise<void> {
    await Promise.all(
      keys.map(async (key) => {
        try {
          await fs.unlink(this.resolveSafeFilePath(key));
        } catch (err) {
          const code = (err as NodeJS.ErrnoException | undefined)?.code;
          if (code !== 'ENOENT') {
            throw err;
          }
        }
      }),
    );
  }

  getSignedReadUrl(key: string, ttlSeconds?: number): string {
    const token = createPrivateFileToken(key, ttlSeconds);
    return `/api/v1/kyc/private-files/${token}`;
  }
}

export class CloudinaryPrivateKycStorage implements PrivateMediaStorage {
  private readonly baseFolder: string;

  constructor(options?: { baseFolder?: string }) {
    this.baseFolder = (options?.baseFolder ?? env.CLOUDINARY_UPLOAD_FOLDER ?? 'drivo').replace(
      /^\/+|\/+$/g,
      '',
    );
  }

  private toPublicId(key: string): string {
    const normalized = assertSafeStorageKey(key).replace(/\.webp$/i, '');
    return `${this.baseFolder}/${normalized}`;
  }

  async putPrivate(key: string, buffer: Buffer): Promise<void> {
    const cld = getConfiguredCloudinary();
    const publicId = this.toPublicId(key);

    await new Promise<void>((resolve, reject) => {
      const stream = cld.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: 'image',
          type: 'authenticated',
          format: 'webp',
          overwrite: true,
          invalidate: true,
        },
        (error) => {
          if (error) {
            reject(
              new AppError(
                'Failed to store encrypted KYC document in Cloudinary vault.',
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

  async deletePrivate(keys: readonly string[]): Promise<void> {
    const cld = getConfiguredCloudinary();
    await Promise.all(
      keys.map(async (key) => {
        const publicId = this.toPublicId(key);
        await cld.uploader.destroy(publicId, {
          resource_type: 'image',
          type: 'authenticated',
          invalidate: true,
        });
      }),
    );
  }

  getSignedReadUrl(key: string, ttlSeconds?: number): string {
    const cld = getConfiguredCloudinary();
    const publicId = this.toPublicId(key);
    const expiresAt = Math.floor(Date.now() / 1000) + clampTtlSeconds(ttlSeconds);

    // Enforces server-verified TTL expiration on Cloudinary free tier without CDN enterprise tokens.
    return cld.utils.private_download_url(publicId, 'webp', {
      resource_type: 'image',
      type: 'authenticated',
      expires_at: expiresAt,
      attachment: false,
    });
  }
}

export const defaultLocalPrivateKycStorage = new LocalPrivateKycStorage();

/** Picks Cloudinary authenticated vault outside test runs when configured, else private local vault. */
export function resolveDefaultPrivateKycStorage(): PrivateMediaStorage {
  if (env.NODE_ENV !== 'test' && isCloudinaryConfigured()) {
    return new CloudinaryPrivateKycStorage();
  }
  return defaultLocalPrivateKycStorage;
}
