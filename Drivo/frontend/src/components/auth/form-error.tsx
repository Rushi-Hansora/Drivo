'use client';

import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FormErrorProps {
  id?: string;
  message?: string | null;
  className?: string;
}

export function FormError({ id, message, className }: FormErrorProps) {
  return (
    <div className="min-h-[1.25rem]">
      {message && (
        <p
          key={message}
          id={id}
          role="alert"
          className={cn(
            'drivo-auth-error-enter mt-1 flex items-start gap-1.5 text-xs font-medium text-[#DC2626]',
            className,
          )}
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </p>
      )}
    </div>
  );
}
