import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const hoistedConfig = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const dotenv = require('dotenv') as typeof import('dotenv');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const nodePath = require('node:path') as typeof import('node:path');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const nodeOs = require('node:os') as typeof import('node:os');

  dotenv.config();
  if (process.env.TEST_DATABASE_URL) {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  }

  const tempUploadDir = nodePath.join(nodeOs.tmpdir(), `drivo-photo-tests-${process.pid}`);
  process.env.UPLOAD_DIR = tempUploadDir;

  return {
    tempUploadDir,
    mailMocks: {
      sendVerificationEmail: vi.fn().mockResolvedValue(undefined),
      sendExistingEmailRegistrationNotice: vi.fn().mockResolvedValue(undefined),
      sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
      sendPasswordChangedEmail: vi.fn().mockResolvedValue(undefined),
      sendPasswordResetConfirmationEmail: vi.fn().mockResolvedValue(undefined),
      sendStaffInviteEmail: vi.fn().mockResolvedValue(undefined),
      sendSuspiciousActivityEmail: vi.fn().mockResolvedValue(undefined),
      sendAdminNewOwnerEmail: vi.fn().mockResolvedValue(undefined),
      sendAdminOwnerResubmittedEmail: vi.fn().mockResolvedValue(undefined),
      sendOwnerChangesRequestedEmail: vi.fn().mockResolvedValue(undefined),
      sendOwnerApprovedEmail: vi.fn().mockResolvedValue(undefined),
      sendOwnerRejectedEmail: vi.fn().mockResolvedValue(undefined),
    },
  };
});

vi.mock('../src/modules/mail/mail.service', () => hoistedConfig.mailMocks);

import { createApp } from '../src/app';
import * as cloudinaryConfig from '../src/config/cloudinary';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { hashPassword } from '../src/modules/auth/password.service';
import { resetAuthRateLimiters } from '../src/modules/auth/rate-limiters';
import { resetListingRateLimiters } from '../src/modules/listings/listing.rate-limiters';
import { CloudinaryMediaStorage } from '../src/modules/listings/media-storage';

const ORIGIN = 'http://localhost:3001';
const VALID_PASSWORD = 'ValidStrongPassword2026!';

// Precomputed CRC-32 table for generating spec-compliant PNG chunks of exact byte size
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

async function createExactSizePng(
  width: number,
  height: number,
  targetBytes: number,
): Promise<Buffer> {
  const basePng = await sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 0, g: 194, b: 184 },
    },
  })
    .png()
    .toBuffer();

  // PNG ends with 12-byte IEND chunk (4 length + 4 "IEND" + 4 CRC)
  const overhead = 12; // tEXt chunk: 4 length + 4 "tEXt" + 4 CRC
  const dataLength = targetBytes - basePng.length - overhead;
  if (dataLength < 5) {
    throw new Error(`Base PNG (${basePng.length}) is too large for target (${targetBytes})`);
  }

  const chunkType = Buffer.from('tEXt', 'ascii');
  const keyword = Buffer.from('pad\0', 'ascii');
  const padding = Buffer.alloc(dataLength - keyword.length, 0x41); // 'A'
  const chunkData = Buffer.concat([keyword, padding]);

  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(chunkData.length, 0);

  const crcInput = Buffer.concat([chunkType, chunkData]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  const iendOffset = basePng.length - 12;
  return Buffer.concat([
    basePng.subarray(0, iendOffset),
    lenBuf,
    crcInput,
    crcBuf,
    basePng.subarray(iendOffset),
  ]);
}

async function createSolidPng(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 16, g: 29, b: 53 },
    },
  })
    .png()
    .toBuffer();
}

