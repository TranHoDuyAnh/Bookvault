'use client';

import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatMoney } from '@/lib/money';
import type { MoneyKind } from '@/types/money';

export function MoneyBalance({ balance, hasError, canRecord, onRetry, onRecord }: {
  balance: bigint | undefined;
  hasError: boolean;
  canRecord: boolean;
  onRetry: () => void;
  onRecord: (kind: MoneyKind) => void;
}) {
  const [hidden, setHidden] = useState(false);

  return (
    <section aria-labelledby="money-balance-title"
      className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#17253e] bg-[radial-gradient(ellipse_at_top_right,#316164,transparent_66%),linear-gradient(115deg,#17253e,#193849)] px-5 py-5 text-white sm:px-8 sm:py-7">
      <div aria-hidden="true" className="pointer-events-none absolute -top-32 -right-20 -z-10 size-72 rounded-full border border-[#cbeee2]/15 sm:-top-48 sm:-right-12 sm:size-[27rem]">
        <div className="absolute inset-6 rounded-full border border-[#cbeee2]/15 sm:inset-9" />
        <div className="absolute inset-12 rounded-full border border-[#cbeee2]/15 sm:inset-[4.5rem]" />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-5">
        <div className="min-w-0 space-y-1">
          <div className="flex min-h-10 items-center gap-2 sm:gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-[#c7f3e1]"><Wallet aria-hidden="true" className="size-4" /></span>
            <h2 id="money-balance-title" className="text-sm font-medium text-[#d5ebe6]">Tổng tiền còn lại</h2>
            {balance !== undefined && !hasError && (
              <Button type="button" variant="ghost" size="icon" onClick={() => setHidden(!hidden)}
                aria-label="Ẩn số dư" aria-pressed={hidden} className="size-11 rounded-full text-[#d5ebe6] hover:bg-white/10 hover:text-white focus-visible:outline-white">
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
          <p className="text-xs text-[#c1dcd9] sm:text-sm">Tổng thu trừ tổng chi trong sổ đến hôm nay</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2.5 sm:w-auto">
          <Button type="button" size="lg" disabled={!canRecord} onClick={() => onRecord('INCOME')}
            className="rounded-xl bg-[#d9f5e9] px-3 text-[#173b36] hover:bg-[#bcebd7] focus-visible:outline-white sm:px-5">
            <ArrowDownLeft aria-hidden="true" className="size-4" /> Ghi thu
          </Button>
          <Button type="button" size="lg" variant="outline" disabled={!canRecord} onClick={() => onRecord('EXPENSE')}
            className="rounded-xl border-white/25 bg-white/10 px-3 text-white hover:bg-white/20 focus-visible:outline-white sm:px-5">
            <ArrowUpRight aria-hidden="true" className="size-4" /> Ghi chi
          </Button>
        </div>
      </div>
    </section>
  );
}
