'use client';

import { type RefObject, useLayoutEffect } from 'react';

/** Writes --tab-x and --tab-w on the tab list so CSS moves the indicator with transform only. */
export function useTabIndicator(listRef: RefObject<HTMLElement | null>, activeKey: string) {
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) {
      return undefined;
    }

    const place = () => {
      const active = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!active) {
        return;
      }
      list.style.setProperty('--tab-x', `${active.offsetLeft}px`);
      list.style.setProperty('--tab-w', `${active.offsetWidth}`);
    };

    place();
    const ro = new ResizeObserver(place);
    ro.observe(list);
    return () => ro.disconnect();
  }, [listRef, activeKey]);
}
