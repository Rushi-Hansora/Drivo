'use client';

import { LazyMotion, MotionConfig } from 'motion/react';
import { type ReactNode, useEffect, useState } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { getSavedMotionPref, type MotionPref, parseMotionPref } from '@/lib/motion/motion-pref';

const loadFeatures = () => import('./features').then((mod) => mod.default);

export function AppMotionProvider({
  children,
  pref,
}: {
  children: ReactNode;
  pref?: MotionPref;
}) {
  const [activePref, setActivePref] = useState<MotionPref>(pref ?? 'system');

  useEffect(() => {
    if (pref !== undefined) {
      setActivePref(pref);
      return undefined;
    }
    setActivePref(getSavedMotionPref());
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<MotionPref>).detail;
      setActivePref(parseMotionPref(detail));
    };
    window.addEventListener('drivo:motion-pref', handler);
    return () => window.removeEventListener('drivo:motion-pref', handler);
  }, [pref]);

  const resolvedPref = pref ?? activePref;
  const reducedMotion =
    resolvedPref === 'reduced' ? 'always' : resolvedPref === 'full' ? 'never' : 'user';

  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion={reducedMotion}>
        {children}
        <Toaster />
      </MotionConfig>
    </LazyMotion>
  );
}
