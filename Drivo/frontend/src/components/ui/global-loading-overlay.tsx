'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useSyncExternalStore } from 'react';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { getActiveRequestCount, subscribeGlobalLoading } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-store';
import {
  isRouteTransitionPending,
  startRouteTransition,
  stopRouteTransition,
  subscribeRouteTransition,
} from '@/lib/navigation/route-loading';

const PROTECTED_PREFIXES = ['/customer', '/owner', '/admin', '/account'];

function RouteTransitionWatcher() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() ?? '';

  // Clear active transition overlay whenever URL path or query settles
  useEffect(() => {
    stopRouteTransition();
  }, [pathname, searchKey]);

  return null;
}

export function GlobalLoadingOverlay() {
  const pathname = usePathname();
  const pendingRequests = useSyncExternalStore(
    subscribeGlobalLoading,
    getActiveRequestCount,
    () => 0,
  );
  const isRoutePending = useSyncExternalStore(
    subscribeRouteTransition,
    isRouteTransitionPending,
    () => false,
  );
  const { isInitializing } = useAuth();

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const handleDocumentClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      const anchor = target.closest('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) {
        return;
      }
      if (
        anchor.hasAttribute('download') ||
        anchor.hasAttribute('data-no-route-loader') ||
        (anchor.target && anchor.target !== '_self')
      ) {
        return;
      }

      const rawHref = anchor.getAttribute('href');
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
        return;
      }

      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        if (nextUrl.origin !== window.location.origin) {
          return;
        }
        const currentUrl = new URL(window.location.href);
        // Same-page hash navigation does not perform a Next.js route transition
        if (nextUrl.pathname === currentUrl.pathname && nextUrl.search === currentUrl.search) {
          return;
        }
        startRouteTransition();
      } catch {
        // Ignore malformed URLs safely
      }
    };

    const handlePopState = () => {
      stopRouteTransition();
    };

    document.addEventListener('click', handleDocumentClick, true);
    window.addEventListener('popstate', handlePopState);
    return () => {
      document.removeEventListener('click', handleDocumentClick, true);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const isProtectedPath = PROTECTED_PREFIXES.some((prefix) => pathname?.startsWith(prefix));
  const isVisible = pendingRequests > 0 || isRoutePending || (isInitializing && isProtectedPath);

  const label = isRoutePending
    ? 'Opening page...'
    : isInitializing
      ? 'Loading Drivo...'
      : 'Loading...';

  return (
    <>
      <Suspense fallback={null}>
        <RouteTransitionWatcher />
      </Suspense>
      {isVisible && (
        <div className="transition-opacity duration-200">
          <DrivoLoader fullScreen showLabel label={label} />
        </div>
      )}
    </>
  );
}
