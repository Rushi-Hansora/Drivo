// Added 2026-12-29 (Ticket KYC-03)
import path from 'node:path';
import sharp from 'sharp';
import type { Worker as TesseractWorker } from 'tesseract.js';
import { env } from '../../config/env';
import { maskLicenseNumber, normalizeLicenseNumber } from './kyc.crypto';

const OCR_TIMEOUT_MS = 8_000;
const OCR_MIN_CONFIDENCE = 55;

export type PrahariClaimStatus = 'verified' | 'mismatch' | 'unverifiable';
export type PrahariVerdict = 'verified' | 'partial' | 'flagged' | 'unverified';

export interface PrahariKycClaim {
  id: string;
  field: 'licenseNumber' | 'licenseExpiry' | 'dateOfBirth' | 'fullNameOnLicense';
  label: string;
  status: PrahariClaimStatus;
  expectedMasked: string;
  detectedValue?: string;
}

export interface PrahariKycReport {
  generatedAt: string;
  verdict: PrahariVerdict;
  ocrAvailable: boolean;
  ocrConfidence: number;
  durationMs: number;
  claims: PrahariKycClaim[];
  notes?: string;
}

export interface OcrExtractionResult {
  available: boolean;
  rawText: string;
  confidence: number;
  durationMs: number;
  reason?: string;
}

export interface KycOcrProvider {
  extractText(imageBuffer: Buffer): Promise<OcrExtractionResult>;
}

let ocrBusy = false;
const ocrQueue: Array<() => void> = [];

async function withSingleOcrPermit<T>(fn: () => Promise<T>): Promise<T> {
  if (ocrBusy) {
    await new Promise<void>((resolve) => {
      ocrQueue.push(resolve);
    });
  }
  ocrBusy = true;
  try {
    return await fn();
  } finally {
    ocrBusy = false;
    const next = ocrQueue.shift();
    if (next) {
      next();
    }
  }
}

/** Preprocesses Driving License buffers (grayscale + contrast normalize + sharpen) for higher OCR recall. */
export async function preprocessImageForOcr(imageBuffer: Buffer): Promise<Buffer> {
  return sharp(imageBuffer)
    .grayscale()
    .normalize()
    .sharpen()
    .resize({ width: 1400, withoutEnlargement: true })
    .png()
    .toBuffer();
}

export class TesseractKycOcrProvider implements KycOcrProvider {
  async extractText(imageBuffer: Buffer): Promise<OcrExtractionResult> {
    const started = Date.now();
    if (!env.PRAHARI_OCR_ENABLED) {
      return {
        available: false,
        rawText: '',
        confidence: 0,
        durationMs: 0,
        reason: 'PRAHARI_OCR_ENABLED=false',
      };
    }

    return withSingleOcrPermit(async () => {
      let worker: TesseractWorker | null = null;
      let timeoutId: ReturnType<typeof setTimeout> | undefined;

      try {
        const prepared = await preprocessImageForOcr(imageBuffer);
        const { createWorker } = await import('tesseract.js');
        const cachePath = path.resolve(path.resolve(env.UPLOAD_DIR), '..', '.tesseract-cache');

        worker = await createWorker('eng', 1, {
          cachePath,
          logger: () => undefined,
        });

        const timeoutPromise = new Promise<never>((_resolve, reject) => {
          timeoutId = setTimeout(() => reject(new Error('OCR_TIMEOUT')), OCR_TIMEOUT_MS);
        });

        const recognizePromise = worker.recognize(prepared);
        recognizePromise.catch(() => undefined);

        const result = await Promise.race([recognizePromise, timeoutPromise]);
        return {
          available: true,
          rawText: result.data.text ?? '',
          confidence: Number((result.data.confidence ?? 0).toFixed(1)),
          durationMs: Date.now() - started,
        };
      } catch (err) {
        return {
          available: false,
          rawText: '',
          confidence: 0,
          durationMs: Date.now() - started,
          reason: err instanceof Error ? err.message : 'OCR_FAILED',
        };
      } finally {
        if (timeoutId !== undefined) {
          clearTimeout(timeoutId);
        }
        if (worker) {
          await worker.terminate().catch(() => undefined);
        }
      }
    });
  }
}

