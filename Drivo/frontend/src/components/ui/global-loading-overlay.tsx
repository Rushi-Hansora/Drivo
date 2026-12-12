'use client';

import { useSyncExternalStore } from 'react';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { getActiveRequestCount, subscribeGlobalLoading } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-store';

export function GlobalLoadingOverlay() {
  const pendingRequests = useSyncExternalStore(
    subscribeGlobalLoading,
    getActiveRequestCount,
    () => 0,
  );
  const { isInitializing } = useAuth();

  if (pendingRequests === 0 && !isInitializing) {
    return null;
  }

  return (
    <DrivoLoader
      fullScreen
      showLabel
      label={isInitializing ? 'Loading Drivo...' : 'Loading...'}
    />
  );
}
