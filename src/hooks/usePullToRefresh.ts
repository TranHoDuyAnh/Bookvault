'use client';

import { useEffect, useRef, useState } from 'react';

const TRIGGER = 64;
const MAX_PULL = 96;

/**
 * Pull-down-to-refresh for touch devices. iOS home-screen apps have no browser
 * chrome, so there is no built-in way to reload.
 */
export function usePullToRefresh(onRefresh: () => Promise<unknown> | void) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const pullRef = useRef(0);
  const refreshRef = useRef(onRefresh);

  useEffect(() => {
    refreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return;

    const setPullValue = (value: number) => {
      pullRef.current = value;
      setPull(value);
    };

    const onTouchStart = (e: TouchEvent) => {
      // Ignore while a sheet/modal has locked the page scroll.
      const locked = document.body.style.overflow === 'hidden';
      startY.current = window.scrollY <= 0 && !locked ? e.touches[0].clientY : null;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startY.current === null) return;
      const dy = e.touches[0].clientY - startY.current;
      if (dy > 0 && window.scrollY <= 0) {
        setPullValue(Math.min(MAX_PULL, dy * 0.5));
      } else {
        setPullValue(0);
      }
    };

    const onTouchEnd = async () => {
      const shouldRefresh = pullRef.current >= TRIGGER;
      startY.current = null;
      setPullValue(0);
      if (!shouldRefresh) return;
      setRefreshing(true);
      try {
        await refreshRef.current();
      } finally {
        setRefreshing(false);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  return { pull, refreshing, triggerDistance: TRIGGER };
}