describe('Vehicle Photo Pipeline & /media Serving (Phase O3)', () => {
  const app = createApp();
  const originalReviewFlag = env.LISTING_REVIEW_REQUIRED;

  async function cleanDatabaseAndFiles() {
    await prisma.vehicleStatusEvent.deleteMany();
    await prisma.vehicleDiscount.deleteMany();
    await prisma.vehiclePhoto.deleteMany();
    await prisma.vehicleImage.deleteMany();
    await prisma.vehicle.deleteMany();
    await prisma.branch.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.ownerReviewEvent.deleteMany();
    await prisma.ownerBusiness.deleteMany();
    await prisma.securityEvent.deleteMany();
    await prisma.verificationToken.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await fs.rm(hoistedConfig.tempUploadDir, { recursive: true, force: true });
    await fs.mkdir(hoistedConfig.tempUploadDir, { recursive: true });
  }

  beforeAll(async () => {
    if (!env.DATABASE_URL.includes('test') && process.env.CI !== 'true') {
      throw new Error(`Refusing destructive cleanup on non-test DB: ${env.DATABASE_URL}`);
    }
    await prisma.$connect();
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    resetAuthRateLimiters();
    resetListingRateLimiters();
    env.LISTING_REVIEW_REQUIRED = false;
    await cleanDatabaseAndFiles();
  });

  afterAll(async () => {
    env.LISTING_REVIEW_REQUIRED = originalReviewFlag;
    await cleanDatabaseAndFiles();
    await fs.rm(hoistedConfig.tempUploadDir, { recursive: true, force: true });
    await prisma.$disconnect();
  });

  let ownerSeq = 0;

  async function createApprovedOwnerWithCar(email?: string) {
    ownerSeq += 1;
    const seq = ownerSeq;
    const resolvedEmail = email ?? `photo-owner-${seq}@drivo.test`;
    const passwordHash = await hashPassword(VALID_PASSWORD);
    const user = await prisma.user.create({
      data: {
        email: resolvedEmail,
        fullName: `Photo Owner ${seq}`,
        passwordHash,
        role: 'OWNER',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    const business = await prisma.ownerBusiness.create({
      data: {
        userId: user.id,
        businessName: `Studio Fleet ${seq}`,
        businessAddress: '12 Ashram Road, Ahmedabad',
        phone: '+91 9876543210',
        status: 'APPROVED',
      },
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: resolvedEmail, password: VALID_PASSWORD });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.accessToken as string;

    const branchRes = await request(app)
      .post('/api/v1/owner/branches')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: `Riverfront Hub ${seq}`,
        address: '12 Ashram Road, Ahmedabad',
        area: 'Ashram Road',
        city: 'Ahmedabad',
        state: 'Gujarat',
        postalCode: '380009',
      });
    expect(branchRes.status).toBe(201);

    const plateSuffix = String(7700 + seq).padStart(4, '0');
    const draftRes = await request(app)
      .post('/api/v1/owner/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send({
        make: 'Hyundai',
        model: 'Creta',
        year: 2025,
        registrationNumber: `GJ01XY${plateSuffix}`,
        color: 'White',
        bodyCategory: 'SUV',
        transmission: 'AUTOMATIC',
        fuelType: 'PETROL',
        seats: 5,
        luggageBags: 3,
        efficiencyValue: 17.5,
        odometerKm: 1200,
        insuranceValidUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
        dailyRatePaise: 250_000,
        securityDepositPaise: 500_000,
        branchId: branchRes.body.data.id,
      });
    expect(draftRes.status).toBe(201);

    return {
      user,
      business,
      token,
      vehicleId: draftRes.body.data.id as string,
    };
  }

  it('accepts exactly 5,242,880 bytes and rejects 5,242,881 bytes with 413 PHOTO_TOO_LARGE', async () => {
    const { token, vehicleId } = await createApprovedOwnerWithCar();

    const exact5MiB = await createExactSizePng(900, 700, 5_242_880);
    expect(exact5MiB.length).toBe(5_242_880);

    const okRes = await request(app)
      .post(`/api/v1/owner/vehicles/${vehicleId}/photos`)
      .set('Authorization', `Bearer ${token}`)
      .field('slot', 'FRONT')
      .attach('photo', exact5MiB, { filename: 'exact.png', contentType: 'image/png' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.photos).toHaveLength(1);

    const tooBig = await createExactSizePng(900, 700, 5_242_881);
    expect(tooBig.length).toBe(5_242_881);

    const rejectRes = await request(app)
      .post(`/api/v1/owner/vehicles/${vehicleId}/photos`)
      .set('Authorization', `Bearer ${token}`)
      .field('slot', 'REAR')
      .attach('photo', tooBig, { filename: 'too-big.png', contentType: 'image/png' });
    expect(rejectRes.status).toBe(413);
    expect(rejectRes.body.error.code).toBe('PHOTO_TOO_LARGE');
  });

  it('rejects renamed text, SVG markup, corrupt bytes, tiny dimensions, bad slots, truncated uploads, and cross-owner uploads', async () => {
    const ownerA = await createApprovedOwnerWithCar('ownera-photo@drivo.test');
    const ownerB = await createApprovedOwnerWithCar('ownerb-photo@drivo.test');

    // Cross-owner gets 404 before Multer runs
    const crossOwner = await request(app)
      .post(`/api/v1/owner/vehicles/${ownerA.vehicleId}/photos`)
      .set('Authorization', `Bearer ${ownerB.token}`)
      .field('slot', 'FRONT')
      .attach('photo', await createSolidPng(900, 700), 'valid.png');
    expect(crossOwner.status).toBe(404);

    // Text file renamed .jpg -> 415 PHOTO_BAD_TYPE
    const renamedText = await request(app)
      .post(`/api/v1/owner/vehicles/${ownerA.vehicleId}/photos`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .field('slot', 'FRONT')
      .attach('photo', Buffer.from('not really a jpeg image file', 'utf8'), {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      });
    expect(renamedText.status).toBe(415);
    expect(renamedText.body.error.code).toBe('PHOTO_BAD_TYPE');

    // SVG file -> 415 PHOTO_BAD_TYPE
    const svgRes = await request(app)
      .post(`/api/v1/owner/vehicles/${ownerA.vehicleId}/photos`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .field('slot', 'FRONT')
      .attach(
        'photo',
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="700"></svg>'),
        { filename: 'vector.png', contentType: 'image/png' },
      );
    expect(svgRes.status).toBe(415);
    expect(svgRes.body.error.code).toBe('PHOTO_BAD_TYPE');

    // Undersized image (400x300 < 800x600) -> 422 PHOTO_TOO_SMALL
    const smallPng = await createSolidPng(400, 300);
    const smallRes = await request(app)
      .post(`/api/v1/owner/vehicles/${ownerA.vehicleId}/photos`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .field('slot', 'FRONT')
      .attach('photo', smallPng, 'small.png');
    expect(smallRes.status).toBe(422);
    expect(smallRes.body.error.code).toBe('PHOTO_TOO_SMALL');

    // Corrupt JPEG header bytes -> 422 PHOTO_CORRUPT
    const corruptJpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00,
      0x01, 0x00, 0x01, 0x00, 0x00, 0xde, 0xad, 0xbe, 0xef,
    ]);
    const corruptRes = await request(app)
      .post(`/api/v1/owner/vehicles/${ownerA.vehicleId}/photos`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .field('slot', 'FRONT')
      .attach('photo', corruptJpeg, 'broken.jpg');
    expect(corruptRes.status).toBe(422);
    expect(corruptRes.body.error.code).toBe('PHOTO_CORRUPT');

    // Invalid slot -> 400 PHOTO_SLOT_INVALID
    const badSlotRes = await request(app)
      .post(`/api/v1/owner/vehicles/${ownerA.vehicleId}/photos`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .field('slot', 'TRUNK')
      .attach('photo', await createSolidPng(900, 700), 'valid.png');
    expect(badSlotRes.status).toBe(400);
    expect(badSlotRes.body.error.code).toBe('PHOTO_SLOT_INVALID');

    // Truncated multipart body -> 400 UPLOAD_INCOMPLETE
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Failed to bind ephemeral server');
    }

    try {
      const boundary = '----DrivoTruncatedBoundary';
      const truncatedBody = [
        `--${boundary}\r\n`,
        'Content-Disposition: form-data; name="slot"\r\n\r\nFRONT\r\n',
        `--${boundary}\r\n`,
        'Content-Disposition: form-data; name="photo"; filename="cut.png"\r\n',
        'Content-Type: image/png\r\n\r\npartialbyteswithoutclosingboundary',
      ].join('');

      const truncatedResponse = await new Promise<{
        status: number;
        body: { error: { code: string } };
      }>((resolve, reject) => {
        const req = http.request(
          {
            host: '127.0.0.1',
            port: address.port,
            path: `/api/v1/owner/vehicles/${ownerA.vehicleId}/photos`,
            method: 'POST',
            headers: {
              Authorization: `Bearer ${ownerA.token}`,
              'Content-Type': `multipart/form-data; boundary=${boundary}`,
              'Content-Length': Buffer.byteLength(truncatedBody),
            },
          },
          (res) => {
            const chunks: Buffer[] = [];
            res.on('data', (c: Buffer) => chunks.push(c));
            res.on('end', () => {
              resolve({
                status: res.statusCode ?? 0,
                body: JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
                  error: { code: string };
                },
              });
            });
          },
        );
        req.on('error', reject);
        req.write(truncatedBody);
        req.end();
      });

      expect(truncatedResponse.status).toBe(400);
      expect(truncatedResponse.body.error.code).toBe('UPLOAD_INCOMPLETE');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('strips GPS EXIF metadata, sanitizes filenames, serves /media with immutable headers, cleans old files on replace, and enforces LIVE delete rules', async () => {
    const { token, vehicleId } = await createApprovedOwnerWithCar();

    // Fixture containing real EXIF + GPS coordinates
    const jpegWithGps = await sharp({
      create: {
        width: 1000,
        height: 750,
        channels: 3,
        background: { r: 22, g: 140, b: 135 },
      },
    })
      .withExif({
        IFD0: { Make: 'DrivoCam', Model: 'GPS-1' },
        IFD3: {
          GPSLatitudeRef: 'N',
          GPSLatitude: '23/1 1/1 15/1',
          GPSLongitudeRef: 'E',
          GPSLongitude: '72/1 34/1 40/1',
        },
      })
      .jpeg({ quality: 90 })
      .toBuffer();

    const preMeta = await sharp(jpegWithGps).metadata();
    expect(preMeta.exif).toBeDefined();

    const upload1 = await request(app)
      .post(`/api/v1/owner/vehicles/${vehicleId}/photos`)
      .set('Authorization', `Bearer ${token}`)
      .field('slot', 'FRONT')
      .attach('photo', jpegWithGps, {
        filename: '../../../secret-owner-home-gps.jpg',
        contentType: 'image/jpeg',
      });
    expect(upload1.status).toBe(200);
    const firstPhoto = upload1.body.data.photos[0];
    expect(firstPhoto.slot).toBe('FRONT');
    expect(firstPhoto.blurDataUrl.startsWith('data:image/webp;base64,')).toBe(true);
    expect(Buffer.byteLength(firstPhoto.blurDataUrl, 'utf8')).toBeLessThan(1024);

    // Ensure original filename is absent from stored URLs and DB storageKey
    const firstVariants = firstPhoto.variants as Record<
      '480' | '960' | '1600',
      { url: string; width: number }
    >;
    for (const width of ['480', '960', '1600'] as const) {
      expect(firstVariants[width].url).not.toContain('secret');
      expect(firstVariants[width].url).not.toContain('home');
      expect(firstVariants[width].url).not.toContain('..');
      const relativeKey = firstVariants[width].url.replace(/^\/media\//, '');
      const diskPath = path.join(hoistedConfig.tempUploadDir, relativeKey);
      const storedMeta = await sharp(await fs.readFile(diskPath)).metadata();
      expect(storedMeta.format).toBe('webp');
      expect(storedMeta.exif).toBeUndefined();
      expect(storedMeta.xmp).toBeUndefined();
    }

    // Serve via /media/* static route with immutable + nosniff headers; dotfiles denied
    const mediaRes = await request(app).get(firstVariants['960'].url);
    expect(mediaRes.status).toBe(200);
    expect(mediaRes.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(mediaRes.headers['x-content-type-options']).toBe('nosniff');
    expect(mediaRes.headers['content-type']).toContain('image/webp');

    const dotRes = await request(app).get('/media/.env');
    expect([403, 404]).toContain(dotRes.status);

    // Replace FRONT slot and verify old disk files are deleted cleanly
    const replacementPng = await createSolidPng(1200, 900);
    const upload2 = await request(app)
      .post(`/api/v1/owner/vehicles/${vehicleId}/photos`)
      .set('Authorization', `Bearer ${token}`)
      .field('slot', 'FRONT')
      .attach('photo', replacementPng, 'front-v2.png');
    expect(upload2.status).toBe(200);

    const oldFile960 = path.join(
      hoistedConfig.tempUploadDir,
      firstVariants['960'].url.replace(/^\/media\//, ''),
    );
    await expect(fs.access(oldFile960)).rejects.toThrow();

    const replacedPhotoId = upload2.body.data.photos[0].id as string;

    // Delete works while DRAFT and removes files from disk
    const delDraft = await request(app)
      .delete(`/api/v1/owner/vehicles/${vehicleId}/photos/${replacedPhotoId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delDraft.status).toBe(200);
    expect(delDraft.body.data.photos).toHaveLength(0);

    // Upload all 4 slots, submit to LIVE, and verify DELETE is rejected while LIVE
    const validImg = await createSolidPng(900, 700);
    let lastPhotos: Array<{ id: string }> = [];
    for (const slot of ['FRONT', 'REAR', 'SIDE', 'INTERIOR'] as const) {
      const r = await request(app)
        .post(`/api/v1/owner/vehicles/${vehicleId}/photos`)
        .set('Authorization', `Bearer ${token}`)
        .field('slot', slot)
        .attach('photo', validImg, `${slot.toLowerCase()}.png`);
      expect(r.status).toBe(200);
      lastPhotos = r.body.data.photos as Array<{ id: string }>;
    }

    const submitRes = await request(app)
      .post(`/api/v1/owner/vehicles/${vehicleId}/submit`)
      .set('Authorization', `Bearer ${token}`);
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.listingStatus).toBe('LIVE');

    const deleteWhileLive = await request(app)
      .delete(`/api/v1/owner/vehicles/${vehicleId}/photos/${lastPhotos[0]!.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteWhileLive.status).toBe(409);
    expect(deleteWhileLive.body.error.code).toBe('LISTING_LOCKED');
  });

  it('supports CloudinaryMediaStorage adapter for EXIF-stripped WebP uploads, URLs, and deletions', async () => {
    const uploadStreamSpy = vi.fn((_opts: unknown, cb: (err: unknown, res?: unknown) => void) => ({
      end(buf: Buffer) {
        expect(buf.length).toBeGreaterThan(0);
        cb(null, { secure_url: 'https://res.cloudinary.com/drivo-demo/image/upload/test.webp' });
      },
    }));
    const destroySpy = vi.fn().mockResolvedValue({ result: 'ok' });
    const urlSpy = vi.fn(
      (publicId: string) => `https://res.cloudinary.com/drivo-demo/image/upload/${publicId}.webp`,
    );

    vi.spyOn(cloudinaryConfig, 'getConfiguredCloudinary').mockReturnValue({
      uploader: {
        upload_stream: uploadStreamSpy,
        destroy: destroySpy,
      },
      url: urlSpy,
    } as unknown as ReturnType<typeof cloudinaryConfig.getConfiguredCloudinary>);

    const cldStorage = new CloudinaryMediaStorage({ baseFolder: 'drivo-prod' });
    await cldStorage.put('vehicles/v1/p1-960.webp', Buffer.from('webp-bytes'));
    expect(uploadStreamSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        public_id: 'drivo-prod/vehicles/v1/p1-960',
        format: 'webp',
        resource_type: 'image',
      }),
      expect.any(Function),
    );

    const url = cldStorage.publicUrl('vehicles/v1/p1-960.webp');
    expect(url).toBe(
      'https://res.cloudinary.com/drivo-demo/image/upload/drivo-prod/vehicles/v1/p1-960.webp',
    );

    await cldStorage.delete(['vehicles/v1/p1-960.webp']);
    expect(destroySpy).toHaveBeenCalledWith('drivo-prod/vehicles/v1/p1-960', {
      resource_type: 'image',
      invalidate: true,
    });
  });
});
