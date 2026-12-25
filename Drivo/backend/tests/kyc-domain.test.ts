// Added 2026-12-25 (Ticket KYC-01)
import { describe, expect, it } from 'vitest';
import {
  decryptPii,
  encryptPii,
  hashLicenseForLookup,
  maskLicenseNumber,
  normalizeLicenseNumber,
} from '../src/modules/kyc/kyc.crypto';
import {
  computeCompletedYears,
  ownerVerifyBookingKycSchema,
  submitKycSchema,
} from '../src/modules/kyc/kyc.schemas';

function buildValidKycPayload() {
  const futureExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const pastIssue = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const adultDob = new Date(Date.now() - 25 * 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  return {
    fullNameOnLicense: 'Rushi Hansora',
    dateOfBirth: adultDob,
    phone: '+91 9876543210',
    addressLine: '42 University Road, Navrangpura',
    city: 'Ahmedabad',
    state: 'Gujarat',
    postalCode: '380009',
    licenseNumber: 'GJ-05 20200012345',
    licenseIssuingState: 'Gujarat',
    licenseVehicleClass: 'LMV' as const,
    licenseIssueDate: pastIssue,
    licenseExpiry: futureExpiry,
    secondaryIdType: 'AADHAAR_MASKED' as const,
    secondaryIdLast4: '9012',
    emergencyContactName: 'Rajesh Hansora',
    emergencyContactPhone: '+91 9825012345',
    emergencyContactRel: 'PARENT' as const,
    consentAccepted: true as const,
  };
}

describe('kyc crypto & blind-index utilities', () => {
  it('normalizes and masks driving license numbers safely', () => {
    expect(normalizeLicenseNumber(' gj-05 2020-0012345 ')).toBe('GJ0520200012345');
    expect(maskLicenseNumber('GJ-05 20200012345')).toBe('GJ05•••••••2345');
  });

  it('encrypts with random IVs and verifies payload integrity on decrypt', () => {
    const first = encryptPii('GJ0520200012345');
    const second = encryptPii('GJ0520200012345');

    expect(first).not.toBe(second);
    expect(decryptPii(first)).toBe('GJ0520200012345');
    expect(decryptPii(second)).toBe('GJ0520200012345');

    const tampered = `${first.slice(0, -4)}AAAA`;
    expect(() => decryptPii(tampered)).toThrow();
  });

  it('produces format-invariant HMAC blind hashes for duplicate license checks', () => {
    const a = hashLicenseForLookup('gj 05 2020 0012345');
    const b = hashLicenseForLookup('GJ-05-20200012345');
    expect(a).toBe(b);
    expect(a).toHaveLength(64);
  });
});

describe('kyc validation schemas & eligibility bounds', () => {
  it('accepts a valid full rental KYC payload', () => {
    const result = submitKycSchema.safeParse(buildValidKycPayload());
    expect(result.success).toBe(true);
  });

  it('computes exact calendar years across birthday boundaries', () => {
    const ref = new Date('2026-12-25T00:00:00.000Z');
    expect(computeCompletedYears(new Date('2008-12-25T00:00:00.000Z'), ref)).toBe(18);
    expect(computeCompletedYears(new Date('2008-12-26T00:00:00.000Z'), ref)).toBe(17);
  });

  it('rejects applicants under minimum legal driving age (18)', () => {
    const underage = {
      ...buildValidKycPayload(),
      dateOfBirth: new Date(Date.now() - 17 * 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    };
    const result = submitKycSchema.safeParse(underage);
    expect(result.success).toBe(false);
  });

  it('rejects expired license, full Aadhaar input, and identical emergency phone', () => {
    const expired = submitKycSchema.safeParse({
      ...buildValidKycPayload(),
      licenseExpiry: new Date(Date.now() - 86_400_000).toISOString().slice(0, 10),
    });
    expect(expired.success).toBe(false);

    const fullAadhaar = submitKycSchema.safeParse({
      ...buildValidKycPayload(),
      secondaryIdLast4: '123456789012',
    });
    expect(fullAadhaar.success).toBe(false);

    const sameEmergencyPhone = submitKycSchema.safeParse({
      ...buildValidKycPayload(),
      emergencyContactPhone: '98765-43210',
    });
    expect(sameEmergencyPhone.success).toBe(false);
  });

  it('requires detailed notes when Owner flags customer KYC at handover', () => {
    expect(ownerVerifyBookingKycSchema.safeParse({ decision: 'VERIFIED' }).success).toBe(true);
    expect(ownerVerifyBookingKycSchema.safeParse({ decision: 'FLAGGED' }).success).toBe(false);
    expect(
      ownerVerifyBookingKycSchema.safeParse({
        decision: 'FLAGGED',
        notes: 'Selfie face does not match front driving license portrait.',
      }).success,
    ).toBe(true);
  });
});
