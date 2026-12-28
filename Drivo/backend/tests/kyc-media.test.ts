// Added 2026-12-28 (Ticket KYC-02)
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../src/config/env';
import {
  buildKycStorageKey,
  sanitizeKycDocumentBuffer,
} from '../src/modules/kyc/kyc-media.service';
import {
  assertSafeStorageKey,
  CloudinaryPrivateKycStorage,
  createPrivateFileToken,
  LocalPrivateKycStorage,
  verifyPrivateFileToken,
} from '../src/modules/kyc/private-media-storage';

const tempBaseDir = path.join(os.tmpdir(), `drivo-kyc-media-test-${process.pid}`);
const publicUploadDir = path.join(tempBaseDir, 'uploads');
const privateUploadDir = path.join(tempBaseDir, 'private-uploads');

async function createTestImageWithGps(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 24, g: 130, b: 125 },
    },
  })
    .withExif({
      IFD0: { Make: 'TestPhone', Model: 'DrivoCam-9' },
      IFD3: {
        GPSLatitudeRef: 'N',
        GPSLatitude: '23/1 1/1 15/1',
        GPSLongitudeRef: 'E',
        GPSLongitude: '72/1 34/1 40/1',
      },
    })
    .jpeg({ quality: 90 })
    .toBuffer();
}

describe('kyc private storage vault & signed tokens', () => {
  beforeEach(async () => {
    env.CLOUDINARY_CLOUD_NAME = '';
    env.CLOUDINARY_API_KEY = '';
    env.CLOUDINARY_API_SECRET = '';
    env.CLOUDINARY_UPLOAD_FOLDER = 'drivo';
    await fs.rm(tempBaseDir, { recursive: true, force: true });
    await fs.mkdir(publicUploadDir, { recursive: true });
  });

  afterAll(async () => {
    await fs.rm(tempBaseDir, { recursive: true, force: true });
  });

  it('rejects path-traversal storage keys', () => {
    expect(() => assertSafeStorageKey('../etc/passwd')).toThrow();
    expect(() => assertSafeStorageKey('kyc\\back\\file.webp')).toThrow();
    expect(() => assertSafeStorageKey('')).toThrow();
  });

  it('stores local KYC files outside public UPLOAD_DIR and enforces TTL/HMAC tokens', async () => {
    const localVault = new LocalPrivateKycStorage({ privateRootDir: privateUploadDir });
    const key = buildKycStorageKey('user-123', 'LICENSE_FRONT');
    const bytes = Buffer.from('webp-bytes-demo');

    await localVault.putPrivate(key, bytes);

    // Confirm file is isolated inside private-uploads, NOT public uploads
    const privateFiles = await fs.readdir(path.join(privateUploadDir, 'kyc', 'user-123'));
    expect(privateFiles).toHaveLength(1);
    const publicFiles = await fs.readdir(publicUploadDir);
    expect(publicFiles).toHaveLength(0);

    expect(await localVault.readLocalBytes(key)).toEqual(bytes);

    const signedUrl = localVault.getSignedReadUrl(key, 90);
    expect(signedUrl.startsWith('/api/v1/kyc/private-files/v1.')).toBe(true);

    const token = signedUrl.split('/').pop()!;
    const verified = verifyPrivateFileToken(token);
    expect(verified.storageKey).toBe(key);

    // Tampered token -> 403
    const tampered = `${token.slice(0, -3)}XYZ`;
    expect(() => verifyPrivateFileToken(tampered)).toThrow();

    // Expired token -> 401
    const shortToken = createPrivateFileToken(key, 30);
    expect(() => verifyPrivateFileToken(shortToken, Math.floor(Date.now() / 1000) + 120)).toThrow();

    await localVault.deletePrivate([key]);
    await expect(localVault.readLocalBytes(key)).rejects.toThrow();
  });

  it('generates expiring Cloudinary authenticated download URLs instead of public CDN URLs', () => {
    env.CLOUDINARY_CLOUD_NAME = 'drivo-cloud';
    env.CLOUDINARY_API_KEY = '1122334455';
    env.CLOUDINARY_API_SECRET = 'top-secret-cloudinary-key-for-test';

    const cldVault = new CloudinaryPrivateKycStorage();
    const url = cldVault.getSignedReadUrl('kyc/user-1/license_front-abc.webp', 120);

    expect(url).toContain('api.cloudinary.com/v1_1/drivo-cloud/image/download');
    expect(url).toContain('type=authenticated');
    expect(url).toContain('expires_at=');
    expect(url).toContain('signature=');
    expect(url).not.toContain('/image/upload/');
  });
});

describe('kyc sanitization pipeline & EXIF/GPS removal', () => {
  it('strips EXIF/GPS metadata completely and respects slot resolution bounds', async () => {
    const gpsJpeg = await createTestImageWithGps(900, 620);
    const preMeta = await sharp(gpsJpeg).metadata();
    expect(preMeta.exif).toBeDefined();

    const sanitized = await sanitizeKycDocumentBuffer('LICENSE_FRONT', gpsJpeg);
    expect(sanitized.width).toBe(900);
    expect(sanitized.height).toBe(620);
    expect(sanitized.sha256).toHaveLength(64);
    expect(sanitized.blurDataUrl.startsWith('data:image/webp;base64,')).toBe(true);
    expect(Buffer.byteLength(sanitized.blurDataUrl, 'utf8')).toBeLessThan(1024);

    const postMeta = await sharp(sanitized.buffer).metadata();
    expect(postMeta.format).toBe('webp');
    expect(postMeta.exif).toBeUndefined();
  });

  it('rejects SVG markup, corrupt files, and undersized documents', async () => {
    const svgBuffer = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'utf8');
    await expect(sanitizeKycDocumentBuffer('LICENSE_FRONT', svgBuffer)).rejects.toMatchObject({
      statusCode: 415,
      code: 'PHOTO_BAD_TYPE',
    });

    const corrupt = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    await expect(sanitizeKycDocumentBuffer('LICENSE_FRONT', corrupt)).rejects.toMatchObject({
      statusCode: 422,
      code: 'PHOTO_CORRUPT',
    });

    // 500x500 is valid for SELFIE (>=480x480) but too small for LICENSE_FRONT (>=600x400)
    const square500 = await createTestImageWithGps(500, 500);
    const okSelfie = await sanitizeKycDocumentBuffer('SELFIE', square500);
    expect(okSelfie.width).toBe(500);

    await expect(sanitizeKycDocumentBuffer('LICENSE_FRONT', square500)).rejects.toMatchObject({
      statusCode: 422,
      code: 'PHOTO_TOO_SMALL',
    });
  });
});
