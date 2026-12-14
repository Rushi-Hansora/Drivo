'use client';

import { type InputHTMLAttributes, type ReactNode, forwardRef, useId } from 'react';
import { cn } from '@/lib/utils';
import { FormError } from './form-error';

export interface AuthInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'placeholder'> {
  label: string;
  error?: string;
  hint?: string;
  rightSlot?: ReactNode;
  containerClassName?: string;
}

export const AuthInput = forwardRef<HTMLInputElement, AuthInputProps>(
  (
    {
      label,
      error,
      hint,
      rightSlot,
      id,
      className,
      containerClassName,
      type = 'text',
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;
    const describedBy = error ? errorId : hint ? hintId : undefined;

    return (
      <div className={cn('w-full', containerClassName)}>
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            type={type}
            placeholder=" "
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy}
            className={cn(
              'drivo-floating-input peer block min-h-[48px] w-full rounded-xl border bg-white px-3.5 pb-1.5 pt-4 text-sm text-[#101D35] shadow-xs outline-none transition-all duration-150',
              'border-[#CBD5E1] hover:border-[#64748B]',
              'focus:border-[#007A74] focus:ring-2 focus:ring-[#00C2B8]/30',
              error && 'border-[#DC2626] hover:border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20',
              rightSlot && 'pr-11',
              'disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:opacity-65',
              className,
            )}
            {...props}
          />
          <label
            htmlFor={inputId}
            className={cn(
              'pointer-events-none absolute left-3.5 top-1.5 text-[10.5px] font-semibold tracking-wide text-[#007A74] transition-all duration-150',
              'peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:text-sm peer-placeholder-shown:font-normal peer-placeholder-shown:text-[#64748B]',
              'peer-focus:top-1.5 peer-focus:translate-y-0 peer-focus:text-[10.5px] peer-focus:font-semibold peer-focus:text-[#007A74]',
              'peer-[:-webkit-autofill]:top-1.5 peer-[:-webkit-autofill]:translate-y-0 peer-[:-webkit-autofill]:text-[10.5px] peer-[:-webkit-autofill]:font-semibold',
              error && 'text-[#DC2626] peer-focus:text-[#DC2626]',
            )}
          >
            {label}
          </label>
          {rightSlot && (
            <div className="absolute inset-y-0 right-2 flex items-center">{rightSlot}</div>
          )}
        </div>

        {error ? (
          <FormError id={errorId} message={error} />
        ) : hint ? (
          <p id={hintId} className="mt-1.5 text-xs text-[#64748B]">
            {hint}
          </p>
        ) : null}
      </div>
    );
  },
);

AuthInput.displayName = 'AuthInput';
