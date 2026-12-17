'use client';

import type gsap from 'gsap';
import { isReducedMotionActive } from '@/lib/motion/motion-pref';

export type GsapModule = typeof gsap;

let cachedGsap: GsapModule | null = null;
let loadingPromise: Promise<GsapModule> | null = null;

/**
 * Dynamically loads GSAP core strictly on the client after first paint so
 * authentication forms render immediately with zero initial GSAP blocking.
 */
export async function loadAuthGsap(): Promise<GsapModule> {
  if (cachedGsap) {
    return cachedGsap;
  }
  if (!loadingPromise) {
    loadingPromise = import('gsap').then((mod) => {
      cachedGsap = mod.default ?? (mod as unknown as GsapModule);
      return cachedGsap;
    });
  }
  return loadingPromise;
}

/**
 * True when 3D pointer tilt/parallax should stay inactive:
 * reduced motion, touch/coarse pointers, viewports below 1024 px, or hidden document.
 */
export function isAuthTiltDisabled(): boolean {
  if (typeof window === 'undefined') {
    return true;
  }
  if (isReducedMotionActive()) {
    return true;
  }
  if (document.hidden) {
    return true;
  }
  if (window.matchMedia('(hover: none), (pointer: coarse)').matches) {
    return true;
  }
  return window.innerWidth < 1024;
}

export interface RoleTurnOptions {
  target: HTMLElement | null;
  onMidpoint: () => void;
  onComplete?: () => void;
}

/**
 * A-15: Orchestrates a brief 520 ms 3D Y-turn (0 -> 12deg -> 0) on the illustration
 * panel with image/copy swap at midpoint. Resolves synchronously when reduced motion applies.
 */
export async function runAuthRoleTurn({
  target,
  onMidpoint,
  onComplete,
}: RoleTurnOptions): Promise<() => void> {
  if (!target || isReducedMotionActive() || typeof window === 'undefined') {
    onMidpoint();
    onComplete?.();
    return () => {};
  }

  let aborted = false;
  let tl: gsap.core.Timeline | null = null;
  let midpointCalled = false;

  const cancel = () => {
    aborted = true;
    tl?.kill();
    if (!midpointCalled) {
      midpointCalled = true;
      onMidpoint();
    }
    if (target) {
      target.style.willChange = 'auto';
      target.style.transform = '';
    }
  };

  try {
    const g = await loadAuthGsap();
    if (aborted) {
      return cancel;
    }

    target.style.willChange = 'transform';
    tl = g.timeline({
      onComplete: () => {
        target.style.willChange = 'auto';
        g.set(target, { clearProps: 'transform' });
        onComplete?.();
      },
    });

    tl.to(target, {
      rotationY: 12,
      scale: 0.985,
      duration: 0.26,
      ease: 'power2.in',
      transformPerspective: 1100,
    })
      .add(() => {
        if (!midpointCalled) {
          midpointCalled = true;
          onMidpoint();
        }
      })
      .to(target, {
        rotationY: 0,
        scale: 1,
        duration: 0.26,
        ease: 'power3.out',
        transformPerspective: 1100,
      });
  } catch {
    cancel();
  }

  return cancel;
}
