'use client';

import 'lenis/dist/lenis.css';
import type Lenis from 'lenis';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { ScrollTrigger } from '@/lib/motion/gsap';
import { mountDrivoLenis } from '@/lib/motion/lenis';

/**
 * Scoped smooth-scroll provider for public showcase routes (`/` and `/cars`).
 * Synchronizes Lenis with GSAP ScrollTrigger and honors OS / `drivo_motion` reduced-motion.
 */
export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    let handle = mountDrivoLenis();
    lenisRef.current = handle.lenis;

    const remount = () => {
      handle.destroy();
      handle = mountDrivoLenis();
      lenisRef.current = handle.lenis;
      ScrollTrigger.refresh();
    };

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    window.addEventListener('drivo:motion-pref', remount);
    mediaQuery.addEventListener('change', remount);

    return () => {
      window.removeEventListener('drivo:motion-pref', remount);
      mediaQuery.removeEventListener('change', remount);
      handle.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    lenisRef.current?.reset();
    ScrollTrigger.refresh();
  }, [pathname]);

  return <>{children}</>;
}
