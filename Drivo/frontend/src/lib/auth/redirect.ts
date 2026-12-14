import type { UserRole } from './types';

export function getDefaultDashboardForRole(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'OWNER':
      return '/owner';
    case 'CUSTOMER':
    default:
      return '/customer';
  }
}

/**
 * Checks whether an internal path is permitted for the authenticated backend role.
 */
export function isPathAllowedForRole(path: string, role: UserRole): boolean {
  const cleanPath = (path.split('?')[0] ?? '/').split('#')[0] ?? '/';

  if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
    return role === 'ADMIN';
  }
  if (cleanPath === '/owner' || cleanPath.startsWith('/owner/')) {
    return role === 'OWNER';
  }
  if (cleanPath === '/customer' || cleanPath.startsWith('/customer/')) {
    return role === 'CUSTOMER';
  }
  if (
    cleanPath === '/login' ||
    cleanPath === '/signup' ||
    cleanPath === '/register' ||
    cleanPath === '/session-expired' ||
    cleanPath === '/unauthorized'
  ) {
    return false;
  }

  return true;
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

/**
 * Returns `rawNext` only if it is a safe internal path AND permitted for `role`.
 */
export function resolvePostLoginRedirect(
  rawNext: string | null | undefined,
  role: UserRole,
): string {
  const fallback = getDefaultDashboardForRole(role);
  const safePath = sanitizeNextPath(rawNext, fallback);
  return isPathAllowedForRole(safePath, role) ? safePath : fallback;
}
