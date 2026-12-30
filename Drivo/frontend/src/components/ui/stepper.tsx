'use client';

import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StepItem {
  id: number;
  label: string;
  complete?: boolean;
}

interface StepperProps {
  steps: readonly StepItem[];
  currentStep: number;
  onStepSelect?: (stepId: number) => void;
  className?: string;
}

// Updated 2026-12-30 (Ticket KYC-05): adapt column count for 4-step KYC & 6-step listing wizards
const DESKTOP_COLS_CLASS: Record<number, string> = {
  3: 'md:grid-cols-3',
  4: 'md:grid-cols-4',
  5: 'md:grid-cols-5',
  6: 'md:grid-cols-6',
};

export function Stepper({ steps, currentStep, onStepSelect, className }: StepperProps) {
  const current = steps.find((s) => s.id === currentStep) ?? steps[0];
  const currentIndex = Math.max(
    1,
    steps.findIndex((s) => s.id === currentStep) + 1,
  );
  const pct = Math.round((currentIndex / steps.length) * 100);

  return (
    <nav aria-label="Form progress" className={cn('space-y-3', className)}>
      {/* Compact single-screen progress bar on phones */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 md:hidden">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#101D35]">
          <span>
            Step {currentIndex} of {steps.length}
          </span>
          <span className="text-[#007A74]">{current?.label}</span>
        </div>
        <div
          className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]"
          role="progressbar"
          aria-label="Wizard step progress"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-[#00C2B8] transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
          {steps.map((step, idx) => {
            const isActive = step.id === currentStep;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onStepSelect?.(step.id)}
                className={cn(
                  'min-h-[44px] shrink-0 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]',
                  isActive
                    ? 'border-[#101D35] bg-[#101D35] text-white'
                    : step.complete
                      ? 'border-[#00C2B8]/50 bg-[#E6FAF9] text-[#006B66]'
                      : 'border-[#E2E8F0] bg-white text-[#475569]',
                )}
                aria-current={isActive ? 'step' : undefined}
              >
                {idx + 1}. {step.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop full horizontal stepper */}
      <ol
        className={cn('hidden gap-2 md:grid', DESKTOP_COLS_CLASS[steps.length] ?? 'md:grid-cols-6')}
      >
        {steps.map((step, index) => {
          const isActive = step.id === currentStep;
          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onStepSelect?.(step.id)}
                aria-current={isActive ? 'step' : undefined}
                className={cn(
                  'flex min-h-[52px] w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]',
                  isActive
                    ? 'border-[#101D35] bg-[#101D35] text-white'
                    : step.complete
                      ? 'border-[#00C2B8]/40 bg-[#E6FAF9]/60 text-[#101D35] hover:border-[#00C2B8]'
                      : 'border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#CBD5E1]',
                )}
              >
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                    isActive
                      ? 'bg-[#00C2B8] text-[#101D35]'
                      : step.complete
                        ? 'bg-[#007A74] text-white'
                        : 'bg-[#F1F5F9] text-[#64748B]',
                  )}
                >
                  {step.complete && !isActive ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    index + 1
                  )}
                </span>
                <span className="truncate text-xs font-semibold">{step.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
