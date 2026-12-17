import { AlertTriangle, CarFront, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, action, icon, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#E6FAF9] text-[#007A74]">
        {icon ?? <CarFront className="h-6 w-6" aria-hidden="true" />}
      </div>
      <h2 className="font-heading text-lg font-bold text-[#101D35]">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-[#64748B]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = 'Unable to load this view',
  message,
  onRetry,
  retryLabel = 'Try again',
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start justify-between gap-4 rounded-xl border border-[#DC2626]/30 bg-red-50/70 p-5 sm:flex-row sm:items-center',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden="true" />
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[#101D35]">{title}</h2>
          <p className="text-sm text-[#475569]">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          onClick={onRetry}
          className="min-h-[44px] shrink-0 gap-1.5 border-[#CBD5E1] bg-white text-[#101D35]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

export function ListingSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: cards }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-4"
        >
          <div className="aspect-[16/10] w-full animate-pulse rounded-lg bg-[#E2E8F0]" />
          <div className="mt-4 h-4 w-2/3 animate-pulse rounded bg-[#E2E8F0]" />
          <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-[#F1F5F9]" />
          <div className="mt-5 flex justify-between">
            <div className="h-8 w-24 animate-pulse rounded-md bg-[#F1F5F9]" />
            <div className="h-8 w-20 animate-pulse rounded-md bg-[#E2E8F0]" />
          </div>
        </div>
      ))}
    </div>
  );
}
