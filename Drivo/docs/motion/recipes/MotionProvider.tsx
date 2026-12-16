"use client";
// components/motion/MotionProvider.tsx : mount ONLY in the (app) route group, never on the landing page.
import { LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

export type MotionPref = "system" | "reduced" | "full";

// Features load after first paint, so the initial JS is the small "m" core only.
const loadFeatures = () => import("./features").then((mod) => mod.default);

export function MotionProvider({ children, pref }: { children: ReactNode; pref: MotionPref }) {
  const reducedMotion = pref === "reduced" ? "always" : pref === "full" ? "never" : "user";
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion={reducedMotion}>{children}</MotionConfig>
    </LazyMotion>
  );
}
