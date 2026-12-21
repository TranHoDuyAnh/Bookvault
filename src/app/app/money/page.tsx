'use client';

import { useState, useSyncExternalStore } from 'react';
import { Plus, Tags } from 'lucide-react';
import { toast } from 'sonner';
import { ErrorState } from '@/components/common/ErrorState';
import { QuickEntry } from '@/components/layout/QuickEntry';
import { MoneyAccountForm, MoneyTransferForm } from '@/components/money/MoneyAccountForms';
import { MoneyAccounts } from '@/components/money/MoneyAccounts';
import { MoneyCategoryManager } from '@/components/money/MoneyCategoryManager';
import { MoneyEntryEditor } from '@/components/money/MoneyEntryEditor';
import { MoneyLedger, type LedgerEntry, type LedgerFilter } from '@/components/money/MoneyLedger';
import { MoneyPeriod } from '@/components/money/MoneyPeriod';
import { MoneyBreakdown } from '@/components/money/MoneyBreakdown';
import { MoneyTransactionsChart } from '@/components/money/charts/MoneyTransactionsChart';
import { FinancialPlanner } from '@/components/money/planner/FinancialPlanner';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useMoney } from '@/hooks/useMoney';
import { formatMoney, moneyMonth, summarizeMoney } from '@/lib/money';
import { fold } from '@/lib/search';
import { vietnamDateKey } from '@/lib/vietnamCalendar';
import type { AccountMoneyEntry, MoneyAccount, MoneyTransfer } from '@/types/money';

