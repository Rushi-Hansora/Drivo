'use client';

import NumberFlow from '@number-flow/react';

export function Price({
  value,
  currency = 'INR',
  durationMs = 400,
  className,
}: {
  value: number;
  currency?: string;
  durationMs?: number;
  className?: string;
}) {
  return (
    <NumberFlow
      className={className}
      value={value}
      locales="en-IN"
      format={{ style: 'currency', currency, maximumFractionDigits: 0 }}
      transformTiming={{ duration: durationMs, easing: 'cubic-bezier(.16, 1, .3, 1)' }}
      opacityTiming={{ duration: Math.round(durationMs * 0.5), easing: 'ease-out' }}
      respectMotionPreference
    />
  );
}
