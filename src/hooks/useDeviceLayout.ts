'use client';

import { useSyncExternalStore } from 'react';
import { DEFAULT_MOBILE_TABS, MOBILE_TAB_OPTIONS } from '@/config/nav';

interface DeviceLayout {
  compactSidebar: boolean;
  mobileTabs: [string, string];
}

const STORAGE_KEY = 'homebase-device-layout';
const CHANGE_EVENT = 'homebase-device-layout-change';
const defaults: DeviceLayout = { compactSidebar: false, mobileTabs: [...DEFAULT_MOBILE_TABS] };
const defaultSnapshot = JSON.stringify(defaults);
let temporary: string | undefined;

function subscribe(update: () => void) {
  window.addEventListener('storage', update);
  window.addEventListener(CHANGE_EVENT, update);
  return () => {
    window.removeEventListener('storage', update);
    window.removeEventListener(CHANGE_EVENT, update);
  };
}

function getSnapshot() {
  if (temporary !== undefined) return temporary;
  try {
    return localStorage.getItem(STORAGE_KEY) ?? defaultSnapshot;
  } catch {
    return defaultSnapshot;
  }
}

function readLayout(raw: string): DeviceLayout {
  try {
    const stored = JSON.parse(raw) as (Partial<DeviceLayout> & { version?: number }) | null;
    const tabs = stored?.mobileTabs;
    const compactSidebar = stored?.compactSidebar === true;
    if (!Array.isArray(tabs) || tabs.length !== 2 || tabs[0] === tabs[1]) {
      return { compactSidebar, mobileTabs: defaults.mobileTabs };
    }
    const [defaultFirst, defaultSecond] = DEFAULT_MOBILE_TABS;
    const [first, second] = tabs.map((tab) => {
      if (stored?.version === undefined && tab === '/app/maintenance') return tabs.includes(defaultSecond) ? defaultFirst : defaultSecond;
      return MOBILE_TAB_OPTIONS.some(({ href }) => href === tab) ? tab : null;
    });
    return { compactSidebar, mobileTabs: [
      first ?? (second === defaultFirst ? defaultSecond : defaultFirst),
      second ?? (first === defaultSecond ? defaultFirst : defaultSecond),
    ] };
  } catch {
    return defaults;
  }
}

function save(changes: Partial<DeviceLayout>) {
  const next = JSON.stringify({ ...readLayout(getSnapshot()), ...changes, version: 2 });
  try {
    localStorage.setItem(STORAGE_KEY, next);
    temporary = undefined;
  } catch {
    temporary = next;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useDeviceLayout() {
  const layout = readLayout(useSyncExternalStore(subscribe, getSnapshot, () => defaultSnapshot));
  return {
    ...layout,
    setCompactSidebar: (compactSidebar: boolean) => save({ compactSidebar }),
    setMobileTabs: (mobileTabs: [string, string]) => save({ mobileTabs }),
  };
}
