'use client';

import { type ReactNode, type TransitionEvent, useEffect, useRef } from 'react';

export function Collapsible({
  open,
  onClosed,
  children,
}: {
  open: boolean;
  onClosed?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open || !ref.current) {
      return;
    }
    const duration = parseFloat(getComputedStyle(ref.current).transitionDuration);
    if (!duration) {
      onClosed?.();
    }
  }, [open, onClosed]);

  const handleTransitionEnd = (e: TransitionEvent<HTMLDivElement>) => {
    if (!open && e.target === e.currentTarget && e.propertyName === 'grid-template-rows') {
      onClosed?.();
    }
  };

  return (
    <div ref={ref} className="collapsible" data-open={open} onTransitionEnd={handleTransitionEnd}>
      <div className="collapsible__inner">{children}</div>
    </div>
  );
}
