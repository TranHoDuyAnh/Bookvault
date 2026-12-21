'use client';

import { useState, useSyncExternalStore } from 'react';
import { Plus, Tags } from 'lucide-react';
import { toast } from 'sonner';
import { ErrorState } from '@/components/common/ErrorState';
import { QuickEntry } from '@/components/layout/QuickEntry';
import { MoneyCategoryManager } from '@/components/money/MoneyCategoryManager';
import { MoneyEntryEditor } from '@/components/money/MoneyEntryEditor';
import { MoneyLedger, type LedgerFilter } from '@/components/money/MoneyLedger';
import { MoneyPeriod } from '@/components/money/MoneyPeriod';
import { MoneyBreakdown } from '@/components/money/MoneyBreakdown';
import { MoneyTransactionsChart } from '@/components/money/charts/MoneyTransactionsChart';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useMoney } from '@/hooks/useMoney';
import { formatMoney, moneyMonth, summarizeMoney } from '@/lib/money';
import { fold } from '@/lib/search';
import { vietnamDateKey } from '@/lib/vietnamCalendar';
import type { MoneyEntry } from '@/types/money';

type Editor =
  | { type: 'entry'; entry?: MoneyEntry; date: string }
  | { type: 'categories' };

function subscribeToDate(update: () => void) {
  const timer = window.setInterval(update, 30_000);
  document.addEventListener('visibilitychange', update);
  return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', update); };
}

const EMPTY_FILTER: LedgerFilter = { kind: 'all', category: '', term: '' };
const PAGE_SIZE = 30;

export default function MoneyPage() {
  const today = useSyncExternalStore(subscribeToDate, vietnamDateKey, () => null);
  const current = today?.slice(0, 7) ?? null;
  const [chosenMonth, setChosenMonth] = useState<string | null>(null);
  const month = chosenMonth ?? current;
  const money = useMoney(month);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [filter, setFilter] = useState<LedgerFilter>(EMPTY_FILTER);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const categories = money.categories.data ?? [];
  const entries = money.entries.data ?? [];
  const categoryMap = new Map(categories.map((category) => [category.id, category]));
  const used = new Set(entries.map(({ category_id }) => category_id));
  const availableCategories = categories.filter((category) => (filter.kind === 'all' || filter.kind === category.kind) &&
    (!category.is_archived || used.has(category.id) || filter.category === category.id));
  const term = fold(filter.term.trim());
  const filtered = entries.filter((entry) => (filter.kind === 'all' || entry.kind === filter.kind) &&
    (!filter.category || entry.category_id === filter.category) &&
    (!term || fold(`${entry.note ?? ''} ${categoryMap.get(entry.category_id)?.name ?? ''}`).includes(term)));
  const summary = summarizeMoney(entries);
  const error = money.categories.error ?? money.entries.error;
  const ready = money.categories.isSuccess && money.entries.isSuccess && !money.loading;
  const period = month ? moneyMonth(month) : null;

  function changeMonth(value: string) {
    setChosenMonth(value === current ? null : value);
    setLimit(PAGE_SIZE);
  }

  function updateFilter(next: LedgerFilter) {
    setFilter(next);
    setLimit(PAGE_SIZE);
  }

  function openEntry(date = month === current ? vietnamDateKey() : period?.first ?? vietnamDateKey()) {
    setEditor({ type: 'entry', date });
  }

  function finishTransaction(message: string, date?: string) {
    if (date) changeMonth(date.slice(0, 7));
    updateFilter(EMPTY_FILTER);
    setEditor(null);
    toast.success(message);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 sm:space-y-5">
      {ready && <QuickEntry entry="money" open={() => openEntry(vietnamDateKey())} />}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="app-page-title">Thu chi</h1>
        <Button size="sm" disabled={!ready} onClick={() => openEntry()}><Plus aria-hidden="true" className="size-4" /> Ghi thu chi</Button>
      </header>
      {error ? <ErrorState title="Không tải được sổ thu chi" description={error.message}
        onRetry={() => { void money.categories.refetch(); void money.entries.refetch(); }} />
        : !ready || !today ? <Skeleton className="h-60 rounded-3xl" />
        : (
          <section id="money-history" className="space-y-3 scroll-mt-4" aria-label="Lịch sử theo tháng">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card px-2 py-1 sm:px-3">
              {current && month && <MoneyPeriod month={month} current={current} onChange={changeMonth} />}
              <Button size="sm" variant="ghost" onClick={() => setEditor({ type: 'categories' })}><Tags aria-hidden="true" className="size-4" /> Danh mục</Button>
            </div>
            <dl className="grid grid-cols-2 gap-2">
              <div className="min-w-0 rounded-2xl border border-border bg-card px-3 py-2.5 sm:px-4">
                <dt className="text-xs font-medium text-text-muted">Thu trong tháng</dt>
                <dd className="wrap-anywhere font-bold tabular-nums text-success">{formatMoney(summary.totals.INCOME)}</dd>
              </div>
              <div className="min-w-0 rounded-2xl border border-border bg-card px-3 py-2.5 sm:px-4">
                <dt className="text-xs font-medium text-text-muted">Chi trong tháng</dt>
                <dd className="wrap-anywhere font-bold tabular-nums">{formatMoney(summary.totals.EXPENSE)}</dd>
              </div>
            </dl>
            <MoneyLedger entries={filtered.slice(0, limit)} count={filtered.length} categories={categoryMap}
              availableCategories={availableCategories} filter={filter} today={today} onFilter={updateFilter} onAdd={() => openEntry()}
              onEdit={(entry) => setEditor({ type: 'entry', entry, date: entry.entry_date })}
              more={filtered.length > limit ? () => setLimit(limit + PAGE_SIZE) : null} />
            {entries.length > 0 && <details className="rounded-2xl border border-border bg-card p-4">
              <summary className="cursor-pointer font-semibold">Phân tích theo tháng</summary>
              <div className="mt-3 grid items-start gap-3 lg:grid-cols-[1.6fr_1fr]">
                {period && <MoneyTransactionsChart entries={entries} first={period.first} last={period.last} />}
                <MoneyBreakdown summary={summary} categories={categoryMap} onChoose={(id, kind) => {
                  updateFilter({ kind, category: id, term: '' });
                  document.getElementById('money-ledger')?.scrollIntoView({ block: 'start' });
                }} />
              </div>
            </details>}
          </section>
        )}

      {editor?.type === 'entry' && <MoneyEntryEditor entry={editor.entry} initialDate={editor.date}
        categories={categories} loadingCategories={money.categories.isPending} categoryError={money.categories.error?.message}
        busy={money.saveEntry.isPending || money.removeEntry.isPending} savingCategory={money.saveCategory.isPending}
        onClose={() => setEditor(null)} onSave={async (draft) => {
          await money.saveEntry.mutateAsync({ draft, id: editor.entry?.id });
          finishTransaction('Đã lưu giao dịch.', draft.entry_date);
        }} onDelete={async (id) => {
          await money.removeEntry.mutateAsync(id);
          finishTransaction('Đã xóa giao dịch.');
        }} onSaveCategory={(draft, id) => money.saveCategory.mutateAsync({ draft, id })} />}
      {editor?.type === 'categories' && <MoneyCategoryManager categories={categories} busy={money.saveCategory.isPending}
        onClose={() => setEditor(null)} onSave={(draft, id) => money.saveCategory.mutateAsync({ draft, id })} />}
    </div>
  );
}
