'use client';

import { useEffect } from 'react';
import { useMaintenanceItems } from './useMaintenance';
import { groupMaintenanceForToday } from '@/lib/today';

type BadgeNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

/** Shows the number of overdue / due-today tasks on the home-screen icon where supported. */
export function useAppBadge() {
  const { data: items } = useMaintenanceItems();

  useEffect(() => {
    const nav = navigator as BadgeNavigator;
    if (!items || !nav.setAppBadge) return;

    const groups = groupMaintenanceForToday(items);
    const count = groups.overdue.length + groups.today.length;
    const apply = count > 0 ? nav.setAppBadge(count) : nav.clearAppBadge?.();
    apply?.catch(() => {
      // Badging needs notification permission on iOS; ignore when not granted.
    });
  }, [items]);
}
