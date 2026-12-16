'use client';

import { useEffect } from 'react';
import { isReducedMotionActive } from '@/lib/motion/motion-pref';

export function RevealRoot() {
  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (targets.length === 0) {
      return undefined;
    }

    const reducedMotion = isReducedMotionActive();
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-in'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        }
      },
      {
        rootMargin: '0px 0px -6% 0px',
        threshold: 0.06,
      },
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return null;
}
