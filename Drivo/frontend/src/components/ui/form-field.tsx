import type { ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  lockedBadge?: string;
  hint?: string;
  error?: string;
  rightSlot?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function FormField({
  id,
  label,
  required = false,
  lockedBadge,
  hint,
  error,
  rightSlot,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-sm font-semibold text-[#101D35]">
          {label}
          {required && (
            <span className="ml-0.5 text-[#DC2626]" aria-hidden="true">
              *
            </span>
          )}
        </Label>
        <div className="flex items-center gap-2">
          {lockedBadge && (
            <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
              {lockedBadge}
            </span>
          )}
          {rightSlot}
        </div>
      </div>

      {children}

      {hint && !error && <p className="text-xs text-[#64748B]">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-[#DC2626]">
          {error}
        </p>
      )}
    </div>
  );
}
