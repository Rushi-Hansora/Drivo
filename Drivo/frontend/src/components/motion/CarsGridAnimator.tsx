'use client';

import { useRef } from 'react';
import { cappedStagger, gsapDur, gsapEase, useDrivoGsap } from '@/lib/motion/gsap';
import { stagger } from '@/lib/motion/tokens';

/**
 * Enhances a grid of `[data-car-card]` elements with GPU-composited GSAP stagger
 * entrance choreography without forcing card markup out of Server Components.
 */
export function CarsGridAnimator({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const gridRef = useRef<HTMLDivElement>(null);

  useDrivoGsap(
    ({ gsap, ScrollTrigger, reducedMotion }) => {
      const container = gridRef.current;
      if (!container || reducedMotion) {
        return;
      }

      const cards = gsap.utils.toArray<HTMLElement>('[data-car-card]', container);
      if (cards.length === 0) {
        return;
      }

      // Animate GPU transform only so SSR opacity & axe-core contrast checks stay clean at t=0ms.
      gsap.set(cards, { y: 16, scale: 0.985 });
      ScrollTrigger.batch(cards, {
        start: 'top 95%',
        once: true,
        onEnter: (batch) => {
          gsap.to(batch, {
            y: 0,
            scale: 1,
            duration: gsapDur.moderate,
            ease: gsapEase.out,
            stagger: cappedStagger(batch.length, stagger.card, stagger.maxTotal),
            clearProps: 'transform',
          });
        },
      });
    },
    { scope: gridRef },
  );

  return (
    <div ref={gridRef} className={className}>
      {children}
    </div>
  );
}
