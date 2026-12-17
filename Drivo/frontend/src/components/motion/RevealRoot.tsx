'use client';

import { useCallback } from 'react';
import { useDrivoGsap } from '@/lib/motion/gsap';

/**
 * Triggers one-time `.is-in` reveals across all `[data-reveal]` landing sections using
 * GSAP ScrollTrigger while guaranteeing immediate visibility under reduced motion.
 */
export function RevealRoot() {
  const revealAllImmediately = useCallback(() => {
    const targets = document.querySelectorAll<HTMLElement>('[data-reveal]');
    targets.forEach((el) => el.classList.add('is-in'));
  }, []);

  useDrivoGsap(
    ({ ScrollTrigger, reducedMotion }) => {
      const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]')).filter(
        (el) => !el.closest('[hidden]'),
      );
      if (targets.length === 0) {
        return;
      }

      if (reducedMotion) {
        targets.forEach((el) => el.classList.add('is-in'));
        return;
      }

      targets.forEach((el) => {
        if (el.classList.contains('is-in')) {
          return;
        }
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) {
          return;
        }
        ScrollTrigger.create({
          trigger: el,
          start: 'top 94%',
          once: true,
          onEnter: () => el.classList.add('is-in'),
          onEnterBack: () => el.classList.add('is-in'),
        });
      });

      ScrollTrigger.refresh();
    },
    {
      onReducedMotionChange: (reduced) => {
        if (reduced) {
          revealAllImmediately();
        }
      },
    },
  );

  return null;
}
