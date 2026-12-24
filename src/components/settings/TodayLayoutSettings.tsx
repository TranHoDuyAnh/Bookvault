'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useTodayPanels } from '@/hooks/useTodayPanels';
import { DEFAULT_TODAY_PANELS, TODAY_PANEL_LABELS, isTodayPanel, replaceTodayPanel, type TodayPanels } from '@/lib/todayPanels';

const slots = [0, 1, 2] as const;

export function TodayLayoutSettings({ userId }: { userId?: string }) {
  const { panels, setPanels } = useTodayPanels(userId);
  const changed = panels.some((panel, index) => panel !== DEFAULT_TODAY_PANELS[index]);

  function save(next: TodayPanels) {
    if (!setPanels(next)) toast.error('Trình duyệt chưa lưu được bố cục.');
  }

  return (
    <section id="today-layout" aria-labelledby="today-layout-title" className="scroll-mt-24 space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 id="today-layout-title" className="text-lg font-bold">Bố cục Hôm nay</h2>
        <Link href="/app/today" className="inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">Mở Hôm nay</Link>
      </div>
      <p className="text-sm text-text-secondary">Chọn ba mục xuất hiện đầu tiên. Bố cục lưu trên trình duyệt này.</p>
      <div className="grid gap-2 md:grid-cols-3">
        {slots.map((index) => (
          <Select key={index} label={`Vị trí ${index + 1}`} value={panels[index]} disabled={!userId} onChange={(event) => {
            const next = event.target.value;
            if (isTodayPanel(next)) save(replaceTodayPanel(panels, index, next));
          }}>
            {Object.entries(TODAY_PANEL_LABELS).map(([panel, label]) => <option key={panel} value={panel}>{label}</option>)}
          </Select>
        ))}
      </div>
      {changed && <Button type="button" variant="ghost" size="sm" onClick={() => save(DEFAULT_TODAY_PANELS)}>Khôi phục mặc định</Button>}
    </section>
  );
}
