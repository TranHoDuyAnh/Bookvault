'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { formatMoney } from '@/lib/money';
import { groupMoneyPeriods, moneyChartDate, moneyChartPeriodLabel, type MoneyChartGrain } from '@/lib/moneyCharts';
import { cn } from '@/lib/utils';
import type { MoneyEntry } from '@/types/money';
import { MoneyChartCanvas } from './MoneyChartCanvas';

export function MoneyTransactionsChart({ entries, first, last }: { entries: MoneyEntry[]; first: string; last: string }) {
  const [grain, setGrain] = useState<MoneyChartGrain>('week');
  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  const periods = useMemo(() => groupMoneyPeriods(entries, first, last, grain), [entries, first, last, grain]);
  const peak = periods.reduce((index, period, at) => {
    const largest = periods[index];
    return period.expense > largest.expense || (period.expense === largest.expense && period.income > largest.income) ? at : index;
  }, 0);
  const selectedIndex = periods.findIndex((period) => period.start === selectedStart);
  const active = selectedIndex >= 0 ? selectedIndex : peak;
  const current = periods[active];
  const net = current ? current.income - current.expense : BigInt(0);

  return (
    <section aria-labelledby="money-trend-title" className="min-w-0 space-y-3 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="money-trend-title" className="text-base font-bold">Thu chi theo thời gian</h2>
        <div role="group" aria-label="Gộp thu chi theo" className="flex gap-1 rounded-xl border border-border bg-secondary p-1">
          {([['week', 'Theo tuần'], ['day', 'Theo ngày']] as const).map(([value, label]) => (
            <Button key={value} type="button" size="sm" variant={grain === value ? 'outline' : 'ghost'} aria-pressed={grain === value}
              onClick={() => { if (grain !== value) { setGrain(value); setSelectedStart(null); } }}>{label}</Button>
          ))}
        </div>
      </div>
      {!entries.length || !current ? (
        <p className="rounded-xl bg-secondary p-3 text-sm text-text-secondary">Tháng này chưa có giao dịch để vẽ biểu đồ.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary">
            <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-sm bg-success" /> Thu trên vạch 0</span>
            <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-sm bg-warning" /> Chi dưới vạch 0</span>
          </div>
          <MoneyChartCanvas
            plot={{ kind: 'ledger', values: periods.map(({ income, expense }) => ({ income: Number(income), expense: Number(expense) })) }}
            labels={periods.map((period) => moneyChartPeriodLabel(period, grain))}
            selected={active} onSelect={(index) => setSelectedStart(periods[index].start)}
            label={`Biểu đồ cột thu chi ${grain === 'week' ? 'theo tuần' : 'theo ngày'} từ ${moneyChartDate(first)} đến ${moneyChartDate(last)}`}
          />
          <div className="grid gap-3 rounded-xl bg-secondary p-3 sm:grid-cols-[minmax(9rem,0.9fr)_minmax(0,2fr)] sm:items-end">
            <Select label={grain === 'week' ? 'Xem chi tiết tuần' : 'Xem chi tiết ngày'} value={current.start}
              onChange={(event) => setSelectedStart(event.target.value)}>
              {periods.map((period) => <option key={period.start} value={period.start}>{moneyChartPeriodLabel(period, grain)}</option>)}
            </Select>
            <dl aria-live="polite" className="grid grid-cols-2 gap-x-2 gap-y-2 text-xs min-[380px]:grid-cols-3">
              <div className="min-w-0"><dt className="text-text-muted">Thu</dt><dd className="wrap-break-word font-semibold tabular-nums text-success">{formatMoney(current.income)}</dd></div>
              <div className="min-w-0"><dt className="text-text-muted">Chi</dt><dd className="wrap-break-word font-semibold tabular-nums text-warning">{formatMoney(current.expense)}</dd></div>
              <div className="min-w-0"><dt className="text-text-muted">Chênh lệch</dt><dd className={cn('wrap-break-word font-semibold tabular-nums', net < BigInt(0) && 'text-destructive')}>{formatMoney(net)}</dd></div>
            </dl>
          </div>
        </>
      )}
    </section>
  );
}
