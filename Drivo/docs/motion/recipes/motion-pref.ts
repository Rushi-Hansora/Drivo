// lib/motion/motion-pref.ts : the user's "Reduce animations" setting (System / Reduced / Full).
// A cookie, not localStorage, so the server can render the right state with no flash. It holds no secret.
export type MotionPref = "system" | "reduced" | "full";
export const MOTION_COOKIE = "drivo_motion";

export function parseMotionPref(value: string | undefined): MotionPref {
  return value === "reduced" || value === "full" ? value : "system";
}

/** Put this string in an inline <script> in <head> (before first paint). It sets <html data-motion="reduced|full">. */
export const motionInitScript = `(function(){try{var m=document.cookie.match(/(?:^|; )${MOTION_COOKIE}=(reduced|full)/);var v=m?m[1]:(matchMedia('(prefers-reduced-motion: reduce)').matches?'reduced':'full');document.documentElement.setAttribute('data-motion',v)}catch(e){}})()`;

export function saveMotionPref(pref: MotionPref): void {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  if (pref === "system") {
    document.cookie = `${MOTION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  } else {
    document.cookie = `${MOTION_COOKIE}=${pref}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  }
  const resolved = pref === "system" ? (matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduced" : "full") : pref;
  document.documentElement.setAttribute("data-motion", resolved);
}
