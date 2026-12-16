'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { DrivoMark } from '@/components/brand/DrivoMark';
import { LANDING_CONTENT } from '@/lib/content';
import { isReducedMotionActive } from '@/lib/motion/motion-pref';
import { cn } from '@/lib/utils';

export function HowItWorks() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackContainerRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    const container = trackContainerRef.current;
    if (!section || !container) {
      return undefined;
    }

    const reducedMotion = isReducedMotionActive();
    if (reducedMotion) {
      container.style.setProperty('--p', '1');
      setProgress(1);
      return undefined;
    }

    let isVisible = false;
    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const rect = section.getBoundingClientRect();
      const viewportHeight = window.innerHeight || 800;
      const start = viewportHeight * 0.85;
      const end = viewportHeight * 0.25 - rect.height * 0.45;
      const raw = (start - rect.top) / Math.max(1, start - end);
      const clamped = Math.max(0, Math.min(1, raw));

      container.style.setProperty('--p', clamped.toFixed(4));
      setProgress((prev) =>
        Math.abs(prev - clamped) > 0.02 || clamped === 1 || clamped === 0 ? clamped : prev,
      );
    };

    const scheduleUpdate = () => {
      if (!isVisible || rafId !== 0) {
        return;
      }
      rafId = window.requestAnimationFrame(updateProgress);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) {
          return;
        }
        isVisible = entry.isIntersecting;
        if (isVisible) {
          scheduleUpdate();
          window.addEventListener('scroll', scheduleUpdate, { passive: true });
          window.addEventListener('resize', scheduleUpdate, { passive: true });
        } else {
          window.removeEventListener('scroll', scheduleUpdate);
          window.removeEventListener('resize', scheduleUpdate);
          if (rafId !== 0) {
            window.cancelAnimationFrame(rafId);
            rafId = 0;
          }
        }
      },
      { threshold: 0 },
    );

    observer.observe(section);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  const totalSteps = LANDING_CONTENT.howItWorks.steps.length;

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      data-reveal
      aria-labelledby="how-it-works-heading"
      className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-[620px] text-center">
          <div className="overflow-hidden">
            <h2
              id="how-it-works-heading"
              className="drivo-reveal-heading font-extrabold tracking-tight text-[#101D35]"
              style={{ fontSize: 'clamp(1.9rem, 3.8vw, 2.85rem)', textWrap: 'balance' }}
            >
              {LANDING_CONTENT.howItWorks.title}
            </h2>
          </div>
          <p className="mt-3 text-[16px] leading-[1.6] text-[#64748B]">
            Five straightforward steps from choosing dates to returning the keys.
          </p>
        </div>

        <div
          ref={trackContainerRef}
          style={{ '--p': '0' } as CSSProperties}
          className="relative mt-14"
        >
          {/* Desktop horizontal track (>= 768px / md) */}
          <div className="hidden md:block">
            <div className="relative">
              <div className="pointer-events-none absolute left-[8%] right-[8%] top-6 h-[2px] rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full origin-left rounded-full bg-[#00C2B8]"
                  style={{ transform: 'scaleX(var(--p, 0))' }}
                />
                <div
                  className="absolute -top-6"
                  style={{
                    left: 'calc(var(--p, 0) * 100%)',
                    transform: 'translateX(-50%)',
                  }}
                  aria-hidden="true"
                >
                  <DrivoMark className="h-5 w-5" />
                </div>
              </div>

              <ol className="relative grid grid-cols-5 gap-5">
                {LANDING_CONTENT.howItWorks.steps.map((item, idx) => {
                  const threshold = totalSteps > 1 ? idx / (totalSteps - 1) : 0;
                  const lit = progress >= threshold * 0.96;
                  return (
                    <li key={item.step} className="space-y-3 pt-1">
                      <span
                        className={cn(
                          'drivo-tabular relative z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border-2 text-sm font-extrabold transition-colors duration-300',
                          lit
                            ? 'is-lit border-[#00C2B8] bg-[#101D35] text-[#F8FAFC]'
                            : 'border-[#CBD5E1] bg-white text-[#64748B]',
                        )}
                      >
                        {item.step}
                      </span>
                      <h3 className="text-lg font-bold text-[#101D35]">{item.title}</h3>
                      <p className="text-[14px] leading-[1.55] text-[#64748B]">
                        {item.description}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>

          {/* Mobile vertical track (< 768px / md) */}
          <div className="relative pl-10 md:hidden">
            <div
              className="absolute bottom-2 left-3 top-2 w-1 rounded-full bg-[#E2E8F0]"
              aria-hidden="true"
            >
              <div
                className="h-full w-full origin-top rounded-full bg-[#00C2B8]"
                style={{ transform: 'scaleY(var(--p, 0))' }}
              />
              <div
                className="pointer-events-none absolute -left-2.5 top-0 h-6"
                style={{
                  transform: 'translateY(calc(var(--p, 0) * 240px))',
                }}
              >
                <DrivoMark className="h-6 w-6" />
              </div>
            </div>

            <ol className="space-y-8">
              {LANDING_CONTENT.howItWorks.steps.map((item, idx) => {
                const threshold = totalSteps > 1 ? idx / (totalSteps - 1) : 0;
                const lit = progress >= threshold * 0.96;
                return (
                  <li key={item.step} className="space-y-1.5">
                    <span
                      className={cn(
                        'drivo-tabular inline-flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-extrabold transition-colors duration-300',
                        lit
                          ? 'is-lit border-[#00C2B8] bg-[#101D35] text-[#F8FAFC]'
                          : 'border-[#CBD5E1] bg-white text-[#64748B]',
                      )}
                    >
                      {item.step}
                    </span>
                    <h3 className="text-lg font-bold text-[#101D35]">{item.title}</h3>
                    <p className="text-[15px] leading-[1.6] text-[#64748B]">{item.description}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
