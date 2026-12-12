'use client';

import { useEffect, useSyncExternalStore } from 'react';
import {
  formatBytes,
  formatSpeed,
  getNetworkTelemetrySnapshot,
  getServerNetworkTelemetrySnapshot,
  initNetworkTelemetry,
  subscribeNetworkTelemetry,
} from '@/lib/network/network-progress';

export function NetworkProgressBar() {
  const telemetry = useSyncExternalStore(
    subscribeNetworkTelemetry,
    getNetworkTelemetrySnapshot,
    getServerNetworkTelemetrySnapshot,
  );

  useEffect(() => {
    return initNetworkTelemetry();
  }, []);

  if (!telemetry.isActive) {
    return null;
  }

  const clampedProgress = Math.min(100, Math.max(0, telemetry.progress));
  const speedText = formatSpeed(telemetry.speedKbps);
  const loadedText = formatBytes(telemetry.loadedBytes);
  const totalText = telemetry.totalBytes > telemetry.loadedBytes ? formatBytes(telemetry.totalBytes) : null;
  const networkTag =
    telemetry.effectiveType && telemetry.effectiveType !== 'unknown'
      ? telemetry.effectiveType.toUpperCase()
      : null;

  return (
    <>
      <div
        role="progressbar"
        aria-label="Page and data loading progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clampedProgress)}
        className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px] overflow-hidden bg-[#101D35]/10"
      >
        <div
          className="h-full origin-left bg-gradient-to-r from-[#00C2B8] via-[#26E2D8] to-[#007A74] transition-[transform] duration-200 ease-out will-change-transform"
          style={{ transform: `scaleX(${clampedProgress / 100})` }}
        />
      </div>

      <div
        aria-live="polite"
        className="pointer-events-none fixed right-3 top-16 z-[65] flex max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-full border border-[#101D35]/15 bg-[#101D35]/95 px-3 py-1.5 text-[11px] font-medium text-[#F8FAFC] shadow-lg backdrop-blur-md transition-opacity duration-200 sm:right-5 sm:top-[4.25rem]"
      >
        <span className="inline-block h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#00C2B8]" />
        <span className="tabular-nums font-semibold text-[#00C2B8]">
          {Math.round(clampedProgress)}%
        </span>
        <span className="text-[#F8FAFC]/40" aria-hidden="true">
          |
        </span>
        <span className="truncate tabular-nums">
          {totalText ? `${loadedText} / ${totalText}` : `${loadedText} loaded`}
        </span>
        <span className="hidden text-[#F8FAFC]/40 sm:inline" aria-hidden="true">
          |
        </span>
        <span className="hidden tabular-nums text-[#F8FAFC]/85 sm:inline">
          {speedText}
          {networkTag ? ` (${networkTag})` : ''}
        </span>
      </div>
    </>
  );
}
