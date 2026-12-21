'use client';

import { useState, useSyncExternalStore } from 'react';
import { Plus, Tags } from 'lucide-react';
import { useMoney } from '@/hooks/useMoney';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { QuickEntry } from '@/components/layout/QuickEntry';
import { MoneyCategoryManager } from '@/components/money/MoneyCategoryManager';
import { MoneyEntryEditor } from '@/components/money/MoneyEntryEditor';
import { MoneyLedger, type LedgerFilter } from '@/components/money/MoneyLedger';
import { MoneyBreakdown } from '@/components/money/MoneyBreakdown';
import { MoneyPeriod } from '@/components/money/MoneyPeriod';
import { MoneySummary } from '@/components/money/MoneySummary';
import { MoneyTransactionsChart } from '@/components/money/charts/MoneyTransactionsChart';
import { FinancialPlanner } from '@/components/money/planner/FinancialPlanner';
import { calendarDateLabel, vietnamDateKey } from '@/lib/vietnamCalendar';
import { moneyMonth, summarizeMoney } from '@/lib/money';
import { fold } from '@/lib/search';
import { cn } from '@/lib/utils';
import type { MoneyEntry, MoneyEntryDraft } from '@/types/money';
import { toast } from 'sonner';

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
  const [editor, setEditor] = useState<{ entry?: MoneyEntry; initialDate: string } | null>(null);
  const [manage, setManage] = useState(false);
  const [filter, setFilter] = useState<LedgerFilter>(EMPTY_FILTER);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [panel, setPanel] = useState<'ledger' | 'categories'>('ledger');
  const [view, setView] = useState<'ledger' | 'plan'>('ledger');

  const categories = money.categories.data ?? [];
  const entries = money.entries.data ?? [];
  const categoryMap = new Map(categories.map((category) => [category.id, category]));
  const used = new Set(entries.map(({ category_id }) => category_id));
  const availableCategories = categories.filter((category) => (filter.kind === 'all' || filter.kind === category.kind) && (!category.is_archived || used.has(category.id) || filter.category === category.id));
  const term = fold(filter.term.trim());
  const filtered = entries.filter((entry) =>
    (filter.kind === 'all' || entry.kind === filter.kind) && (!filter.category || entry.category_id === filter.category)
      && (!term || fold(`${entry.note ?? ''} ${categoryMap.get(entry.category_id)?.name ?? ''}`).includes(term)),
  );
  const summary = summarizeMoney(entries);
  const error = money.entries.error ?? money.categories.error;
  const ready = money.entries.isSuccess && money.categories.isSuccess;
  const period = month ? moneyMonth(month) : null;

  function changeMonth(value: string) {
    setChosenMonth(value === current ? null : value);
    setLimit(PAGE_SIZE);
  }
  function updateFilter(next: LedgerFilter) {
    setFilter(next);
    setLimit(PAGE_SIZE);
  }
  function openEntry() {
    if (today) {
      setView('ledger');
      setEditor({ initialDate: month === current ? vietnamDateKey() : period?.first ?? today });
    }
  }
  function chooseCategory(id: string, kind: 'INCOME' | 'EXPENSE') {
    updateFilter({ kind, category: id, term: '' });
    setPanel('ledger');
    if (!window.matchMedia('(min-width: 64rem)').matches) {
      requestAnimationFrame(() => document.getElementById('money-ledger')?.scrollIntoView({ block: 'start' }));
    }
  }
  async function saveEntry(draft: MoneyEntryDraft) {
    await money.saveEntry.mutateAsync({ draft, id: editor?.entry?.id });
    changeMonth(draft.entry_date.slice(0, 7));
    updateFilter(EMPTY_FILTER);
    setPanel('ledger');
    setEditor(null);
    toast.success('Đã lưu giao dịch.');
  }
  async function deleteEntry(id: string) {
    await money.removeEntry.mutateAsync(id);
    setEditor(null);
    toast.success('Đã xoá giao dịch.');
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <QuickEntry entry="money" open={() => { setView('ledger'); setEditor({ initialDate: vietnamDateKey() }); }} />
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="app-page-title">Tiền cá nhân</h1>
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          <Button size="sm" variant="outline" disabled={!money.categories.isSuccess} onClick={() => setManage(true)}><Tags aria-hidden="true" className="size-4" /> Danh mục</Button>
          <Button size="sm" disabled={!today || !!error} onClick={openEntry}><Plus aria-hidden="true" className="size-4" /> Ghi thu chi</Button>
        </div>
      </header>
      <div role="group" aria-label="Mục Tiền cá nhân" className="flex w-fit gap-1 rounded-xl border border-border bg-card p-1">
        <Button type="button" size="sm" variant={view === 'ledger' ? 'secondary' : 'ghost'} aria-pressed={view === 'ledger'} onClick={() => setView('ledger')}>Sổ giao dịch</Button>
        <Button type="button" size="sm" variant={view === 'plan' ? 'secondary' : 'ghost'} aria-pressed={view === 'plan'} onClick={() => setView('plan')}>Kế hoạch</Button>
      </div>
      {period && current && month && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-2xl border border-border bg-card px-2 py-1 sm:px-3">
          <MoneyPeriod month={month} current={current} onChange={changeMonth} />
          <p className="px-2 pb-1 text-xs tabular-nums text-text-muted sm:pb-0">
            <time dateTime={period.first}>{calendarDateLabel(period.first)}</time> – <time dateTime={period.last}>{calendarDateLabel(period.last)}</time>
          </p>
        </div>
      )}
      {view === 'plan' ? (
        today && month ? <FinancialPlanner today={today} month={month} entries={entries} categories={categories} ledgerReady={ready}
          onMonth={changeMonth} /> : <Skeleton className="h-56 rounded-3xl" />
      ) : <>
      <MoneySummary totals={summary.totals} net={summary.net} ready={money.entries.isSuccess} />
      {error ? (
        <ErrorState title="Không tải được sổ thu chi" description={error.message}
          onRetry={() => { void money.categories.refetch(); void money.entries.refetch(); }} />
      ) : !ready || money.loading || !today ? (
        <Skeleton className="h-56 rounded-3xl" />
      ) : (
        <>
          {period && <MoneyTransactionsChart entries={entries} first={period.first} last={period.last} />}
          <div role="group" aria-label="Góc xem thu chi" className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1 lg:hidden">
            {([['ledger', 'Giao dịch'], ['categories', 'Theo danh mục']] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={panel === value} onClick={() => setPanel(value)}
                className={cn('min-h-11 rounded-lg border border-transparent text-sm font-semibold text-text-secondary',
                  panel === value && 'border-border bg-card text-foreground shadow-sm')}>{label}</button>
            ))}
          </div>
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.56fr)]">
            <div className={cn('min-w-0', panel !== 'ledger' && 'hidden lg:block')}>
              <MoneyLedger entries={filtered.slice(0, limit)} count={filtered.length} categories={categoryMap} availableCategories={availableCategories}
                filter={filter} today={today} onFilter={updateFilter} onAdd={openEntry} onEdit={(entry) => setEditor({ entry, initialDate: entry.entry_date })}
                more={filtered.length > limit ? () => setLimit(limit + PAGE_SIZE) : null} />
            </div>
            <div className={cn('min-w-0', panel !== 'categories' && 'hidden lg:block')}>
              <MoneyBreakdown summary={summary} categories={categoryMap} onChoose={chooseCategory} />
            </div>
          </div>
        </>
      )}
      </>}
      {editor && <MoneyEntryEditor entry={editor.entry} initialDate={editor.initialDate} categories={categories} loadingCategories={money.categories.isPending} categoryError={money.categories.error?.message}
        busy={money.saveEntry.isPending || money.removeEntry.isPending} savingCategory={money.saveCategory.isPending}
        onClose={() => setEditor(null)} onSave={saveEntry} onDelete={deleteEntry} onSaveCategory={(draft, id) => money.saveCategory.mutateAsync({ draft, id })} />}
      {manage && <MoneyCategoryManager categories={categories} busy={money.saveCategory.isPending}
        onClose={() => setManage(false)} onSave={(draft, id) => money.saveCategory.mutateAsync({ draft, id })} />}
    </div>
  );
}
