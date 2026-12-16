import { evaluateMaintenanceItem, type EvaluatedMaintenanceItem } from './maintenance.ts';
import type { MaintenanceItem } from '@/types/database';

export interface TaskGroups {
  overdue: EvaluatedMaintenanceItem[];
  today: EvaluatedMaintenanceItem[];
  soon: EvaluatedMaintenanceItem[];
}

/**
 * Splits maintenance items into what needs attention now.
 * Snoozed and paused items are left out; "soon" is limited to `soonWindowDays`.
 */
export function groupMaintenanceForToday(
  items: MaintenanceItem[],
  today: Date = new Date(),
  soonWindowDays = 7
): TaskGroups {
  const evaluated = items.map((item) => evaluateMaintenanceItem(item, today));

  const byDue = (a: EvaluatedMaintenanceItem, b: EvaluatedMaintenanceItem) =>
    a.daysUntilDue - b.daysUntilDue;

  const overdue = evaluated.filter((e) => e.urgency === 'OVERDUE').sort(byDue);

  const dueToday = evaluated
    .filter((e) => e.urgency === 'DUE_SOON' && e.daysUntilDue <= 0)
    .sort(byDue);

  const soon = evaluated
    .filter(
      (e) =>
        e.urgency === 'DUE_SOON' &&
        e.daysUntilDue > 0 &&
        e.daysUntilDue <= soonWindowDays
    )
    .sort(byDue);

  return { overdue, today: dueToday, soon };
}
