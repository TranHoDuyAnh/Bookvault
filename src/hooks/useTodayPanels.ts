'use client';

import { useSyncExternalStore } from 'react';
import { DEFAULT_TODAY_PANELS, readTodayPanels, type TodayPanels } from '@/lib/todayPanels';

const eventName = 'homebase:today-panels';

function subscribe(update: () => void) {
  window.addEventListener(eventName, update);
  window.addEventListener('storage', update);
  return () => {
    window.removeEventListener(eventName, update);
    window.removeEventListener('storage', update);
  };
}

const serverSnapshot = () => null;

export function useTodayPanels(userId: string | undefined) {
  const key = userId ? `homebase.today.panels.${userId}` : null;
  const raw = useSyncExternalStore(subscribe, () => {
    try {
      return key ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }, serverSnapshot);

  function setPanels(panels: TodayPanels) {
    if (!key) return false;
    try {
      localStorage.setItem(key, JSON.stringify(panels));
      window.dispatchEvent(new Event(eventName));
      return true;
    } catch {
      return false;
    }
  }

  return { panels: key ? readTodayPanels(raw) : DEFAULT_TODAY_PANELS, setPanels };
}
