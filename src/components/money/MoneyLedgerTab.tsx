'use client';

import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Tags, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { ErrorState } from '@/components/common/ErrorState';
import { QuickEntry } from '@/components/layout/QuickEntry';
import { MoneyBalance } from '@/components/money/MoneyBalance';
import { MoneyCategoryManager } from '@/components/money/MoneyCategoryManager';
import { MoneyEntryEditor } from '@/components/money/MoneyEntryEditor';
import { MoneyLedger, type LedgerFilter } from '@/components/money/MoneyLedger';
import { MoneyPeriod } from '@/components/money/MoneyPeriod';
import { MoneyBreakdown } from '@/components/money/MoneyBreakdown';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useMoney } from '@/hooks/useMoney';
import { useBudgetFunds } from '@/hooks/useBudget';
import { formatMoney, moneyMonth, summarizeMoney } from '@/lib/money';
import { fold } from '@/lib/search';
import { vietnamDateKey } from '@/lib/vietnamCalendar';
import type { MoneyEntry, MoneyKind } from '@/types/money';

type Editor =
  | { type: 'entry'; entry?: MoneyEntry; date: string; kind?: MoneyKind }
  | { type: 'categories' };

const EMPTY_FILTER: LedgerFilter = { kind: 'all', category: '', term: '', date: '' };
const PAGE_SIZE = 30;

export function MoneyLedgerTab({ today, active, onActivate }: {
  today: string | null;
  active: boolean;
  onActivate: () => void;
}) {
  const current = today?.slice(0, 7) ?? null;
  const [chosenMonth, setChosenMonth] = useState<string | null>(null);
  const month = chosenMonth ?? current;
  const money = useMoney(month, today);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [filter, setFilter] = useState<LedgerFilter>(EMPTY_FILTER);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const categories = money.categories.data ?? [];
  const entries = money.entries.data ?? [];
  const { funds } = useBudgetFunds(active && entries.some(({ budget_fund }) => !!budget_fund));
  const fundNames = new Map(funds.data?.map(({ id, name }) => [id, name]));
  const categoryMap = new Map(categories.map((category) => [category.id, category]));
  const used = new Set(entries.map(({ category_id }) => category_id));
  const availableCategories = categories.filter((category) => (filter.kind === 'all' || filter.kind === category.kind) &&
    (!category.is_archived || used.has(category.id) || filter.category === category.id));
  const term = fold(filter.term.trim());
  const filtered = entries.filter((entry) => (filter.kind === 'all' || entry.kind === filter.kind) &&
    (!filter.category || entry.category_id === filter.category) &&
    (!filter.date || entry.entry_date === filter.date) &&
    (!term || fold(`${entry.note ?? ''} ${categoryMap.get(entry.category_id)?.name ?? ''} ${fundNames.get(entry.budget_fund ?? '') ?? ''}`).includes(term)));
  const summary = summarizeMoney(entries);
  const error = money.categories.error ?? money.entries.error;
  const ready = money.categories.isSuccess && money.entries.isSuccess && !money.loading;
  const period = month ? moneyMonth(month) : null;
  const todayExpense = ready && today && month === current
    ? entries.reduce((total, entry) => entry.entry_date === today && entry.kind === 'EXPENSE' ? total + BigInt(entry.amount) : total, BigInt(0))
    : null;

  function changeMonth(value: string) {
    setChosenMonth(value === current ? null : value);
    if (value !== current) setFilter((previous) => ({ ...previous, date: '' }));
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
    <>
      {ready && <QuickEntry entry="money" open={() => {
        onActivate();
        openEntry(undefined, vietnamDateKey());
      }} />}
      <div role="tabpanel" id="money-ledger-panel" aria-labelledby="money-ledger-tab" hidden={!active} className="space-y-5 sm:space-y-7">
        <MoneyBalance balance={money.balance.data} hasError={money.balance.isError} canRecord={money.categories.isSuccess}
          todayExpense={todayExpense} onViewToday={() => {
            if (!today) return;
            updateFilter({ ...EMPTY_FILTER, kind: 'EXPENSE', date: today });
            document.getElementById('money-ledger-title')?.focus();
          }}
          onRetry={() => void money.balance.refetch()} onRecord={(kind) => openEntry(kind, vietnamDateKey())} />
        <section aria-label="Thu chi theo tháng" className="space-y-3 sm:space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {current && month && <MoneyPeriod month={month} current={current} onChange={changeMonth} />}
            <Button type="button" size="sm" variant="outline" className="rounded-full px-4"
              disabled={!money.categories.isSuccess} onClick={() => setEditor({ type: 'categories' })}>
              <Tags aria-hidden="true" className="size-4" /> Danh mục
            </Button>
          </div>
          {error ? <ErrorState title="Không tải được sổ thu chi" description={error.message}
            onRetry={() => { void money.categories.refetch(); void money.entries.refetch(); }} />
            : !ready || !today ? <Skeleton className="h-60 rounded-3xl" />
            : (
              <div className="grid min-w-0 items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(16rem,1fr)] lg:grid-rows-[auto_1fr]">
                <dl className="grid min-w-0 grid-cols-2 gap-2 rounded-[1.5rem] border border-border bg-card p-3 sm:grid-cols-3 lg:col-start-2 lg:row-start-1 lg:grid-cols-2">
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
                  <div className="col-span-2 min-w-0 rounded-2xl bg-accent p-3 sm:col-span-1 lg:col-span-2">
                    <dt className="flex items-center gap-2 text-xs font-medium text-text-secondary"><Wallet aria-hidden="true" className="size-4 shrink-0 text-primary" /> Thu trừ chi trong tháng</dt>
                    <dd className="mt-1 wrap-anywhere text-base font-bold tabular-nums sm:text-lg">{summary.net > BigInt(0) ? '+' : ''}{formatMoney(summary.net)}</dd>
                  </div>
                </dl>
                <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
                  <MoneyLedger entries={filtered.slice(0, limit)} count={filtered.length} categories={categoryMap} fundNames={fundNames}
                    availableCategories={availableCategories} filter={filter} today={today} onFilter={updateFilter} onAdd={() => openEntry()}
                    onEdit={(entry) => setEditor({ type: 'entry', entry, date: entry.entry_date })}
                    more={filtered.length > limit ? () => setLimit(limit + PAGE_SIZE) : null} />
                </div>
                {entries.length > 0 && (
                  <div className="min-w-0 lg:col-start-2 lg:row-start-2">
                    <MoneyBreakdown summary={summary} categories={categoryMap} onChoose={(id, kind) => {
                      updateFilter({ ...EMPTY_FILTER, kind, category: id });
                      document.getElementById('money-ledger')?.scrollIntoView({ block: 'start' });
                    }} />
                  </div>
                )}
              </div>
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
    </>
  );
}
