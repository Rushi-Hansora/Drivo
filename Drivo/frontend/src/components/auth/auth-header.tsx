import type { RefObject } from 'react';

interface AuthHeaderProps {
  title: string;
  subtitle: string;
  headingRef?: RefObject<HTMLHeadingElement | null>;
}

export function AuthHeader({ title, subtitle, headingRef }: AuthHeaderProps) {
  return (
    <div className="space-y-1">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="font-heading text-xl font-bold tracking-tight text-[#101D35] outline-none sm:text-2xl"
      >
        {title}
      </h1>
      <p className="text-xs leading-relaxed text-[#64748B] sm:text-sm">{subtitle}</p>
    </div>
  );
}
