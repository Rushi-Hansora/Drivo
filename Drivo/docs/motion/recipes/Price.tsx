"use client";
// components/ui/Price.tsx : every money amount that can change on screen (quote, total, earnings).
import NumberFlow from "@number-flow/react";

export function Price({ value, currency = "INR", className }: { value: number; currency?: string; className?: string }) {
  return (
    <NumberFlow
      className={className}
      value={value}
      locales="en-IN"
      format={{ style: "currency", currency, maximumFractionDigits: 0 }}
      transformTiming={{ duration: 400, easing: "cubic-bezier(.16, 1, .3, 1)" }}
      opacityTiming={{ duration: 200, easing: "ease-out" }}
      respectMotionPreference
    />
  );
}
