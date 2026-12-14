'use client';

import { motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { DRIVO_EASE } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

export type AuthToastVariant = 'error' | 'success' | 'warning' | 'info';

interface AuthToastProps {
  variant?: AuthToastVariant;
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const VARIANT_STYLES: Record<AuthToastVariant, string> = {
  error: 'border-[#DC2626]/30 bg-red-50 text-[#DC2626]',
  success: 'border-[#15803D]/30 bg-emerald-50 text-[#15803D]',
  warning: 'border-amber-500/35 bg-amber-50 text-amber-800',
  info: 'border-[#007A74]/30 bg-[#E6FAF9] text-[#101D35]',
};

function VariantIcon({ variant }: { variant: AuthToastVariant }) {
  switch (variant) {
    case 'error':
      return <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />;
    case 'success':
      return <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />;
    case 'info':
    default:
      return <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#007A74]" aria-hidden="true" />;
  }
}

export function AuthToast({
  variant = 'info',
  title,
  children,
  onDismiss,
  className,
}: AuthToastProps) {
  return (
    <motion.div
      role={variant === 'error' ? 'alert' : 'status'}
      initial={{ opacity: 0, y: -6, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.22, ease: DRIVO_EASE }}
      className={cn(
        'flex items-start justify-between gap-3 rounded-xl border px-3.5 py-3 text-sm',
        VARIANT_STYLES[variant],
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <VariantIcon variant={variant} />
        <div className="space-y-0.5 leading-snug">
          {title && <p className="font-semibold">{title}</p>}
          <div>{children}</div>
        </div>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="rounded-md p-1 opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </motion.div>
  );
}
