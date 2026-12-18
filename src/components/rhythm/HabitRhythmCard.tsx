import { Check, Coffee, MessageSquare } from 'lucide-react';
import { RHYTHM_COLORS } from '@/lib/rhythm';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { RhythmHabit, RhythmLog, RhythmLogStatus } from '@/types/database';

export function HabitRhythmCard({
  habit, log, busy, onSetStatus, onNote,
}: {
  habit: RhythmHabit;
  log?: RhythmLog;
  busy: boolean;
  onSetStatus: (status: RhythmLogStatus) => void;
  onNote: () => void;
}) {
  const color = RHYTHM_COLORS[habit.color];
  const done = log?.status === 'DONE';
  const rest = log?.status === 'REST';

  return (
    <li className="min-w-0 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <div className="flex min-w-[min(100%,10rem)] flex-1 items-start gap-2">
          <span aria-hidden="true" className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', color.dot)} />
          <div className="min-w-0">
            <h3 className="wrap-break-word text-sm font-semibold text-foreground">{habit.title}</h3>
            {!habit.is_active && <p className="text-xs text-text-muted">Đang tạm dừng</p>}
          </div>
        </div>
        <div role="group" aria-label={`Ghi nhận ${habit.title}`} className="flex flex-wrap items-center gap-1">
          <Button type="button" variant="outline" size="sm" aria-pressed={done} aria-label={`${done ? 'Đã làm' : 'Làm xong'} · ${habit.title}`}
            disabled={busy} onClick={() => onSetStatus('DONE')} className={cn('min-h-10 gap-1 px-2', done && 'border-emerald-200 bg-emerald-100 text-emerald-950 hover:bg-emerald-200 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200')}>
            <Check aria-hidden="true" className="size-4" /> {done ? 'Đã làm' : 'Làm xong'}
          </Button>
          <Button type="button" variant="outline" size="sm" aria-pressed={rest} aria-label={`${rest ? 'Đã nghỉ' : 'Nghỉ'} · ${habit.title}`}
            disabled={busy} onClick={() => onSetStatus('REST')} className={cn('min-h-10 gap-1 px-2', rest && 'border-violet-200 bg-violet-100 text-violet-950 hover:bg-violet-200 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-200')}>
            <Coffee aria-hidden="true" className="size-4" /> {rest ? 'Đã nghỉ' : 'Nghỉ'}
          </Button>
          <Button type="button" variant="ghost" size="icon" title="Ghi chú" aria-label={`Ghi chú · ${habit.title}`} disabled={busy} onClick={onNote} className={cn('size-10', log?.note && 'bg-accent text-primary')}>
            <MessageSquare aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>
      {log?.note && <p className="mt-1 line-clamp-2 px-[1.125rem] text-xs leading-relaxed text-text-secondary">{log.note}</p>}
    </li>
  );
}
