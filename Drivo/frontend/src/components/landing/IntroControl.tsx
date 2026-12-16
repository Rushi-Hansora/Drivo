'use client';

import { useEffect } from 'react';
import { isReducedMotionActive } from '@/lib/motion/motion-pref';

export function IntroControl() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const forceAlways = params.get('intro') === 'always';
    const navEntry = performance.getEntriesByType?.('navigation')?.[0] as
      | PerformanceNavigationTiming
      | undefined;
    const isReload = navEntry?.type === 'reload';
    const reducedMotion = isReducedMotionActive();
    const alreadyPlayed = !forceAlways && !isReload && sessionStorage.getItem('drivo:intro') === '1';

    if (reducedMotion || alreadyPlayed) {
      document.documentElement.dataset.intro = 'done';
      return undefined;
    }

    document.documentElement.removeAttribute('data-intro');
    let finished = false;

    const finishIntro = () => {
      if (finished) {
        return;
      }
      finished = true;

      const animatedEls = document.querySelectorAll('.drivo-hero *');
      animatedEls.forEach((el) => {
        if (typeof el.getAnimations === 'function') {
          el.getAnimations().forEach((anim) => {
            try {
              anim.finish();
            } catch {
              // Ignore already-finished animations
            }
          });
        }
      });

      document.documentElement.dataset.intro = 'done';
      if (!forceAlways) {
        sessionStorage.setItem('drivo:intro', '1');
      }
    };

    const handleUserSkip = () => {
      finishIntro();
    };

    window.addEventListener('click', handleUserSkip, { once: true, passive: true });
    window.addEventListener('keydown', handleUserSkip, { once: true });

    const doneTimer = window.setTimeout(() => {
      finished = true;
      document.documentElement.dataset.intro = 'done';
      if (!forceAlways) {
        sessionStorage.setItem('drivo:intro', '1');
      }
    }, 3950);

    return () => {
      window.clearTimeout(doneTimer);
      window.removeEventListener('click', handleUserSkip);
      window.removeEventListener('keydown', handleUserSkip);
    };
  }, []);

  return null;
}
