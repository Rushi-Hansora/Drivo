'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { DRIVO_EASE } from '@/components/motion/motion-primitives';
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

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="drivo-global-loader"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: DRIVO_EASE }}
        >
          <DrivoLoader
            fullScreen
            showLabel
            label={isInitializing ? 'Loading Drivo...' : 'Loading...'}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