export const defaultKycOcrProvider: KycOcrProvider = new TesseractKycOcrProvider();

function toUtcIsoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    return null;
  }
  return dt.toISOString().slice(0, 10);
}

/** Extracts normalized YYYY-MM-DD dates from common DD/MM/YYYY, DD-MM-YYYY, and ISO strings. */
export function extractIsoDatesFromText(rawText: string): string[] {
  const found = new Set<string>();

  for (const m of rawText.matchAll(/\b(\d{2})[/.-](\d{2})[/.-](\d{4})\b/g)) {
    const iso = toUtcIsoDate(Number(m[3]), Number(m[2]), Number(m[1]));
    if (iso) {
      found.add(iso);
    }
  }

  for (const m of rawText.matchAll(/\b(\d{4})[/.-](\d{2})[/.-](\d{2})\b/g)) {
    const iso = toUtcIsoDate(Number(m[1]), Number(m[2]), Number(m[3]));
    if (iso) {
      found.add(iso);
    }
  }

  return Array.from(found);
}

function extractCandidateLicenses(rawText: string): string[] {
  const candidates = new Set<string>();
  const dlPattern = /\b[A-Z]{2}[\s-]?\d{2}[\s-]?(?:19|20)\d{2}[\s-]?\d{5,8}\b/gi;
  for (const match of rawText.matchAll(dlPattern)) {
    candidates.add(normalizeLicenseNumber(match[0]));
  }
  return Array.from(candidates);
}

function extractLabeledDobIso(rawText: string): string | null {
  const m = rawText.match(
    /(?:D\.?O\.?B\.?|BIRTH|DATE OF BIRTH)[:\s-]*(\d{2}[/.-]\d{2}[/.-]\d{4}|\d{4}[/.-]\d{2}[/.-]\d{2})/i,
  );
  if (!m) {
    return null;
  }
  return extractIsoDatesFromText(m[1]!)[0] ?? null;
}

