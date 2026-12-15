'use client';

import { useEffect, useMemo, useRef } from 'react';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as const;
const IN_FORMAT = new Intl.NumberFormat('en-IN');

interface OdometerProps {
  value: number;
  label: string;
  active: boolean;
  staggerIndex: number;
}

type Slot =
  | { type: 'digit'; powerIndex: number; key: string }
  | { type: 'sep'; char: string; key: string };

function buildIndianFormattedSlots(target: number): Slot[] {
  const safeTarget = Math.max(0, Math.floor(target));
  const formatted = IN_FORMAT.format(safeTarget);
  const chars = Array.from(formatted);
  const totalDigits = chars.filter((c) => c >= '0' && c <= '9').length;

  let digitSeen = 0;
  return chars.map((ch, idx) => {
    if (ch >= '0' && ch <= '9') {
      const powerIndex = totalDigits - 1 - digitSeen;
      digitSeen += 1;
      return { type: 'digit' as const, powerIndex, key: `d-${powerIndex}` };
    }
    return { type: 'sep' as const, char: ch, key: `s-${idx}` };
  });
}

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

export function Odometer({ value, label, active, staggerIndex }: OdometerProps) {
  const safeTarget = Math.max(0, Math.floor(value));
  const formattedFinal = useMemo(() => IN_FORMAT.format(safeTarget), [safeTarget]);
  const slots = useMemo(() => buildIndianFormattedSlots(safeTarget), [safeTarget]);

  const stripRefs = useRef<Map<number, HTMLSpanElement>>(new Map());
  const prevTargetRef = useRef<number>(0);
  const hasAnimatedOnceRef = useRef<boolean>(false);

  useEffect(() => {
    const applyPositions = (currentVal: number) => {
      const floored = Math.floor(currentVal);
      stripRefs.current.forEach((stripEl, powerIndex) => {
        let pos: number;
        if (powerIndex === 0) {
          pos = currentVal % 10;
        } else {
          const upper = Math.floor(currentVal / Math.pow(10, powerIndex)) % 10;
          const lowerCarry = Math.max(0, (currentVal / Math.pow(10, powerIndex - 1)) % 10 - 9);
          pos = upper + lowerCarry;
        }

        const isLeadingDim = powerIndex > 0 && floored < Math.pow(10, powerIndex);
        stripEl.style.transform = `translateY(-${pos}em)`;
        stripEl.style.opacity = isLeadingDim ? '0.3' : '1';
      });
    };

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      applyPositions(safeTarget);
      prevTargetRef.current = safeTarget;
      hasAnimatedOnceRef.current = true;
      return undefined;
    }

    if (!active) {
      applyPositions(0);
      return undefined;
    }

    const fromValue = hasAnimatedOnceRef.current ? prevTargetRef.current : 0;
    const duration = hasAnimatedOnceRef.current ? 900 : 2200;
    const delay = hasAnimatedOnceRef.current ? 0 : staggerIndex * 140;

    if (fromValue === safeTarget && hasAnimatedOnceRef.current) {
      applyPositions(safeTarget);
      return undefined;
    }

    let rafId = 0;
    let delayTimer = 0;

    const startAnimation = () => {
      const startTime = performance.now();
      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        const eased = easeOutQuart(progress);
        const currentVal = fromValue + (safeTarget - fromValue) * eased;

        applyPositions(currentVal);

        if (progress < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          applyPositions(safeTarget);
          prevTargetRef.current = safeTarget;
          hasAnimatedOnceRef.current = true;
        }
      };
      rafId = window.requestAnimationFrame(step);
    };

    if (delay > 0) {
      delayTimer = window.setTimeout(startAnimation, delay);
    } else {
      startAnimation();
    }

    return () => {
      if (delayTimer) {
        window.clearTimeout(delayTimer);
      }
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [active, safeTarget, staggerIndex]);

  return (
    <div className="inline-flex items-baseline">
      <span className="sr-only" aria-label={`${formattedFinal} ${label}`}>
        {formattedFinal} {label}
      </span>

      <span
        aria-hidden="true"
        className="drivo-tabular inline-flex items-center gap-[3px] text-[clamp(2rem,3.4vw,2.75rem)] font-extrabold leading-none tracking-tight"
      >
        {slots.map((slot) => {
          if (slot.type === 'sep') {
            return (
              <span
                key={slot.key}
                className="px-[1px] text-[#101D35] select-none"
              >
                {slot.char}
              </span>
            );
          }

          return (
            <span
              key={slot.key}
              className="relative inline-block h-[1.24em] w-[0.78em] overflow-hidden rounded-[6px] bg-[#101D35] text-[#F8FAFC] shadow-[inset_0_4px_6px_rgba(0,0,0,0.45),inset_0_-4px_6px_rgba(0,0,0,0.45)]"
            >
              <span
                ref={(el) => {
                  if (el) {
                    stripRefs.current.set(slot.powerIndex, el);
                  } else {
                    stripRefs.current.delete(slot.powerIndex);
                  }
                }}
                className="flex flex-col items-center will-change-transform"
                style={{ transform: 'translateY(0em)', opacity: slot.powerIndex > 0 ? 0.3 : 1 }}
              >
                {DIGITS.map((digit, dIdx) => (
                  <span
                    key={dIdx}
                    className="flex h-[1em] w-full items-center justify-center leading-none"
                    style={{ marginTop: dIdx === 0 ? '0.12em' : undefined }}
                  >
                    {digit}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </div>
  );
}
