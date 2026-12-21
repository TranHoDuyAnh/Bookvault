import { ChevronDown } from 'lucide-react';
import { budgetWeeks } from '@/lib/budget';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { calendarDateLabel } from '@/lib/vietnamCalendar';

export function BudgetWeeks({ month, amount, spent }: { month: string; amount: number; spent: string[] }) {
  const weeks = budgetWeeks(month, amount, spent);
  const floor = weeks[4].limit;
  const ceiling = weeks[0].limit;

  return (
    <details className="group rounded-[1.5rem] border border-border bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="font-semibold">Sinh hoạt theo 5 tuần</span>
        <span className="inline-flex items-center gap-2 text-sm text-text-secondary">
          {floor === ceiling ? formatMoney(floor) : `${formatMoney(floor)} – ${formatMoney(ceiling)}`} / tuần
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
        </span>
      </summary>
      <ul className="divide-y divide-border border-t border-border px-4 sm:px-5">
        {weeks.map(({ number, start, end, limit, spent: used }) => (
          <li key={number} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
            <div>
              <p className="font-semibold">Tuần {number}</p>
              <p className="text-xs text-text-muted">{start ? `${calendarDateLabel(start)} – ${calendarDateLabel(end)}` : 'Tiền chừa cho kỳ ngắn'}</p>
            </div>
            <p className={cn('tabular-nums', used > BigInt(limit) ? 'text-warning' : 'text-text-secondary')}>
              {formatMoney(used)} / {formatMoney(limit)}
            </p>
          </li>
        ))}
      </ul>
    </details>
  );
}
