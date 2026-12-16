"use client";
// components/ui/Collapsible.tsx : height 0 <-> auto with no JS measuring and no library.
// Used for list rows leaving (approve, cancel, revoke), accordions and inline errors.
import { useEffect, useRef, type ReactNode, type TransitionEvent } from "react";

export function Collapsible({ open, onClosed, children }: { open: boolean; onClosed?: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Reduced motion (or no transition) means no transitionend event, so close at once.
    if (open || !ref.current) return;
    const d = parseFloat(getComputedStyle(ref.current).transitionDuration);
    if (!d) onClosed?.();
  }, [open, onClosed]);

  const onEnd = (e: TransitionEvent<HTMLDivElement>) => {
    if (!open && e.target === e.currentTarget && e.propertyName === "grid-template-rows") onClosed?.();
  };

  return (
    <div ref={ref} className="collapsible" data-open={open} onTransitionEnd={onEnd}>
      <div className="collapsible__inner">{children}</div>
    </div>
  );
}
