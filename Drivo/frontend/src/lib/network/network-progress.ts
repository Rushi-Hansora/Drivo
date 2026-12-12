'use client';

interface NetworkInformationLike extends EventTarget {
  downlink?: number;
  effectiveType?: string;
  rtt?: number;
}

interface TransferRecord {
  loadedBytes: number;
  totalBytes: number;
  startedAt: number;
}

export interface NetworkTelemetrySnapshot {
  isActive: boolean;
  progress: number;
  loadedBytes: number;
  totalBytes: number;
  speedKbps: number;
  effectiveType: string;
  activeTransfers: number;
}

const SERVER_SNAPSHOT: NetworkTelemetrySnapshot = Object.freeze({
  isActive: false,
  progress: 0,
  loadedBytes: 0,
  totalBytes: 0,
  speedKbps: 0,
  effectiveType: 'unknown',
  activeTransfers: 0,
});

let snapshot: NetworkTelemetrySnapshot = {
  ...SERVER_SNAPSHOT,
};

const listeners = new Set<() => void>();
const transfers = new Map<string, TransferRecord>();
let transferSeq = 0;
let trickleTimer: ReturnType<typeof setInterval> | null = null;
let hideTimer: ReturnType<typeof setTimeout> | null = null;
let initialized = false;
let baselineLoadedBytes = 0;

function emit(): void {
  snapshot = { ...snapshot };
  for (const listener of listeners) {
    listener();
  }
}

function getNetworkInfo(): NetworkInformationLike | undefined {
  if (typeof navigator === 'undefined') {
    return undefined;
  }
  const nav = navigator as Navigator & { connection?: NetworkInformationLike };
  return nav.connection;
}

function readNavigatorSpeed(): { speedKbps: number; effectiveType: string } {
  const conn = getNetworkInfo();
  if (!conn) {
    return { speedKbps: snapshot.speedKbps, effectiveType: snapshot.effectiveType };
  }
  const downlinkMbps = typeof conn.downlink === 'number' && conn.downlink > 0 ? conn.downlink : 0;
  return {
    speedKbps: downlinkMbps > 0 ? Math.round(downlinkMbps * 1000) : snapshot.speedKbps,
    effectiveType: conn.effectiveType ?? snapshot.effectiveType,
  };
}

function computeAdaptiveStep(currentProgress: number, speedKbps: number): number {
  const remaining = Math.max(0, 94 - currentProgress);
  if (remaining <= 0.2) {
    return 0;
  }
  // Bind progress fill velocity proportionally to live measured connection speed.
  if (speedKbps >= 10_000) {
    return Math.min(remaining, Math.max(2.5, remaining * 0.24));
  }
  if (speedKbps >= 2_000) {
    return Math.min(remaining, Math.max(1.4, remaining * 0.14));
  }
  if (speedKbps > 0) {
    return Math.min(remaining, Math.max(0.6, remaining * 0.07));
  }
  return Math.min(remaining, Math.max(1.2, remaining * 0.12));
}

function recalculateTotals(): { loaded: number; total: number } {
  let loaded = baselineLoadedBytes;
  let total = baselineLoadedBytes;
  for (const entry of transfers.values()) {
    loaded += entry.loadedBytes;
    total += Math.max(entry.totalBytes, entry.loadedBytes);
  }
  return { loaded, total };
}

function startTrickleLoop(): void {
  if (trickleTimer !== null) {
    return;
  }
  trickleTimer = setInterval(() => {
    if (transfers.size === 0) {
      if (trickleTimer !== null) {
        clearInterval(trickleTimer);
        trickleTimer = null;
      }
      return;
    }

    const navMetrics = readNavigatorSpeed();
    const speedKbps = navMetrics.speedKbps || snapshot.speedKbps;
    const nextProgress = Math.min(94, snapshot.progress + computeAdaptiveStep(snapshot.progress, speedKbps));

    snapshot = {
      ...snapshot,
      isActive: true,
      progress: Number(nextProgress.toFixed(1)),
      speedKbps,
      effectiveType: navMetrics.effectiveType,
      activeTransfers: transfers.size,
    };
    emit();
  }, 160);
}

export function initNetworkTelemetry(): () => void {
  if (typeof window === 'undefined' || initialized) {
    return () => {};
  }
  initialized = true;

  const updateConnection = () => {
    const { speedKbps, effectiveType } = readNavigatorSpeed();
    snapshot = {
      ...snapshot,
      speedKbps,
      effectiveType,
    };
    emit();
  };

  updateConnection();

  const conn = getNetworkInfo();
  conn?.addEventListener('change', updateConnection);

  // Sum real bytes & observed throughput from PerformanceResourceTiming entries.
  const ingestPerformanceEntries = () => {
    if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') {
      return;
    }
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    let bytesSum = 0;
    let totalDurationMs = 0;

    for (const r of resources) {
      const bytes = r.transferSize > 0 ? r.transferSize : r.decodedBodySize;
      if (bytes > 0) {
        bytesSum += bytes;
        if (r.duration > 1) {
          totalDurationMs += r.duration;
        }
      }
    }

    const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    for (const nav of navEntries) {
      const navBytes = nav.transferSize > 0 ? nav.transferSize : nav.decodedBodySize;
      if (navBytes > 0) {
        bytesSum += navBytes;
      }
    }

    baselineLoadedBytes = bytesSum;
    const navConn = readNavigatorSpeed();
    let observedKbps = navConn.speedKbps;
    if (observedKbps <= 0 && bytesSum > 0 && totalDurationMs > 0) {
      observedKbps = Math.round((bytesSum * 8) / totalDurationMs);
    }

    const { loaded, total } = recalculateTotals();
    snapshot = {
      ...snapshot,
      loadedBytes: loaded,
      totalBytes: total,
      speedKbps: observedKbps || snapshot.speedKbps,
      effectiveType: navConn.effectiveType,
    };
    emit();
  };

  ingestPerformanceEntries();

  let observer: PerformanceObserver | null = null;
  if (typeof PerformanceObserver !== 'undefined') {
    try {
      observer = new PerformanceObserver(() => {
        ingestPerformanceEntries();
      });
      observer.observe({ type: 'resource', buffered: true });
    } catch {
      observer = null;
    }
  }

  return () => {
    conn?.removeEventListener('change', updateConnection);
    observer?.disconnect();
    initialized = false;
  };
}

