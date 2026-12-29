// Added 2026-12-29 (Ticket KYC-03)
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  analyzeImageForensics,
  assertDistinctSlotImage,
  assertDocumentQualityPassed,
  computeDHash,
  hammingDistanceHex,
} from '../src/modules/kyc/prahari-forensics';
import {
  type KycOcrProvider,
  compareKycClaims,
  extractIsoDatesFromText,
  runPrahariKycOcrCheck,
} from '../src/modules/kyc/prahari-ocr.service';

async function createTexturedCardPng(width = 800, height = 520): Promise<Buffer> {
  const svgCard = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#e2e8f0"/>
      <rect x="30" y="30" width="${width - 60}" height="${height - 60}" rx="12" fill="#f1f5f9" stroke="#0f172a" stroke-width="6"/>
      <rect x="60" y="70" width="160" height="200" fill="#0f172a"/>
      <rect x="260" y="80" width="460" height="32" fill="#101d35"/>
      <rect x="260" y="140" width="380" height="24" fill="#334155"/>
      <rect x="260" y="190" width="420" height="24" fill="#007a74"/>
      <rect x="260" y="250" width="300" height="24" fill="#0f172a"/>
    </svg>
  `;
  return sharp(Buffer.from(svgCard, 'utf8')).png().toBuffer();
}

describe('prahari free sharp image forensics & anti-duplicate hashing', () => {
  it('accepts sharp textured ID cards and rejects severely blurred duplicates', async () => {
    const crisp = await createTexturedCardPng();
    const crispResult = await analyzeImageForensics(crisp);

    expect(crispResult.passed).toBe(true);
    expect(crispResult.blurVariance).toBeGreaterThan(50);
    expect(() => assertDocumentQualityPassed('LICENSE_FRONT', crispResult)).not.toThrow();

    const blurred = await sharp(crisp).blur(14).png().toBuffer();
    const blurResult = await analyzeImageForensics(blurred);

    expect(blurResult.passed).toBe(false);
    expect(() => assertDocumentQualityPassed('LICENSE_FRONT', blurResult)).toThrow();
  });

  it('rejects flash-blown white glare and pitch-dark captures', async () => {
    const pureWhite = await sharp({
      create: { width: 640, height: 420, channels: 3, background: { r: 255, g: 255, b: 255 } },
    })
      .png()
      .toBuffer();

    const glareStats = await analyzeImageForensics(pureWhite);
    expect(() => assertDocumentQualityPassed('LICENSE_BACK', glareStats)).toThrow();

    const pureBlack = await sharp({
      create: { width: 640, height: 420, channels: 3, background: { r: 5, g: 5, b: 5 } },
    })
      .png()
      .toBuffer();

    const darkStats = await analyzeImageForensics(pureBlack);
    expect(() => assertDocumentQualityPassed('SELFIE', darkStats)).toThrow();
  });

  it('catches duplicate and visually similar re-uploads across KYC slots via dHash', async () => {
    const cardA = await createTexturedCardPng();
    const cardARecompressed = await sharp(cardA).webp({ quality: 72 }).toBuffer();

    const hashA = await computeDHash(cardA);
    const hashARecompressed = await computeDHash(cardARecompressed);
    expect(hammingDistanceHex(hashA, hashARecompressed)).toBeLessThanOrEqual(5);
    expect(() => hammingDistanceHex('zzzzzzzzzzzzzzzz', hashA)).toThrow();
        expect(() => hammingDistanceHex('zzzzzzzzzzzzzzzz', hashA)).toThrow();

    expect(() =>
      assertDistinctSlotImage({
        targetSlot: 'LICENSE_BACK',
        newSha256: 'different-sha256-after-reencode',
        newDHash: hashARecompressed,
        existingDocs: [{ slot: 'LICENSE_FRONT', sha256: 'sha-a', dHash: hashA }],
      }),
    ).toThrow();
  });
});

describe('prahari offline OCR claim extraction & comparison', () => {
  const sampleApplicant = {
    fullNameOnLicense: 'Rushi Hansora',
    licenseNumber: 'GJ-05 20200012345',
    dateOfBirth: new Date('2001-05-14T00:00:00.000Z'),
    licenseExpiry: new Date('2040-05-13T00:00:00.000Z'),
  };

  it('normalizes mixed date formats from OCR text', () => {
    expect(extractIsoDatesFromText('DOB: 14-05-2001 Valid Till 13/05/2040')).toEqual([
      '2001-05-14',
      '2040-05-13',
    ]);
  });

  it('marks all claims verified when confident OCR matches applicant details', async () => {
    const fakeProvider: KycOcrProvider = {
      async extractText() {
        return {
          available: true,
          confidence: 88.5,
          durationMs: 42,
          rawText:
            'DRIVING LICENCE GUJARAT\nDL No: GJ05 20200012345\nName: RUSHI HANSORA\nDOB: 14-05-2001\nValid Till: 13/05/2040',
        };
      },
    };

    const card = await createTexturedCardPng();
    const report = await runPrahariKycOcrCheck(card, sampleApplicant, fakeProvider);

    expect(report.verdict).toBe('verified');
    expect(report.claims.every((c) => c.status === 'verified')).toBe(true);
    // Ensure raw full license is masked inside stored report
    expect(JSON.stringify(report)).not.toContain('GJ0520200012345');
  });

  it('flags mismatches clearly when OCR reads conflicting expiry or license number', () => {
    const report = compareKycClaims(sampleApplicant, {
      available: true,
      confidence: 82.0,
      durationMs: 35,
      rawText:
        'DL No: GJ01 20190099999\nName: RUSHI HANSORA\nDOB: 14-05-2001\nValid Till: 01/02/2026',
    });

    expect(report.verdict).toBe('flagged');
    expect(report.claims.find((c) => c.field === 'licenseNumber')?.status).toBe('mismatch');
    expect(report.claims.find((c) => c.field === 'licenseExpiry')?.status).toBe('mismatch');
    expect(report.claims.find((c) => c.field === 'licenseExpiry')?.detectedValue).toBe(
      '2026-02-01',
    );
  });

  it('degrades gracefully to unverified without throwing when OCR fails or has low confidence', () => {
    const report = compareKycClaims(sampleApplicant, {
      available: false,
      confidence: 0,
      durationMs: 8001,
      rawText: '',
      reason: 'OCR_TIMEOUT',
    });

    expect(report.verdict).toBe('unverified');
    expect(report.notes).toBe('OCR_TIMEOUT');
    expect(report.claims.every((c) => c.status === 'unverifiable')).toBe(true);
  });
});
