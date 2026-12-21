'use client';

import { useState } from 'react';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, CalendarDays, Eye, EyeOff, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatMoney } from '@/lib/money';
import type { MoneyKind } from '@/types/money';

export function MoneyBalance({ balance, hasError, canRecord, todayExpense, onViewToday, onRetry, onRecord }: {
  balance: bigint | undefined;
  hasError: boolean;
  canRecord: boolean;
  todayExpense: bigint | null;
  onViewToday: () => void;
  onRetry: () => void;
  onRecord: (kind: MoneyKind) => void;
}) {
  const [hidden, setHidden] = useState(false);

  return (
    <section aria-labelledby="money-balance-title"
      className="overflow-hidden rounded-[1.75rem] bg-[#211855] bg-[radial-gradient(ellipse_at_top_right,#5145b5,transparent_72%),linear-gradient(120deg,#211855,#292466)] p-4 text-white sm:p-7">
      <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(12rem,1fr)] sm:items-stretch sm:gap-6">
        <div className="min-w-0 space-y-2">
          <div className="flex min-h-10 items-center gap-2 sm:gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/15 text-[#e2e0ff]"><Wallet aria-hidden="true" className="size-4" /></span>
            <h2 id="money-balance-title" className="text-sm font-semibold text-[#eeebff]">Tổng tiền còn lại</h2>
            {balance !== undefined && !hasError && (
              <Button type="button" variant="ghost" size="icon" onClick={() => setHidden(!hidden)}
                aria-label="Ẩn số dư" aria-pressed={hidden} className="ml-auto size-11 rounded-full text-[#eeebff] hover:bg-white/15 hover:text-white focus-visible:outline-white sm:ml-0">
                {hidden ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
              </Button>
            )}
          </div>
          {hasError ? (
            <div className="flex flex-wrap items-center gap-x-2 text-sm">
              <p role="alert">Không tải được số dư.</p>
              <Button type="button" size="sm" variant="ghost" className="text-white hover:bg-white/15 hover:text-white" onClick={onRetry}>Thử lại</Button>
            </div>
          ) : balance === undefined ? (
            <Skeleton className="h-10 w-36 bg-white/15 sm:h-14 sm:w-56" />
          ) : (
            <p aria-live="polite" className="wrap-anywhere text-[clamp(1.95rem,5vw,3.5rem)] leading-tight font-bold tracking-tight tabular-nums">
              {hidden ? <><span aria-hidden="true" className="tracking-[0.18em]">••••••</span><span className="sr-only">Số dư đang ẩn</span></> : formatMoney(balance)}
            </p>
          )}
          <p className="text-xs text-[#eeebff] sm:text-sm">Tổng thu trừ tổng chi trong sổ đến hôm nay</p>
        </div>
        <div className="flex min-w-0 flex-col justify-end gap-2">
          {todayExpense !== null && (
            <button type="button" onClick={onViewToday}
              className="flex min-h-14 w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-white/20 bg-black/15 p-2.5 text-left transition-colors hover:bg-black/25 focus-visible:outline-2 focus-visible:outline-white sm:px-3">
              <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-[#e2e0ff]" />
              <span className="min-w-0 flex-1 text-xs font-medium text-[#eeebff]">Đã chi hôm nay</span>
              <span className="wrap-anywhere text-right text-sm font-bold tabular-nums">{formatMoney(todayExpense)}</span>
              <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </button>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <Button type="button" size="lg" disabled={!canRecord} onClick={() => onRecord('EXPENSE')}
              className="rounded-xl bg-[#b7fc54] px-3 text-[#1d2920] hover:bg-[#d0ff91] focus-visible:outline-white">
              <ArrowUpRight aria-hidden="true" className="size-4" /> Ghi chi
            </Button>
            <Button type="button" size="lg" variant="outline" disabled={!canRecord} onClick={() => onRecord('INCOME')}
              className="rounded-xl border-white/25 bg-white/10 px-3 text-white hover:bg-white/20 hover:text-white focus-visible:outline-white">
              <ArrowDownLeft aria-hidden="true" className="size-4" /> Ghi thu
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