export function beginNetworkTransfer(estimatedBytes = 0): string {
  if (hideTimer !== null) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  const id = `tx-${++transferSeq}`;
  transfers.set(id, {
    loadedBytes: 0,
    totalBytes: Math.max(0, estimatedBytes),
    startedAt: typeof performance !== 'undefined' ? performance.now() : Date.now(),
  });

  const nav = readNavigatorSpeed();
  const { loaded, total } = recalculateTotals();
  snapshot = {
    isActive: true,
    progress: Math.max(snapshot.isActive ? snapshot.progress : 8, 8),
    loadedBytes: loaded,
    totalBytes: total,
    speedKbps: nav.speedKbps || snapshot.speedKbps,
    effectiveType: nav.effectiveType,
    activeTransfers: transfers.size,
  };
  emit();
  startTrickleLoop();
  return id;
}

export function updateNetworkTransfer(
  id: string,
  loadedBytes: number,
  totalBytes?: number,
): void {
  const existing = transfers.get(id);
  if (!existing) {
    return;
  }

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const elapsedMs = Math.max(1, now - existing.startedAt);
  const measuredKbps = loadedBytes > 0 ? Math.round((loadedBytes * 8) / elapsedMs) : snapshot.speedKbps;

  existing.loadedBytes = Math.max(existing.loadedBytes, loadedBytes);
  if (typeof totalBytes === 'number' && totalBytes > 0) {
    existing.totalBytes = Math.max(existing.totalBytes, totalBytes);
  }

  let activeLoaded = 0;
  let activeTotal = 0;
  for (const item of transfers.values()) {
    activeLoaded += item.loadedBytes;
    activeTotal += item.totalBytes;
  }

  const byteRatioProgress =
    activeTotal > 0 ? Math.min(98, Math.max(10, (activeLoaded / activeTotal) * 100)) : snapshot.progress;

  const { loaded, total } = recalculateTotals();
  snapshot = {
    ...snapshot,
    isActive: true,
    progress: Number(Math.max(snapshot.progress, byteRatioProgress).toFixed(1)),
    loadedBytes: loaded,
    totalBytes: total,
    speedKbps: measuredKbps > 0 ? measuredKbps : snapshot.speedKbps,
    activeTransfers: transfers.size,
  };
  emit();
}

export function completeNetworkTransfer(id: string, finalBytes = 0): void {
  const existing = transfers.get(id);
  if (existing) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsedMs = Math.max(1, now - existing.startedAt);
    if (finalBytes > 0) {
      baselineLoadedBytes += finalBytes;
      const measuredKbps = Math.round((finalBytes * 8) / elapsedMs);
      if (measuredKbps > 0) {
        snapshot.speedKbps = measuredKbps;
      }
    }
    transfers.delete(id);
  }

  const { loaded, total } = recalculateTotals();
  const stillRunning = transfers.size > 0;

  if (stillRunning) {
    snapshot = {
      ...snapshot,
      loadedBytes: loaded,
      totalBytes: total,
      activeTransfers: transfers.size,
    };
    emit();
    return;
  }

  if (trickleTimer !== null) {
    clearInterval(trickleTimer);
    trickleTimer = null;
  }

  snapshot = {
    ...snapshot,
    isActive: true,
    progress: 100,
    loadedBytes: loaded,
    totalBytes: Math.max(total, loaded),
    activeTransfers: 0,
  };
  emit();

  hideTimer = setTimeout(() => {
    if (transfers.size === 0) {
      snapshot = {
        ...snapshot,
        isActive: false,
        progress: 0,
      };
      emit();
    }
  }, 550);
}

export function subscribeNetworkTelemetry(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getNetworkTelemetrySnapshot(): NetworkTelemetrySnapshot {
  return snapshot;
}

export function getServerNetworkTelemetrySnapshot(): NetworkTelemetrySnapshot {
  return SERVER_SNAPSHOT;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) {
    return '0 KB';
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatSpeed(speedKbps: number): string {
  if (speedKbps <= 0) {
    return 'Measuring...';
  }
  if (speedKbps >= 1000) {
    return `${(speedKbps / 1000).toFixed(1)} Mbps`;
  }
  return `${Math.round(speedKbps)} Kbps`;
}
