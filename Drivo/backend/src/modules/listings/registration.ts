const STANDARD_INDIAN_REG_REGEX = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$/;
const BHARAT_SERIES_REG_REGEX = /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/;

/** Normalizes a vehicle registration number: trimmed, uppercase, no spaces or hyphens. */
export function normalizeRegistrationNumber(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '');
}

/** Validates normalized Indian state/UT or Bharat-series registration numbers. */
export function isValidIndianRegistrationNumber(raw: string): boolean {
  const normalized = normalizeRegistrationNumber(raw);
  return STANDARD_INDIAN_REG_REGEX.test(normalized) || BHARAT_SERIES_REG_REGEX.test(normalized);
}

/** Masks middle letters/digits for public vehicle responses (e.g., GJ05AB1234 -> GJ05••1234). */
export function maskRegistrationNumber(raw: string): string {
  const normalized = normalizeRegistrationNumber(raw);
  if (normalized.length <= 4) {
    return '••••';
  }
  if (normalized.length < 8) {
    return `${normalized.slice(0, 2)}••${normalized.slice(-2)}`;
  }
  return `${normalized.slice(0, 4)}••${normalized.slice(-4)}`;
}
