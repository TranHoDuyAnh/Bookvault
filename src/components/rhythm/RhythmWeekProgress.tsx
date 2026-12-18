import { Check, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { RHYTHM_COLORS, type summarizeRhythmWeek } from '@/lib/rhythm';
import { cn } from '@/lib/utils';
import type { RhythmHabit } from '@/types/database';

export function RhythmWeekProgress({
  current, rows, onEdit,
}: {
  current: boolean;
  rows: ReturnType<typeof summarizeRhythmWeek>;
  onEdit: (habit: RhythmHabit) => void;
}) {
  return (
    <section aria-labelledby="rhythm-week-title" className="min-w-0 rounded-3xl border border-border bg-card p-4 sm:p-5">
      <h2 id="rhythm-week-title" className="mb-2 text-base font-bold text-foreground">{current ? 'Mục tiêu tuần này' : 'Tổng kết tuần đã chọn'}</h2>
      {rows.length === 0 ? <p className="text-sm text-text-muted">{current ? 'Chưa có mục tiêu đang theo dõi.' : 'Chưa có ghi nhận cho tuần này.'}</p> : (
        <ul className="divide-y divide-border">
          {rows.map(({ habit, done, rest, target }) => (
            <li key={habit.id} className="space-y-1.5 py-2.5 last:pb-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex min-w-0 items-start gap-2 text-sm font-semibold text-foreground">
                  <span aria-hidden="true" className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', RHYTHM_COLORS[habit.color].dot)} />
                  <span className="wrap-break-word">{habit.title}</span>
                </h3>
                {current && <Button variant="ghost" size="icon" className="size-9 shrink-0" aria-label={`Sửa mục tiêu · ${habit.title}`} onClick={() => onEdit(habit)}><Pencil aria-hidden="true" className="size-4" /></Button>}
              </div>
              <div className="flex flex-wrap justify-between gap-x-2 gap-y-1 text-xs text-text-muted">
                <span className="flex items-center gap-1 font-semibold tabular-nums text-foreground">
                  {current && done >= target && <Check aria-label="Đạt mục tiêu" className="size-3.5 text-success" />}{current ? `${done}/${target} buổi` : `${done} buổi đã làm`}
                </span>
                {rest > 0 && <span>{rest} ngày nghỉ{current && target !== habit.weekly_target ? ` · gốc ${habit.weekly_target} buổi` : ''}</span>}
              </div>
              {current && <div role="progressbar" aria-label={`Tiến độ tuần · ${habit.title}`} aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(done, target)} className="h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className={cn('h-full rounded-full motion-safe:transition-[width]', RHYTHM_COLORS[habit.color].bar)} style={{ width: `${Math.min(100, (done / target) * 100)}%` }} />
              </div>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
