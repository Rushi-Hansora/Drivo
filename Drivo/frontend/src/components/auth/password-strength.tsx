'use client';

import { motion } from 'framer-motion';
import { CheckCircle2, Circle } from 'lucide-react';
import { DRIVO_EASE } from '@/components/motion/motion-primitives';
import { evaluatePassword } from '@/lib/auth/auth-validation';
import { cn } from '@/lib/utils';

interface PasswordStrengthProps {
  password: string;
  email?: string;
  className?: string;
}

const STRENGTH_BAR_COLORS: Record<number, string> = {
  0: 'bg-[#E2E8F0]',
  1: 'bg-[#DC2626]',
  2: 'bg-[#DC2626]',
  3: 'bg-amber-500',
  4: 'bg-[#00C2B8]',
  5: 'bg-[#15803D]',
};

const STRENGTH_TEXT_COLORS: Record<string, string> = {
  'Too short': 'text-[#DC2626]',
  Weak: 'text-[#DC2626]',
  Fair: 'text-amber-700',
  Good: 'text-[#007A74]',
  Strong: 'text-[#15803D]',
};

export function PasswordStrength({ password, email, className }: PasswordStrengthProps) {
  const evaluation = evaluatePassword(password, email);
  const percent = Math.round((evaluation.score / evaluation.maxScore) * 100);
  const barColor = STRENGTH_BAR_COLORS[evaluation.score] ?? 'bg-[#E2E8F0]';
  const labelColor =
    password.length === 0
      ? 'text-[#64748B]'
      : (STRENGTH_TEXT_COLORS[evaluation.strengthLabel] ?? 'text-[#64748B]');

  return (
    <div className={cn('rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5', className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#101D35]">Password strength</span>
        <span className={cn('font-semibold transition-colors duration-200', labelColor)}>
          {password.length === 0 ? 'Enter password' : evaluation.strengthLabel}
        </span>
      </div>

      <div
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]"
        role="progressbar"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <motion.div
          initial={false}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.28, ease: DRIVO_EASE }}
          className={cn('h-full rounded-full transition-colors duration-200', barColor)}
        />
      </div>

      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2" aria-label="Password requirements">
        {evaluation.checks.map((rule) => (
          <motion.li
            key={rule.id}
            animate={{ scale: rule.passed ? [1, 1.03, 1] : 1 }}
            transition={{ duration: 0.2 }}
            className={cn(
              'flex items-center gap-1.5 text-xs transition-colors duration-150',
              rule.passed ? 'font-medium text-[#15803D]' : 'text-[#64748B]',
            )}
          >
            {rule.passed ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#15803D]" aria-hidden="true" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
            )}
            <span>{rule.label}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
