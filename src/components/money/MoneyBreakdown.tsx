'use client';

import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { CategoryIcon } from './CategoryIcon';
import { KindToggle } from './MoneyCategoryEditor';
import { formatMoney, summarizeMoney } from '@/lib/money';
import type { MoneyCategory, MoneyKind } from '@/types/money';

const percentFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

export function MoneyBreakdown({ summary, categories, onChoose }: {
  summary: ReturnType<typeof summarizeMoney>;
  categories: ReadonlyMap<string, MoneyCategory>;
  onChoose: (id: string, kind: MoneyKind) => void;
}) {
  const [kind, setKind] = useState<MoneyKind>('EXPENSE');
  const total = summary.totals[kind];
  const rows = [...summary.byCategory[kind]].sort((a, b) => a[1] === b[1] ? 0 : a[1] < b[1] ? 1 : -1);
  const percent = (value: bigint) => Number(value * BigInt(10_000) / total) / 100;
  return (
    <section aria-labelledby="money-breakdown" className="space-y-3 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
      <h2 id="money-breakdown" className="text-base font-bold">Theo danh mục</h2>
      <KindToggle value={kind} onChange={setKind} />
      {rows.length ? (
        <>
          <div aria-hidden="true" className="flex h-2.5 overflow-hidden rounded-full bg-secondary">
            {rows.map(([id, value]) => <span key={id} className="h-full" style={{ width: `${percent(value)}%`, background: categories.get(id)?.color ?? '#8796aa' }} />)}
          </div>
          <ul className="divide-y divide-border">
            {rows.map(([id, value]) => {
              const category = categories.get(id);
              const share = percent(value);
              return (
                <li key={id}>
                  <button type="button" onClick={() => onChoose(id, kind)}
                    className="flex min-h-12 w-full min-w-0 items-center gap-2 rounded-lg px-1 py-2 text-left hover:bg-accent">
                    <CategoryIcon icon={category?.icon} color={category?.color} className="size-8 rounded-lg" />
                    <span className="min-w-0 flex-1 wrap-break-word text-sm font-semibold">{category?.name ?? 'Danh mục'}</span>
                    <span className="min-w-0 text-right">
                      <span className="block wrap-anywhere text-sm font-semibold tabular-nums">{formatMoney(value)}</span>
                      <span className="block text-xs text-text-muted">{share < 0.1 ? '< 0,1' : percentFormat.format(share)}%</span>
                    </span>
                    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-text-muted" />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : <p className="text-sm text-text-muted">Tháng này chưa có khoản {kind === 'EXPENSE' ? 'chi' : 'thu'}.</p>}
    </section>
  );
}
