'use client';

import { useEffect } from 'react';

export function IntroControl() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const forceAlways = params.get('intro') === 'always';
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const alreadyPlayed = !forceAlways && sessionStorage.getItem('drivo:intro') === '1';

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

    window.addEventListener('pointerdown', handleUserSkip, { once: true, passive: true });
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
      window.removeEventListener('pointerdown', handleUserSkip);
      window.removeEventListener('keydown', handleUserSkip);
    };
  }, []);

  return null;
}
