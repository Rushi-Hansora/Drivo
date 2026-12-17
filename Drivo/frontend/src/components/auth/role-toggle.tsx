'use client';

import { Building2, Car } from 'lucide-react';
import { type KeyboardEvent, useRef } from 'react';
import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';
import type { AuthPanelMode } from '@/types/auth';

interface RoleToggleProps {
  value: AuthPanelMode;
  onChange: (mode: AuthPanelMode) => void;
  flowLabel?: string;
  disabled?: boolean;
  className?: string;
}

const OPTIONS: ReadonlyArray<{
  id: AuthPanelMode;
  label: string;
  description: string;
  Icon: typeof Car;
}> = [
  {
    id: 'customer',
    label: 'Customer',
    description: 'Book & drive vehicles',
    Icon: Car,
  },
  {
    id: 'owner',
    label: 'Owner',
    description: 'Fleet partner & desk',
    Icon: Building2,
  },
];

export function RoleToggle({
  value,
  onChange,
  flowLabel = 'sign in',
  disabled = false,
  className,
}: RoleToggleProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (disabled) {
      return;
    }

    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % OPTIONS.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + OPTIONS.length) % OPTIONS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = OPTIONS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const target = OPTIONS[nextIndex];
      if (target) {
        onChange(target.id);
        buttonRefs.current[nextIndex]?.focus();
      }
    }
  };

  return (
    <div className={cn('w-full', className)}>
      <div
        role="radiogroup"
        aria-label="Select account portal view"
        className="relative grid grid-cols-2 rounded-xl border border-[#CBD5E1] bg-[#E2E8F0]/60 p-1"
      >
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-[#00C2B8] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
            value === 'owner' ? 'translate-x-full' : 'translate-x-0',
          )}
        />
        {OPTIONS.map((option, index) => {
          const isSelected = value === option.id;
          const Icon = option.Icon;

          return (
            <button
              key={option.id}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              tabIndex={isSelected ? 0 : -1}
              disabled={disabled}
              onClick={() => onChange(option.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={cn(
                'relative flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors duration-200',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] focus-visible:ring-offset-1',
                'disabled:cursor-not-allowed disabled:opacity-60',
                isSelected ? 'text-[#101D35]' : 'text-[#475569] hover:text-[#101D35]',
              )}
            >
              <span className="relative z-10 inline-flex items-center gap-2">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{option.label}</span>
              </span>
            </button>
          );
        })}
      </div>
      <span className="sr-only" aria-live="polite">
        {value === 'owner'
          ? `Owner ${flowLabel}: Grow your rental business.`
          : `Customer ${flowLabel}: ${BRAND.tagline}`}
      </span>
    </div>
  );
}
