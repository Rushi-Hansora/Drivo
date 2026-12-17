'use client';

import { IndianRupee } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { formatRupeesFromPaise } from '@/lib/format';
import { cn } from '@/lib/utils';

export { formatRupeesFromPaise };

interface MoneyInputProps {
  id: string;
  valuePaise: number | null | undefined;
  onChangePaise: (nextPaise: number | null) => void;
  minRupees?: number;
  maxRupees?: number;
  placeholder?: string;
  disabled?: boolean;
  hasError?: boolean;
  suffix?: string;
  className?: string;
}

export function MoneyInput({
  id,
  valuePaise,
  onChangePaise,
  minRupees = 0,
  maxRupees = 1_000_000,
  placeholder = '2000',
  disabled = false,
  hasError = false,
  suffix,
  className,
}: MoneyInputProps) {
  const rupeeDisplay =
    valuePaise === null || valuePaise === undefined ? '' : String(Math.round(valuePaise / 100));

  return (
    <div className={cn('relative flex items-center', className)}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3 flex items-center text-[#64748B]"
      >
        <IndianRupee className="h-4 w-4" />
      </span>
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        value={rupeeDisplay}
        disabled={disabled}
        placeholder={placeholder}
        aria-invalid={hasError || undefined}
        onChange={(event) => {
          const digitsOnly = event.target.value.replace(/[^0-9]/g, '');
          if (digitsOnly === '') {
            onChangePaise(null);
            return;
          }
          const parsed = Number.parseInt(digitsOnly, 10);
          if (!Number.isFinite(parsed)) {
            return;
          }
          const clamped = Math.min(maxRupees, Math.max(0, parsed));
          if (minRupees >= 0) {
            onChangePaise(clamped * 100);
          }
        }}
        className={cn(
          'min-h-[44px] border-[#CBD5E1] bg-white pl-9 text-base font-semibold text-[#101D35] focus-visible:ring-[#007A74]',
          suffix && 'pr-20',
          hasError && 'border-[#DC2626] focus-visible:ring-[#DC2626]',
        )}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-3 text-xs font-medium text-[#64748B]">
          {suffix}
        </span>
      )}
    </div>
  );
}
