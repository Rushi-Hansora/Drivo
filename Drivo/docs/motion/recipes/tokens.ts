// lib/motion/tokens.ts : must match app/motion.css (a unit test compares them)
export const dur = { instant: 80, fast: 140, base: 220, moderate: 320, slow: 480, expressive: 800 } as const;
export const exitMs = (enterMs: number) => Math.round(enterMs * 0.7);

export type Bezier = [number, number, number, number];
export const ease = {
  out: [0.16, 1, 0.3, 1] as Bezier,
  in: [0.4, 0, 1, 1] as Bezier,
  io: [0.65, 0, 0.35, 1] as Bezier,
};

export const stagger = { list: 0.04, card: 0.08, maxTotal: 0.4 } as const; // seconds
/** Delay for item i, capped so a long list never takes more than 0.4 s to finish starting. */
export const staggerDelay = (i: number, step: number = stagger.list) => Math.min(i * step, stagger.maxTotal);
