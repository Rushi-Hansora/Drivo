import type { UserRole } from './types';

export function getDefaultDashboardForRole(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'STAFF':
      return '/staff';
    case 'CUSTOMER':
    default:
      return '/customer';
  }
}

/**
 * Validates redirect targets so only relative app paths are accepted (prevents open redirects).
 */
export function sanitizeNextPath(rawNext: string | null | undefined, fallback: string): string {
  if (!rawNext) {
    return fallback;
  }

  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }

  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    return fallback;
  }

  return trimmed;
}
