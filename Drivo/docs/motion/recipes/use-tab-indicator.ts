"use client";
// lib/motion/use-tab-indicator.ts : a sliding underline with transform only (no layout library).
import { useLayoutEffect, type RefObject } from "react";

/** Writes --tab-x and --tab-w on the tab list. CSS moves the indicator with transform. */
export function useTabIndicator(listRef: RefObject<HTMLElement | null>, activeKey: string) {
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const place = () => {
      const active = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!active) return;
      list.style.setProperty("--tab-x", `${active.offsetLeft}px`);
      list.style.setProperty("--tab-w", `${active.offsetWidth}`);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(list);
    return () => ro.disconnect();
  }, [listRef, activeKey]);
}
