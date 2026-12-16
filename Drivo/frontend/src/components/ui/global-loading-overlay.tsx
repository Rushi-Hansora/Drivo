'use client';

import { usePathname } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { getActiveRequestCount, subscribeGlobalLoading } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-store';

const PROTECTED_PREFIXES = ['/customer', '/owner', '/admin', '/account'];

export function GlobalLoadingOverlay() {
  const pathname = usePathname();
  const pendingRequests = useSyncExternalStore(
    subscribeGlobalLoading,
    getActiveRequestCount,
    () => 0,
  );
  const { isInitializing } = useAuth();

  const isProtectedPath = PROTECTED_PREFIXES.some((prefix) => pathname?.startsWith(prefix));
  const isVisible = pendingRequests > 0 || (isInitializing && isProtectedPath);

  if (!isVisible) {
    return null;
  }

  return (
    <div className="transition-opacity duration-200">
      <DrivoLoader
        fullScreen
        showLabel
        label={isInitializing ? 'Loading Drivo...' : 'Loading...'}
      />
    </div>
  );
}