function normalizeNameTokens(name: string): string[] {
  const stopwords = new Set(['MR', 'MRS', 'MS', 'DR', 'SHRI', 'SMT']);
  return name
    .toUpperCase()
    .replace(/[^A-Z\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !stopwords.has(token));
}

/** Matches frontend verify-state.ts verdictOf() semantics cleanly across claims. */
export function computePrahariVerdict(claims: readonly PrahariKycClaim[]): PrahariVerdict {
  if (claims.some((c) => c.status === 'mismatch')) {
    return 'flagged';
  }
  const verifiedCount = claims.filter((c) => c.status === 'verified').length;
  if (verifiedCount === 0) {
    return 'unverified';
  }
  return verifiedCount === claims.length ? 'verified' : 'partial';
}

export interface ExpectedKycClaimsInput {
  fullNameOnLicense: string;
  licenseNumber: string;
  dateOfBirth: Date;
  licenseExpiry: Date;
}

/** Cross-checks applicant form values against extracted OCR text without hallucinating guesses. */
export function compareKycClaims(
  expected: ExpectedKycClaimsInput,
  ocr: OcrExtractionResult,
): PrahariKycReport {
  const rawUpper = ocr.rawText.toUpperCase();
  const compactOcrAlphaNum = rawUpper.replace(/[^A-Z0-9]/g, '');
  const confident = ocr.available && ocr.confidence >= OCR_MIN_CONFIDENCE;

  const expectedLicenseNorm = normalizeLicenseNumber(expected.licenseNumber);
  const expectedLicenseMasked = maskLicenseNumber(expectedLicenseNorm);
  const candidateLicenses = extractCandidateLicenses(rawUpper);

  let licenseStatus: PrahariClaimStatus = 'unverifiable';
  let detectedLicense: string | undefined;
  if (compactOcrAlphaNum.includes(expectedLicenseNorm)) {
    licenseStatus = 'verified';
    detectedLicense = expectedLicenseMasked;
  } else if (confident && candidateLicenses.length > 0) {
    licenseStatus = 'mismatch';
    detectedLicense = maskLicenseNumber(candidateLicenses[0]!);
  }

  const allDates = extractIsoDatesFromText(ocr.rawText);
  const expectedDobIso = expected.dateOfBirth.toISOString().slice(0, 10);
  const expectedExpiryIso = expected.licenseExpiry.toISOString().slice(0, 10);
  const labeledDob = extractLabeledDobIso(ocr.rawText);

  let dobStatus: PrahariClaimStatus = 'unverifiable';
  let detectedDob: string | undefined;
  if (allDates.includes(expectedDobIso)) {
    dobStatus = 'verified';
    detectedDob = expectedDobIso;
  } else if (confident && labeledDob && labeledDob !== expectedDobIso) {
    dobStatus = 'mismatch';
    detectedDob = labeledDob;
  }

  let expiryStatus: PrahariClaimStatus = 'unverifiable';
  let detectedExpiry: string | undefined;
  if (allDates.includes(expectedExpiryIso)) {
    expiryStatus = 'verified';
    detectedExpiry = expectedExpiryIso;
  } else if (confident) {
    const expiryCandidates = allDates.filter(
      (d) => d !== expectedDobIso && d !== labeledDob && d >= '2020-01-01',
    );
    if (expiryCandidates.length === 1) {
      expiryStatus = 'mismatch';
      detectedExpiry = expiryCandidates[0];
    }
  }

  const expectedNameTokens = normalizeNameTokens(expected.fullNameOnLicense);
  const ocrWordSet = new Set(normalizeNameTokens(rawUpper));
  const matchedNameCount = expectedNameTokens.filter((t) => ocrWordSet.has(t)).length;
  const nameRecall =
    expectedNameTokens.length > 0 ? matchedNameCount / expectedNameTokens.length : 0;

  let nameStatus: PrahariClaimStatus = 'unverifiable';
  if (nameRecall >= 0.75) {
    nameStatus = 'verified';
  } else if (
    confident &&
    expectedNameTokens.length >= 2 &&
    matchedNameCount === 0 &&
    ocrWordSet.size >= 4
  ) {
    nameStatus = 'mismatch';
  }

  const claims: PrahariKycClaim[] = [
    {
      id: 'kyc-claim-dl',
      field: 'licenseNumber',
      label: 'Driving License Number',
      status: licenseStatus,
      expectedMasked: expectedLicenseMasked,
      ...(detectedLicense ? { detectedValue: detectedLicense } : {}),
    },
    {
      id: 'kyc-claim-expiry',
      field: 'licenseExpiry',
      label: 'License Validity / Expiry',
      status: expiryStatus,
      expectedMasked: expectedExpiryIso,
      ...(detectedExpiry ? { detectedValue: detectedExpiry } : {}),
    },
    {
      id: 'kyc-claim-dob',
      field: 'dateOfBirth',
      label: 'Date of Birth',
      status: dobStatus,
      expectedMasked: expectedDobIso,
      ...(detectedDob ? { detectedValue: detectedDob } : {}),
    },
    {
      id: 'kyc-claim-name',
      field: 'fullNameOnLicense',
      label: 'Legal Name Match',
      status: nameStatus,
      expectedMasked: expected.fullNameOnLicense.trim(),
    },
  ];

  return {
    generatedAt: new Date().toISOString(),
    verdict: computePrahariVerdict(claims),
    ocrAvailable: ocr.available,
    ocrConfidence: ocr.confidence,
    durationMs: ocr.durationMs,
    claims,
    ...(ocr.reason ? { notes: ocr.reason } : {}),
  };
}

/** Runs OCR via the configured provider (or test mock) and compiles the claim report. */
export async function runPrahariKycOcrCheck(
  frontImageBuffer: Buffer,
  expected: ExpectedKycClaimsInput,
  provider: KycOcrProvider = defaultKycOcrProvider,
): Promise<PrahariKycReport> {
  const ocr = await provider.extractText(frontImageBuffer);
  return compareKycClaims(expected, ocr);
}
