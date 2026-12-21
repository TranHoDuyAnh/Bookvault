'use client';

import { useState, useSyncExternalStore } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronDown, Tags } from 'lucide-react';
import { toast } from 'sonner';
import { ErrorState } from '@/components/common/ErrorState';
import { QuickEntry } from '@/components/layout/QuickEntry';
import { MoneyBalance } from '@/components/money/MoneyBalance';
import { MoneyCategoryManager } from '@/components/money/MoneyCategoryManager';
import { MoneyEntryEditor } from '@/components/money/MoneyEntryEditor';
import { MoneyLedger, type LedgerFilter } from '@/components/money/MoneyLedger';
import { MoneyPeriod } from '@/components/money/MoneyPeriod';
import { MoneyBreakdown } from '@/components/money/MoneyBreakdown';
import { MoneyTransactionsChart } from '@/components/money/charts/MoneyTransactionsChart';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useMoney } from '@/hooks/useMoney';
import { useUser } from '@/hooks/useUser';
import { formatMoney, moneyMonth, summarizeMoney } from '@/lib/money';
import { fold } from '@/lib/search';
import { vietnamDateKey } from '@/lib/vietnamCalendar';
import type { MoneyEntry, MoneyKind } from '@/types/money';

type Editor =
  | { type: 'entry'; entry?: MoneyEntry; date: string; kind?: MoneyKind }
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
  const money = useMoney(month, today);
  const name = useUser().profile?.display_name?.trim();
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

  function openEntry(kind?: MoneyKind, date = month === current ? vietnamDateKey() : period?.first ?? vietnamDateKey()) {
    setEditor({ type: 'entry', date, kind });
  }

  function finishTransaction(message: string, date?: string) {
    if (date) changeMonth(date.slice(0, 7));
    updateFilter(EMPTY_FILTER);
    setEditor(null);
    toast.success(message);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-7">
      {ready && <QuickEntry entry="money" open={() => openEntry(undefined, vietnamDateKey())} />}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="app-page-title">Thu chi</h1>
          {name && <p className="wrap-break-word text-sm text-text-secondary">Sổ của {name}</p>}
        </div>
        <Button type="button" size="sm" variant="outline" className="rounded-full px-4"
          disabled={!money.categories.isSuccess} onClick={() => setEditor({ type: 'categories' })}>
          <Tags aria-hidden="true" className="size-4" /> Danh mục
        </Button>
      </header>
      <MoneyBalance balance={money.balance.data} hasError={money.balance.isError} canRecord={money.categories.isSuccess}
        onRetry={() => void money.balance.refetch()} onRecord={(kind) => openEntry(kind, vietnamDateKey())} />
      <section aria-label="Thu chi theo tháng" className="space-y-3 sm:space-y-4">
        {current && month && <MoneyPeriod month={month} current={current} onChange={changeMonth} />}
        {error ? <ErrorState title="Không tải được sổ thu chi" description={error.message}
          onRetry={() => { void money.categories.refetch(); void money.entries.refetch(); }} />
          : !ready || !today ? <Skeleton className="h-60 rounded-3xl" />
          : (
            <>
              <div className="grid min-w-0 items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(16rem,1fr)] lg:grid-rows-[auto_1fr]">
                <dl className="grid min-w-0 grid-cols-2 gap-2.5 rounded-[1.5rem] border border-border bg-card p-3 sm:gap-3 lg:col-start-2 lg:row-start-1 lg:grid-cols-1">
                  <div className="min-w-0 rounded-2xl bg-success-subtle p-3">
                    <dt className="flex min-w-0 items-center gap-2 text-xs font-medium text-text-secondary">
                      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-card text-success"><ArrowDownLeft className="size-4" /></span>
                      Thu trong tháng
                    </dt>
                    <dd className="mt-1 wrap-anywhere text-base font-bold tabular-nums text-success sm:text-lg">{formatMoney(summary.totals.INCOME)}</dd>
                  </div>
                  <div className="min-w-0 rounded-2xl bg-warning-subtle p-3">
                    <dt className="flex min-w-0 items-center gap-2 text-xs font-medium text-text-secondary">
                      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-card text-warning"><ArrowUpRight className="size-4" /></span>
                      Chi trong tháng
                    </dt>
                    <dd className="mt-1 wrap-anywhere text-base font-bold tabular-nums sm:text-lg">{formatMoney(summary.totals.EXPENSE)}</dd>
                  </div>
                </dl>
                <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
                  <MoneyLedger entries={filtered.slice(0, limit)} count={filtered.length} categories={categoryMap}
                    availableCategories={availableCategories} filter={filter} today={today} onFilter={updateFilter} onAdd={() => openEntry()}
                    onEdit={(entry) => setEditor({ type: 'entry', entry, date: entry.entry_date })}
                    more={filtered.length > limit ? () => setLimit(limit + PAGE_SIZE) : null} />
                </div>
                {entries.length > 0 && (
                  <div className="min-w-0 lg:col-start-2 lg:row-start-2">
                    <MoneyBreakdown summary={summary} categories={categoryMap} onChoose={(id, kind) => {
                      updateFilter({ kind, category: id, term: '' });
                      document.getElementById('money-ledger')?.scrollIntoView({ block: 'start' });
                    }} />
                  </div>
                )}
              </div>
              {entries.length > 0 && period && <details className="group min-w-0 rounded-[1.5rem] border border-border bg-card">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[1.5rem] px-4 font-semibold focus-visible:outline-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden">
                  Biểu đồ thu chi <ChevronDown aria-hidden="true" className="size-4 text-text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <div className="px-2 pb-2 sm:px-3 sm:pb-3">
                  <MoneyTransactionsChart entries={entries} first={period.first} last={period.last} />
                </div>
              </details>}
            </>
          )}
      </section>

      {editor?.type === 'entry' && <MoneyEntryEditor entry={editor.entry} initialDate={editor.date} initialKind={editor.kind}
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
