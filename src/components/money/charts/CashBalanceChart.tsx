'use client';

import { useState } from 'react';
import { Select } from '@/components/ui/Select';
import { formatMoney } from '@/lib/money';
import { moneyChartDate } from '@/lib/moneyCharts';
import { cn } from '@/lib/utils';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import { MoneyChartCanvas } from './MoneyChartCanvas';

type BalancePoint = { day: string; balance: bigint | null };

const ZERO = BigInt(0);

export function CashBalanceChart({ rows, firstShortageOn }: { rows: BalancePoint[]; firstShortageOn?: string }) {
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const points = rows.filter((row) => row.balance !== null);
  if (!points.length) return null;
  const shortage = points.findIndex((row) => row.day === firstShortageOn);
  const selected = points.findIndex((row) => row.day === selectedDay);
  const active = selected >= 0 ? selected : Math.max(0, shortage);
  const current = points[active];

  return (
    <section aria-labelledby="cash-balance-chart-title" className="min-w-0 space-y-3 rounded-xl border border-border p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="cash-balance-chart-title" className="text-sm font-semibold">Số dư cuối ngày</h3>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-secondary">
          <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-0.5 w-3 bg-primary" /> Số dư dự kiến</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-0.5 w-3 bg-destructive" /> Thiếu tiền</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="w-3 border-t border-dashed border-text-muted" /> Vạch 0 ₫</span>
        </div>
      </div>
      <MoneyChartCanvas
        plot={{ kind: 'cashflow', values: points.map(({ balance }) => Number(balance)), firstShortage: shortage }}
        labels={points.map(({ day }) => moneyChartDate(day))} selected={active} onSelect={(index) => setSelectedDay(points[index].day)}
        label={`Đường số dư cuối ngày có vạch 0 đồng. ${firstShortageOn ? `Thiếu tiền lần đầu ngày ${calendarDateLabel(firstShortageOn)}.` : 'Chưa thấy thiếu hụt trong khoảng dự báo.'}`}
      />
      <div className="flex flex-wrap items-end justify-between gap-2 rounded-lg bg-secondary p-2.5">
        <div className="min-w-40">
          <Select label="Xem số dư ngày" value={current.day} onChange={(event) => setSelectedDay(event.target.value)}>
            {points.map(({ day }) => <option key={day} value={day}>{calendarDateLabel(day)}</option>)}
          </Select>
        </div>
        <p aria-live="polite" className={cn('wrap-break-word pb-1 text-sm font-semibold tabular-nums', (current.balance ?? ZERO) < ZERO && 'text-destructive')}>
          {formatMoney(current.balance ?? ZERO)}
        </p>
      </div>
    </section>
  );
}
