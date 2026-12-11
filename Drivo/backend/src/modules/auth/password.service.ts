import argon2 from 'argon2';
import { env } from '../../config/env';
import { AppError } from '../../utils/appError';
import { COMMON_PASSWORDS } from './common-passwords';

const ARGON2_OPTIONS: argon2.HashOptions & { raw: false } = {
  type: argon2.argon2id,
  memoryCost: env.ARGON2_MEMORY_KIB,
  timeCost: env.ARGON2_TIME_COST,
  parallelism: env.ARGON2_PARALLELISM,
  raw: false,
};

// Dummy hash computed once at startup for constant-time missing-user/null-hash checks.
const dummyHashPromise: Promise<string> = argon2.hash(
  'Drivo-Dummy-Startup-Verification-String-2026',
  ARGON2_OPTIONS,
);

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export async function verifyAgainstDummy(password: string): Promise<void> {
  const dummyHash = await dummyHashPromise;
  try {
    await argon2.verify(dummyHash, password);
  } catch {
    // Intentionally ignore dummy verification errors.
  }
}

export function needsPasswordRehash(hash: string): boolean {
  return argon2.needsRehash(hash, ARGON2_OPTIONS);
}

export function validatePasswordPolicy(password: string, email?: string): void {
  if (password.length < 12 || password.length > 128) {
    throw new AppError('Password must be between 12 and 128 characters', 400, 'VALIDATION_ERROR');
  }

  const normalizedPassword = password.toLowerCase();
  if (COMMON_PASSWORDS.has(normalizedPassword)) {
    throw new AppError(
      'Password is too common. Please choose a stronger password.',
      400,
      'VALIDATION_ERROR',
    );
  }

  if (email) {
    const localPart = email.split('@')[0]?.trim().toLowerCase() ?? '';
    if (localPart.length >= 3 && normalizedPassword.includes(localPart)) {
      throw new AppError('Password must not contain your email username', 400, 'VALIDATION_ERROR');
    }
  }
}
