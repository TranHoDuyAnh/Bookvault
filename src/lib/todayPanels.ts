export const TODAY_PANEL_LABELS = {
  calendar: 'Lịch đang và sắp diễn ra',
  todos: 'Việc hôm nay',
  meals: 'Đi chợ',
  money: 'Ghi thu chi',
  maintenance: 'Việc định kỳ đến hạn',
  workout: 'Tập luyện',
  habits: 'Thói quen',
  reading: 'Đọc tiếp',
} as const;

export type TodayPanel = keyof typeof TODAY_PANEL_LABELS;
export type TodayPanels = readonly [TodayPanel, TodayPanel, TodayPanel];

export const DEFAULT_TODAY_PANELS: TodayPanels = ['calendar', 'todos', 'meals'];

export function isTodayPanel(value: unknown): value is TodayPanel {
  return typeof value === 'string' && Object.hasOwn(TODAY_PANEL_LABELS, value);
}

export function readTodayPanels(raw: string | null): TodayPanels {
  if (!raw) return DEFAULT_TODAY_PANELS;
  try {
    const stored: unknown = JSON.parse(raw);
    if (!Array.isArray(stored)) return DEFAULT_TODAY_PANELS;
    const values = [...new Set([...stored.filter(isTodayPanel), ...DEFAULT_TODAY_PANELS])];
    return [values[0], values[1], values[2]];
  } catch {
    return DEFAULT_TODAY_PANELS;
  }
}

export function replaceTodayPanel(current: TodayPanels, slot: 0 | 1 | 2, panel: TodayPanel): TodayPanels {
  const next: [TodayPanel, TodayPanel, TodayPanel] = [...current];
  const previousSlot = next.indexOf(panel);
  if (previousSlot >= 0) next[previousSlot] = next[slot];
  next[slot] = panel;
  return next;
}
