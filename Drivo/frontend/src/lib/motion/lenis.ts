'use client';

import Lenis, { type LenisOptions } from 'lenis';
import { gsap, ScrollTrigger, ensureGsapRegistered } from './gsap';
import { getSavedMotionPref, isReducedMotionActive, type MotionPref } from './motion-pref';

/** Matches `--header-h: 68px` in globals.css so anchor scrolls clear the sticky Navbar. */
export const DRIVO_HEADER_OFFSET = -68;

let activeLenisInstance: Lenis | null = null;

/** Builds Lenis configuration tuned for Drivo public pages and reduced-motion rules. */
export function createDrivoLenisOptions(pref: MotionPref = 'system'): LenisOptions {
  return {
    lerp: 0.1,
    smoothWheel: true,
    syncTouch: false,
    anchors: { offset: DRIVO_HEADER_OFFSET },
    stopInertiaOnNavigate: true,
    respectReducedMotion: pref !== 'full',
  };
}

/** Returns the currently mounted Lenis instance, or `null` when inactive/reduced. */
export function getActiveLenis(): Lenis | null {
  return activeLenisInstance;
}

/**
 * Initializes Lenis on `window` synchronized with GSAP's `ScrollTrigger` and `gsap.ticker`.
 * Returns a deterministic teardown handle (`destroy`) safe for route-group unmounting.
 */
export function mountDrivoLenis(): { lenis: Lenis | null; destroy: () => void } {
  if (typeof window === 'undefined' || isReducedMotionActive()) {
    activeLenisInstance = null;
    return { lenis: null, destroy: () => {} };
  }

  ensureGsapRegistered();

  const lenis = new Lenis(createDrivoLenisOptions(getSavedMotionPref()));
  activeLenisInstance = lenis;

  lenis.on('scroll', ScrollTrigger.update);

  const tick = (time: number) => {
    lenis.raf(time * 1000);
  };
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  return {
    lenis,
    destroy: () => {
      gsap.ticker.remove(tick);
      lenis.off('scroll', ScrollTrigger.update);
      lenis.destroy();
      if (activeLenisInstance === lenis) {
        activeLenisInstance = null;
      }
    },
  };
}

export { Lenis };
