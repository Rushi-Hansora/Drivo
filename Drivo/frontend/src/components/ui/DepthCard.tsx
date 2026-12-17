'use client';

import { type PointerEvent, type ReactNode, useRef } from 'react';
import { isReducedMotionActive } from '@/lib/motion/motion-pref';
import { cn } from '@/lib/utils';

interface DepthCardProps {
  children: ReactNode;
  className?: string;
  maxTiltDeg?: number;
}

/**
 * Layer A CSS 3D depth card using pointer-driven GPU transform tilt.
 * Automatically inert on coarse touch pointers and reduced-motion states.
 */
export function DepthCard({ children, className, maxTiltDeg = 3.5 }: DepthCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const canTilt = () => {
    if (typeof window === 'undefined' || isReducedMotionActive()) {
      return false;
    }
    if (typeof window.matchMedia === 'function') {
      if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        return false;
      }
    }
    return true;
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el || !canTilt()) {
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const relX = (event.clientX - rect.left) / rect.width - 0.5;
    const relY = (event.clientY - rect.top) / rect.height - 0.5;
    const rotY = (relX * maxTiltDeg * 2).toFixed(2);
    const rotX = (-relY * maxTiltDeg * 2).toFixed(2);
    el.style.transform = `perspective(900px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateZ(0)`;
  };

  const handlePointerLeave = () => {
    const el = cardRef.current;
    if (el) {
      el.style.transform = '';
    }
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        'transition-transform duration-150 ease-out will-change-transform',
        className,
      )}
    >
      {children}
    </div>
  );
}
