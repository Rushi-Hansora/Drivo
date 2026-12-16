export type MotionPref = 'system' | 'reduced' | 'full';
export const MOTION_COOKIE = 'drivo_motion';

export function parseMotionPref(value: string | undefined): MotionPref {
  return value === 'reduced' || value === 'full' ? value : 'system';
}

export function isReducedMotionActive(): boolean {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-motion');
    if (attr === 'reduced') return true;
    if (attr === 'full') return false;
  }
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Inline <head> initializer so data-motion renders with zero flash before first paint. */
export const motionInitScript = `(function(){try{var m=document.cookie.match(/(?:^|; )${MOTION_COOKIE}=(reduced|full)/);var v=m?m[1]:(matchMedia('(prefers-reduced-motion: reduce)').matches?'reduced':'full');document.documentElement.setAttribute('data-motion',v);}catch(e){}})();`;

export function getSavedMotionPref(): MotionPref {
  if (typeof document === 'undefined') return 'system';
  const match = document.cookie.match(new RegExp(`(?:^|; )${MOTION_COOKIE}=(reduced|full)`));
  return parseMotionPref(match?.[1]);
}

export function saveMotionPref(pref: MotionPref): void {
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : '';
  if (pref === 'system') {
    document.cookie = `${MOTION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  } else {
    document.cookie = `${MOTION_COOKIE}=${pref}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  }
  const resolved =
    pref === 'system'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'reduced'
        : 'full'
      : pref;
  document.documentElement.setAttribute('data-motion', resolved);
  window.dispatchEvent(new CustomEvent('drivo:motion-pref', { detail: pref }));
}