type Editor =
  | { type: 'entry'; id: string; entry?: AccountMoneyEntry; date: string }
  | { type: 'transfer'; id: string; transfer?: MoneyTransfer }
  | { type: 'account'; account?: MoneyAccount }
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
  const [editor, setEditor] = useState<Editor | null>(null);
  const [filter, setFilter] = useState<LedgerFilter>(EMPTY_FILTER);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [view, setView] = useState<'ledger' | 'plan'>('ledger');
  const [selected, setSelected] = useState('');
  const accounts = money.accounts.data ?? [];
  const categories = money.categories.data ?? [];
  const categoryMap = new Map(categories.map((category) => [category.id, category]));
  const accountNames = new Map(accounts.map(({ id, name }) => [id, name]));
  const selectedName = accountNames.get(selected);
  const initialAccount = selected || accounts.find(({ is_default }) => is_default)?.id || '';
  const entries = (money.activity.data?.entries ?? []).filter((entry) => !selected || entry.account_id === selected);
  const transfers = (money.activity.data?.transfers ?? []).filter((transfer) =>
    !selected || transfer.from_account_id === selected || transfer.to_account_id === selected,
  );
  const used = new Set(entries.map(({ category_id }) => category_id));
  const availableCategories = categories.filter((category) => (filter.kind === 'all' || filter.kind === category.kind) &&
    (!category.is_archived || used.has(category.id) || filter.category === category.id));
  const term = fold(filter.term.trim());
  const filtered: LedgerEntry[] = [
    ...entries.filter((entry) => (filter.kind === 'all' || entry.kind === filter.kind) &&
      (!filter.category || entry.category_id === filter.category) &&
      (!term || fold(`${entry.note ?? ''} ${categoryMap.get(entry.category_id)?.name ?? ''} ${accountNames.get(entry.account_id) ?? ''}`).includes(term))),
    ...transfers.filter((transfer) => (filter.kind === 'all' || filter.kind === 'TRANSFER') && !filter.category &&
      (!term || fold(`${transfer.note ?? ''} ${accountNames.get(transfer.from_account_id)} ${accountNames.get(transfer.to_account_id)}`).includes(term))),
  ].sort((a, b) => b.entry_date.localeCompare(a.entry_date));
  const summary = summarizeMoney(entries);
  const error = money.accounts.error ?? money.categories.error;
  const ready = money.accounts.isSuccess && money.categories.isSuccess && !money.loading;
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
    setView('ledger');
    setEditor({ type: 'entry', id: crypto.randomUUID(), date });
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
        <h1 className="app-page-title">Tiền cá nhân</h1>
        <Button size="sm" disabled={!ready} onClick={() => openEntry()}><Plus aria-hidden="true" className="size-4" /> Ghi thu chi</Button>
      </header>
      <div role="group" aria-label="Mục Tiền cá nhân" className="inline-flex gap-1 rounded-xl border border-border bg-card p-1">
        <Button size="sm" variant={view === 'ledger' ? 'secondary' : 'ghost'} aria-pressed={view === 'ledger'} onClick={() => setView('ledger')}>Tài khoản</Button>
        <Button size="sm" variant={view === 'plan' ? 'secondary' : 'ghost'} aria-pressed={view === 'plan'} onClick={() => setView('plan')}>Kế hoạch trả nợ</Button>
      </div>

      {error ? <ErrorState title="Không tải được Tiền cá nhân" description={error.message}
        onRetry={() => { void money.accounts.refetch(); void money.categories.refetch(); }} />
        : !ready || !today ? <Skeleton className="h-60 rounded-3xl" />
        : view === 'plan' ? <FinancialPlanner today={today} accounts={accounts} categories={categories} />
        : <>
          <MoneyAccounts accounts={accounts} selected={selected} onSelect={(id) => {
            setSelected(id);
            updateFilter(EMPTY_FILTER);
            if (id) requestAnimationFrame(() => document.getElementById('money-history')?.scrollIntoView({ block: 'nearest' }));
          }} onAdd={() => setEditor({ type: 'account' })} onEdit={(account) => setEditor({ type: 'account', account })}
          onTransfer={() => setEditor({ type: 'transfer', id: crypto.randomUUID() })} />

          <section id="money-history" className="space-y-3 scroll-mt-4" aria-label="Lịch sử theo tháng">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card px-2 py-1 sm:px-3">
              {current && month && <MoneyPeriod month={month} current={current} onChange={changeMonth} />}
              <div className="flex min-w-0 items-center gap-2">
                {selectedName && <Button size="sm" variant="secondary" className="min-w-0" onClick={() => { setSelected(''); updateFilter(EMPTY_FILTER); }}
                  aria-label={`Bỏ lọc tài khoản ${selectedName}`}><span className="truncate">{selectedName}</span> ×</Button>}
                <Button size="sm" variant="ghost" onClick={() => setEditor({ type: 'categories' })}><Tags aria-hidden="true" className="size-4" /> Danh mục</Button>
              </div>
            </div>
            {money.activity.isError ? <ErrorState title="Không tải được giao dịch" description={money.activity.error.message}
              onRetry={() => void money.activity.refetch()} />
              : !money.activity.isSuccess ? <Skeleton className="h-52 rounded-2xl" />
              : <>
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
                <MoneyLedger entries={filtered.slice(0, limit)} count={filtered.length} accountNames={accountNames} selectedAccount={selected}
                  categories={categoryMap} availableCategories={availableCategories} filter={filter} today={today}
                  onFilter={updateFilter} onAdd={() => openEntry()} onDebt={() => setView('plan')} onEdit={(entry) => {
                    if ('from_account_id' in entry) setEditor({ type: 'transfer', id: entry.id, transfer: entry });
                    else setEditor({ type: 'entry', id: entry.id, entry, date: entry.entry_date });
                  }} more={filtered.length > limit ? () => setLimit(limit + PAGE_SIZE) : null} />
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
              </>}
          </section>
        </>}

      {editor?.type === 'account' && <MoneyAccountForm account={editor.account} busy={money.saveAccount.isPending}
        onClose={() => setEditor(null)} onSave={async (draft) => {
          await money.saveAccount.mutateAsync({ draft, id: editor.account?.id });
          setEditor(null);
          toast.success('Đã lưu tài khoản.');
        }} />}
      {editor?.type === 'entry' && <MoneyEntryEditor entry={editor.entry} initialDate={editor.date} accounts={accounts} initialAccount={initialAccount}
        categories={categories} loadingCategories={money.categories.isPending} categoryError={money.categories.error?.message}
        busy={money.saveEntry.isPending || money.removeEntry.isPending} savingCategory={money.saveCategory.isPending}
        onClose={() => setEditor(null)} onSave={async (draft) => {
          await money.saveEntry.mutateAsync({ draft, id: editor.id });
          if (selected && selected !== draft.account_id) setSelected(draft.account_id);
          finishTransaction('Đã lưu giao dịch.', draft.entry_date);
        }} onDelete={async (id) => {
          await money.removeEntry.mutateAsync(id);
          finishTransaction('Đã xóa giao dịch.');
        }} onSaveCategory={(draft, id) => money.saveCategory.mutateAsync({ draft, id })} />}
      {editor?.type === 'transfer' && today && <MoneyTransferForm accounts={accounts} transfer={editor.transfer} initialAccount={initialAccount}
        today={today} busy={money.saveTransfer.isPending || money.removeTransfer.isPending}
        onClose={() => setEditor(null)} onSave={async (draft) => {
          await money.saveTransfer.mutateAsync({ draft, id: editor.id });
          if (selected && selected !== draft.from_account_id && selected !== draft.to_account_id) setSelected(draft.to_account_id);
          finishTransaction('Đã lưu chuyển nội bộ.', draft.entry_date);
        }} onDelete={async (id) => {
          try {
            await money.removeTransfer.mutateAsync(id);
            finishTransaction('Đã xóa chuyển nội bộ.');
          } catch (failure) { toast.error(failure instanceof Error ? failure.message : 'Không xóa được giao dịch.'); }
        }} />}
      {editor?.type === 'categories' && <MoneyCategoryManager categories={categories} busy={money.saveCategory.isPending}
        onClose={() => setEditor(null)} onSave={(draft, id) => money.saveCategory.mutateAsync({ draft, id })} />}
    </div>
  );
}
