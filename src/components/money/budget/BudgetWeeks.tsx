'use client';

import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { MoneyProgress } from '@/components/money/MoneyProgress';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useBudgetWeek } from '@/hooks/useBudget';
import { budgetWeekCycles, budgetWeekDates, budgetWeekStart } from '@/lib/budget';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import { BudgetWeekEditor } from './BudgetWeekEditor';

const zero = BigInt(0);
const daysPerWeek = BigInt(7);

function dailyAverage(amount: bigint) {
  return formatMoney((amount + daysPerWeek / BigInt(2)) / daysPerWeek);
}

function weekEnd(start: string) {
  return start === '9999-12-27' ? '9999-12-31' : budgetWeekDates(start).end;
}

function weekLabel(start: string) {
  return `${calendarDateLabel(start)} – ${calendarDateLabel(weekEnd(start))}`;
}

export function BudgetWeeks({ anchor, today, archivedFundIds }: { anchor: string; today: string; archivedFundIds: string[] }) {
  const current = budgetWeekStart(today);
  const [chosenWeek, setChosenWeek] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const start = chosenWeek ?? budgetWeekStart(anchor);
  const dates = weekLabel(start);
  const { week, save } = useBudgetWeek(start);
  const details = week.data;
  const items = details?.items ?? [];
  const food = items.find(({ is_meals }) => is_meals);
  const unmatched = BigInt(details?.unassigned ?? '0');
  const livingSpent = items.reduce((total, item) => total + BigInt(item.spent), unmatched);
  const livingLimit = items.reduce((total, item) => total + BigInt(item.limit), zero);
  const reserveSpent = BigInt(details?.reserve_spent ?? '0');
  const reserveLimit = BigInt(details?.reserve_limit ?? 0);
  const cycles = budgetWeekCycles(start, weekEnd(start));
  const otherFunds = details?.other_funds.filter(({ id }) => !archivedFundIds.includes(id)) ?? [];

  return (
    <section aria-labelledby="budget-week-title" className="min-w-0 space-y-4 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <h3 id="budget-week-title" className="flex items-center gap-2 text-base font-bold">
            <CalendarDays aria-hidden="true" className="size-4 text-info" /> Ngân sách tuần
          </h3>
          <p className="text-xs text-text-muted">{dates}</p>
        </div>
        <div role="group" aria-label="Chọn tuần ngân sách" className="flex items-center gap-1">
          <Button type="button" size="icon" variant="ghost" aria-label="Tuần trước"
            disabled={start <= '1900-01-01'} onClick={() => setChosenWeek(budgetWeekDates(start, -1).start)}><ChevronLeft aria-hidden="true" className="size-4" /></Button>
          <Button type="button" size="sm" variant="outline" disabled={start === current} onClick={() => setChosenWeek(current)}>Tuần này</Button>
          <Button type="button" size="icon" variant="ghost" aria-label="Tuần sau"
            disabled={start >= '9999-12-27'} onClick={() => setChosenWeek(budgetWeekDates(start, 1).start)}><ChevronRight aria-hidden="true" className="size-4" /></Button>
        </div>
      </div>

      {week.isError ? (
        <ErrorState title="Không tải được ngân sách tuần" description={week.error.message} onRetry={() => void week.refetch()} />
      ) : !details ? <Skeleton className="h-44 rounded-2xl" /> : (
        <>
          <dl className="grid gap-2 sm:grid-cols-2">
            <WeekTotal label="Sinh hoạt" spent={livingSpent} limit={livingLimit} />
            <WeekTotal label="Dự phòng" spent={reserveSpent} limit={reserveLimit} />
          </dl>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-text-muted">Tổng hạn mức tuần {formatMoney(livingLimit + reserveLimit)} · {details.revision ? 'Hạn mức riêng' : 'Mẫu tuần thứ Hai'}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
              <Pencil aria-hidden="true" className="size-4" /> Sửa ngân sách tuần
            </Button>
          </div>
          <ul className="divide-y divide-border">
            {items.map((item) => {
              const remaining = BigInt(item.limit) - BigInt(item.spent);
              return (
                <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 text-sm">
                  <span className="font-medium">{item.name}</span>
                  <span className={cn('wrap-anywhere text-right tabular-nums', remaining < zero ? 'text-warning' : 'text-text-secondary')}>
                    {remaining < zero ? 'Vượt ' : 'Còn '}{formatMoney(remaining < zero ? -remaining : remaining)} / {formatMoney(item.limit)}
                  </span>
                  {!item.available && <p className="w-full text-xs text-destructive">Danh mục chưa có hoặc đã lưu trữ trong Thu chi.</p>}
                </li>
              );
            })}
            {unmatched > zero && (
              <li className="flex flex-wrap justify-between gap-1 py-2.5 text-sm text-text-secondary">
                <span>Chi Sinh hoạt chưa khớp hạng mục</span><span className="wrap-anywhere tabular-nums">{formatMoney(unmatched)}</span>
              </li>
            )}
          </ul>
          <p className="text-xs text-text-muted">
            Trung bình mỗi ngày · {food && `${food.name} ${dailyAverage(BigInt(food.limit))} · `}Sinh hoạt {dailyAverage(livingLimit)} · Cả dự phòng {dailyAverage(livingLimit + reserveLimit)}
          </p>
          {otherFunds.length > 0 && (
            <div className="space-y-2 rounded-xl bg-background p-3">
              <p className="text-xs font-semibold text-text-secondary">Chi từ quỹ khác trong tuần</p>
              <ul className="space-y-1">
                {otherFunds.map(({ id, name, spent }) => (
                  <li key={id} className="flex flex-wrap justify-between gap-2 text-xs text-text-secondary">
                    <span className="wrap-anywhere">{name}</span><span className="wrap-anywhere tabular-nums">{formatMoney(BigInt(spent))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {cycles.length > 1 && (
            <div className="space-y-1 rounded-xl bg-secondary p-3 text-xs text-text-secondary">
              <p className="font-semibold text-foreground">Chi trong tuần này theo kỳ lương</p>
              {cycles.map((cycle) => {
                const split = details.cycles[cycle];
                return <p key={cycle}>Kỳ {calendarDateLabel(cycle)} · Sinh hoạt {formatMoney(BigInt(split?.living ?? '0'))} · Dự phòng {formatMoney(BigInt(split?.reserve ?? '0'))}</p>;
              })}
            </div>
          )}
          {editing && <BudgetWeekEditor key={start} dates={dates} snapshot={details} busy={save.isPending}
            onClose={() => setEditing(false)} onSave={async (limits) => {
              await save.mutateAsync(limits);
              setEditing(false);
            }} />}
        </>
      )}
    </section>
  );
}

function WeekTotal({ label, spent, limit }: { label: string; spent: bigint; limit: bigint }) {
  const remaining = limit - spent;
  return (
    <div className="min-w-0 rounded-xl bg-background p-3">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className={cn('mt-1 wrap-anywhere text-lg font-bold tabular-nums', remaining < zero ? 'text-warning' : 'text-success')}>
        {remaining < zero ? 'Vượt ' : 'Còn '}{formatMoney(remaining < zero ? -remaining : remaining)}
      </dd>
      <dd className="wrap-anywhere text-xs text-text-secondary">Đã chi {formatMoney(spent)} / {formatMoney(limit)}</dd>
      <dd><MoneyProgress className="mt-2.5" label={`Mức sử dụng ${label} trong tuần`} value={spent}
        limit={limit} tone={remaining < zero ? 'warning' : 'primary'} /></dd>
    </div>
  );
}
