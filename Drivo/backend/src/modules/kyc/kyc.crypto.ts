// Added 2026-12-25 (Ticket KYC-01)
import crypto from 'node:crypto';
import { env } from '../../config/env';
import { AppError } from '../../utils/appError';

const AES_ALGO = 'aes-256-gcm';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const PAYLOAD_VERSION = 'v1';

interface KycKeyPair {
  encKey: Buffer;
  hashKey: Buffer;
}

let cachedKeyPair: KycKeyPair | null = null;
let cachedSeedFingerprint = '';

function deriveKey32(rawSecret: string, domain: string): Buffer {
  // Normalize arbitrary-length configured secrets into an exact 256-bit key
  if (/^[0-9a-fA-F]{64}$/.test(rawSecret)) {
    return Buffer.from(rawSecret, 'hex');
  }
  return crypto.createHmac('sha256', rawSecret).update(domain).digest();
}

function getKycKeys(): KycKeyPair {
  const encSecret = env.KYC_ENCRYPTION_KEY;
  const hashSecret = env.KYC_HASH_KEY;
  const fingerprint = `${env.NODE_ENV}:${encSecret}:${hashSecret}:${env.JWT_ACCESS_SECRET}`;

  if (cachedKeyPair && cachedSeedFingerprint === fingerprint) {
    return cachedKeyPair;
  }

  if (env.NODE_ENV === 'production' && (!encSecret || !hashSecret)) {
    throw new AppError('KYC cryptographic keys are not configured', 500, 'SERVER_MISCONFIGURED');
  }

  const resolvedEncSeed = encSecret || env.JWT_ACCESS_SECRET;
  const resolvedHashSeed = hashSecret || env.JWT_ACCESS_SECRET;

  cachedKeyPair = {
    encKey: deriveKey32(resolvedEncSeed, 'drivo:kyc:aes256gcm:v1'),
    hashKey: deriveKey32(resolvedHashSeed, 'drivo:kyc:blind-index:v1'),
  };
  cachedSeedFingerprint = fingerprint;
  return cachedKeyPair;
}

/** Uppercases and removes spaces/hyphens so lookup & hashing are format-invariant. */
export function normalizeLicenseNumber(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '');
}

/** Masks middle characters so logs and summary views never leak full DL numbers. */
export function maskLicenseNumber(raw: string): string {
  const normalized = normalizeLicenseNumber(raw);
  if (normalized.length <= 6) {
    return '••••••';
  }
  const hiddenCount = normalized.length - 8;
  if (hiddenCount <= 0) {
    return `${normalized.slice(0, 2)}${'•'.repeat(normalized.length - 4)}${normalized.slice(-2)}`;
  }
  return `${normalized.slice(0, 4)}${'•'.repeat(hiddenCount)}${normalized.slice(-4)}`;
}

/** Computes a deterministic keyed HMAC-SHA256 blind index for duplicate/ban checks. */
export function hashLicenseForLookup(rawLicense: string): string {
  const normalized = normalizeLicenseNumber(rawLicense);
  if (!normalized) {
    throw new AppError('License number cannot be empty', 422, 'VALIDATION_ERROR');
  }
  const { hashKey } = getKycKeys();
  return crypto.createHmac('sha256', hashKey).update(normalized).digest('hex');
}

/** Encrypts sensitive KYC PII using AES-256-GCM with a unique 96-bit IV per value. */
export function encryptPii(plaintext: string): string {
  const normalized = plaintext.trim();
  if (!normalized) {
    throw new AppError('Cannot encrypt empty PII value', 422, 'VALIDATION_ERROR');
  }

  const { encKey } = getKycKeys();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(AES_ALGO, encKey, iv, { authTagLength: AUTH_TAG_BYTES });
  const encrypted = Buffer.concat([cipher.update(normalized, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    PAYLOAD_VERSION,
    iv.toString('base64url'),
    authTag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join(':');
}

/** Decrypts AES-256-GCM PII payloads and throws explicitly if integrity verification fails. */
export function decryptPii(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== PAYLOAD_VERSION) {
    throw new AppError('Corrupted encrypted KYC payload format', 500, 'KYC_DECRYPT_FAILED');
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, 'base64url');
  const authTag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(dataB64, 'base64url');
  if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES) {
    throw new AppError('Invalid encrypted KYC metadata lengths', 500, 'KYC_DECRYPT_FAILED');
  }
  try {
    const { encKey } = getKycKeys();
    const decipher = crypto.createDecipheriv(AES_ALGO, encKey, iv, {
      authTagLength: AUTH_TAG_BYTES,
    });
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    throw new AppError('Failed to verify or decrypt KYC data', 500, 'KYC_DECRYPT_FAILED');
  }
}
