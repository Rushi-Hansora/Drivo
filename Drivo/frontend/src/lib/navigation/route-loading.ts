'use client';

type Listener = () => void;

const listeners = new Set<Listener>();
let navigating = false;
let failsafeTimer: ReturnType<typeof setTimeout> | null = null;

function notify(): void {
  listeners.forEach((listener) => listener());
}

/** Activates the global route-transition overlay with an 8s failsafe auto-reset. */
export function startRouteTransition(): void {
  if (failsafeTimer) {
    clearTimeout(failsafeTimer);
  }
  if (!navigating) {
    navigating = true;
    notify();
  }
  if (typeof window !== 'undefined') {
    failsafeTimer = setTimeout(() => {
      stopRouteTransition();
    }, 8000);
  }
}

/** Clears the active route-transition overlay state once navigation renders. */
export function stopRouteTransition(): void {
  if (failsafeTimer) {
    clearTimeout(failsafeTimer);
    failsafeTimer = null;
  }
  if (navigating) {
    navigating = false;
    notify();
  }
}

export function isRouteTransitionPending(): boolean {
  return navigating;
}

export function subscribeRouteTransition(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
