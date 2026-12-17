'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { type RefObject, useEffect, useRef } from 'react';
import { isReducedMotionActive } from './motion-pref';
import { dur, stagger } from './tokens';

let pluginsRegistered = false;

/**
 * Registers GSAP core plugins (ScrollTrigger + @gsap/react useGSAP) once on the client.
 * Safe to invoke from client components and SSR environments (no-op on server).
 */
export function ensureGsapRegistered(): void {
  if (typeof window === 'undefined' || pluginsRegistered) {
    return;
  }
  gsap.registerPlugin(ScrollTrigger, useGSAP);
  pluginsRegistered = true;
}

/** Converts a millisecond token from `tokens.ts` into seconds for GSAP timelines. */
export function durSec(ms: number): number {
  return Number((ms / 1000).toFixed(3));
}

/** GSAP-normalized duration map derived directly from `dur` tokens in `tokens.ts`. */
export const gsapDur = {
  instant: durSec(dur.instant),
  fast: durSec(dur.fast),
  base: durSec(dur.base),
  moderate: durSec(dur.moderate),
  slow: durSec(dur.slow),
  expressive: durSec(dur.expressive),
} as const;

/** GSAP easing presets aligned with Drivo's arrive/leave/move easing family. */
export const gsapEase = {
  out: 'power3.out',
  in: 'power2.in',
  io: 'power2.inOut',
  none: 'none',
} as const;

/**
 * Computes a per-item stagger (in seconds) capped so the last item starts
 * within `maxTotal` seconds, preventing sluggish long-list cascades.
 */
export function cappedStagger(
  itemCount: number,
  stepSec: number = stagger.card,
  maxTotalSec: number = stagger.maxTotal,
): number {
  if (itemCount <= 1) {
    return stepSec;
  }
  return Math.min(stepSec, Number((maxTotalSec / (itemCount - 1)).toFixed(4)));
}

export interface DrivoGsapOptions {
  scope?: RefObject<HTMLElement | null>;
  dependencies?: unknown[];
  /** Invoked when the user switches the `drivo_motion` cookie preference live. */
  onReducedMotionChange?: (reduced: boolean) => void;
}

export type DrivoGsapCallback = (ctx: {
  gsap: typeof gsap;
  ScrollTrigger: typeof ScrollTrigger;
  reducedMotion: boolean;
}) => void;

/**
 * Scoped GSAP hook using `gsap.context()` inside `useEffect` (safe with Next.js 15
 * streaming hydration) with automatic plugin registration and Drivo reduced-motion awareness.
 */
export function useDrivoGsap(callback: DrivoGsapCallback, options: DrivoGsapOptions = {}): void {
  const { scope, dependencies = [], onReducedMotionChange } = options;
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    ensureGsapRegistered();
    const ctx = gsap.context(() => {
      callbackRef.current({
        gsap,
        ScrollTrigger,
        reducedMotion: isReducedMotionActive(),
      });
    }, scope?.current ?? undefined);

    const handlePrefChange = () => {
      onReducedMotionChange?.(isReducedMotionActive());
      ScrollTrigger.refresh();
    };
    if (onReducedMotionChange) {
      window.addEventListener('drivo:motion-pref', handlePrefChange);
    }

    return () => {
      if (onReducedMotionChange) {
        window.removeEventListener('drivo:motion-pref', handlePrefChange);
      }
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, onReducedMotionChange, ...dependencies]);
}

export { gsap, ScrollTrigger, useGSAP };
