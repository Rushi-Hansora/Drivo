'use client';

import { type HTMLMotionProps, motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { cn } from '@/lib/utils';

export interface PrimaryButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  loading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
}

export function PrimaryButton({
  loading = false,
  loadingLabel,
  disabled,
  className,
  children,
  type = 'submit',
  ...props
}: PrimaryButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <motion.button
      type={type}
      disabled={isDisabled}
      aria-busy={loading ? 'true' : undefined}
      whileHover={isDisabled ? undefined : { y: -1 }}
      whileTap={isDisabled ? undefined : { scale: 0.985 }}
      transition={{ duration: 0.14, ease: 'easeOut' }}
      className={cn(
        'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#00C2B8] px-5 py-2.5 text-sm font-bold text-[#101D35] shadow-sm transition-colors duration-150',
        'hover:bg-[#00B0A7]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8FAFC]',
        'disabled:cursor-not-allowed disabled:opacity-65',
        className,
      )}
      {...props}
    >
      {loading ? (
        <span className="inline-flex items-center gap-2">
          <DrivoLoader size={24} delayMs={0} label={loadingLabel ?? 'Submitting'} />
          <span>{loadingLabel ?? children}</span>
        </span>
      ) : (
        children
      )}
    </motion.button>
  );
}
