// e2e/helpers/motion.ts : helpers for animation tests (Playwright).
import type { Page } from "@playwright/test";

/** Wait until every finite animation and transition on the page has finished. */
export async function settleAnimations(page: Page, timeoutMs = 5000) {
  await page.waitForFunction(
    () => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity),
    undefined,
    { timeout: timeoutMs },
  );
}

/** Looping animations still running. Checkout and auth pages must return 0. */
export async function loopingAnimations(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    document.getAnimations()
      .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations === Infinity)
      .map((a) => (a as CSSAnimation).animationName ?? "unnamed"),
  );
}

/** Sum of layout-shift scores while `action` runs. Animations must add 0. */
export async function layoutShiftDuring(page: Page, action: () => Promise<void>): Promise<number> {
  await page.evaluate(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
        if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
      }
    }).observe({ type: "layout-shift", buffered: false });
  });
  await action();
  await settleAnimations(page);
  return page.evaluate(() => (window as unknown as { __cls: number }).__cls);
}

/** Slow every running animation down (0.25 = four times slower) to inspect it by eye. */
export async function setPlaybackRate(page: Page, rate: number) {
  await page.evaluate((r) => document.getAnimations().forEach((a) => (a.playbackRate = r)), rate);
}
