import { addDays, format, isValid, parseISO } from 'date-fns';
import { CATEGORY_MAP, type EvaluatedMaintenanceItem } from './maintenance.ts';
import { fold } from './search.ts';

export const WORK_SECTIONS = {
  attention: 'Cần làm',
  upcoming: 'Sắp tới',
  snoozed: 'Đã hoãn',
  paused: 'Tạm ngưng',
} as const;
export type WorkSection = keyof typeof WORK_SECTIONS;
export type WorkView = WorkSection | 'all';

export function workSection(entry: EvaluatedMaintenanceItem): WorkSection {
  if (entry.urgency === 'PAUSED') return 'paused';
  if (entry.urgency === 'SNOOZED') return 'snoozed';
  if (entry.urgency === 'OVERDUE' || entry.daysUntilDue === 0 || (entry.kmRemaining !== null && entry.kmRemaining <= 200)) return 'attention';
  return 'upcoming';
}

export function matchesWorkSearch(entry: EvaluatedMaintenanceItem, query: string, customCategoryName?: string): boolean {
  const item = entry.item;
  const metadata = CATEGORY_MAP[item.category];
  const text = fold([item.title, item.vehicle_name, item.provider_name, item.notes, customCategoryName ?? metadata?.label].filter(Boolean).join(' '));
  return fold(query).split(/\s+/).every((term) => text.includes(term));
}

export function snoozeBaseDate(originalDue: string, today: string): string {
  return originalDue > today ? originalDue : today;
}

export function workDateOffset(base: string, days: number): string {
  return format(addDays(parseISO(base), days), 'yyyy-MM-dd');
}

export function workDateLabel(date: string): string {
  const parsed = parseISO(date);
  return isValid(parsed) ? format(parsed, 'dd/MM/yyyy') : date;
}
