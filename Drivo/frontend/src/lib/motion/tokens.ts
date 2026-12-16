// src/lib/motion/tokens.ts : must match src/app/motion.css (verified by automated parity test)
export const dur = {
  instant: 80,
  fast: 140,
  base: 220,
  moderate: 320,
  slow: 480,
  expressive: 800,
} as const;

export const exitMs = (enterMs: number) => Math.round(enterMs * 0.7);

export type Bezier = [number, number, number, number];

export const ease = {
  out: [0.16, 1, 0.3, 1] as Bezier,
  in: [0.4, 0, 1, 1] as Bezier,
  io: [0.65, 0, 0.35, 1] as Bezier,
} as const;

export const stagger = {
  list: 0.04,
  card: 0.08,
  maxTotal: 0.4,
} as const;

/** Delay for item i, capped so long lists finish starting within 0.4 s. */
export const staggerDelay = (i: number, step: number = stagger.list) =>
  Math.min(i * step, stagger.maxTotal);
