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
    const stored = JSON.parse(raw) as Partial<DeviceLayout> | null;
    const tabs = stored?.mobileTabs;
    const validTabs = Array.isArray(tabs) && tabs.length === 2 && tabs[0] !== tabs[1]
      && tabs.every((tab) => MOBILE_TAB_OPTIONS.some(({ href }) => href === tab));
    return { compactSidebar: stored?.compactSidebar === true, mobileTabs: validTabs ? tabs : defaults.mobileTabs };
  } catch {
    return defaults;
  }
}

function save(changes: Partial<DeviceLayout>) {
  const next = JSON.stringify({ ...readLayout(getSnapshot()), ...changes });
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
