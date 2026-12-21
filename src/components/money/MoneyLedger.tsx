'use client';

import { useId, useState } from 'react';
import { CalendarDays, ChevronRight, ListFilter, Plus, Search, Wallet, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { CategoryIcon } from './CategoryIcon';
import { formatMoney, MONEY_KINDS } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import { cn } from '@/lib/utils';
import type { MoneyCategory, MoneyEntry, MoneyKind } from '@/types/money';

export type LedgerFilter = { kind: MoneyKind | 'all'; category: string; term: string; date: string };

const WEEKDAY = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' });

export function MoneyLedger({ entries, count, categories, fundNames, availableCategories, filter, today, onFilter, onAdd, onEdit, more }: {
  entries: MoneyEntry[];
  count: number;
  categories: ReadonlyMap<string, MoneyCategory>;
  fundNames: ReadonlyMap<string, string>;
  availableCategories: MoneyCategory[];
  filter: LedgerFilter;
  today: string;
  onFilter: (filter: LedgerFilter) => void;
  onAdd: () => void;
  onEdit: (entry: MoneyEntry) => void;
  more: (() => void) | null;
}) {
  const [categoryOpen, setCategoryOpen] = useState(false);
  const categoryFilterId = useId();
  const groups = new Map<string, MoneyEntry[]>();
  for (const entry of entries) {
    const group = groups.get(entry.entry_date);
    if (group) group.push(entry);
    else groups.set(entry.entry_date, [entry]);
  }
  const filtered = filter.kind !== 'all' || !!filter.category || !!filter.term.trim() || !!filter.date;
  const selectedCategory = categories.get(filter.category);

  function clearFilters() {
    onFilter({ kind: 'all', category: '', term: '', date: '' });
    setCategoryOpen(false);
  }

  return (
    <section id="money-ledger" aria-labelledby="money-ledger-title" className="min-w-0 scroll-mt-24 space-y-4 rounded-[1.5rem] border border-border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="money-ledger-title" tabIndex={-1} className="scroll-mt-24 rounded-md text-lg font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-ring">Sổ giao dịch</h2>
        <p className="text-xs font-medium text-text-muted" aria-live="polite">{count} giao dịch</p>
      </div>
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="group" aria-label="Lọc loại giao dịch" className="grid flex-1 grid-cols-[1.2fr_1fr_1fr] gap-1 rounded-xl bg-background p-1 min-[470px]:flex-none">
            {(['all', 'INCOME', 'EXPENSE'] as const).map((kind) => (
              <button key={kind} type="button" aria-pressed={filter.kind === kind}
                onClick={() => onFilter({ ...filter, kind, category: filter.kind === kind ? filter.category : '' })}
                className={cn('min-h-9 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring sm:min-h-10',
                  filter.kind === kind ? 'bg-card text-foreground shadow-sm' : 'text-text-secondary')}>
                {kind === 'all' ? 'Tất cả' : MONEY_KINDS[kind]}
              </button>
            ))}
          </div>
          <Button type="button" variant={categoryOpen || filter.category ? 'secondary' : 'outline'}
            aria-label={selectedCategory ? `Lọc danh mục, đang chọn ${selectedCategory.name}` : 'Lọc danh mục'}
            aria-expanded={categoryOpen} aria-controls={categoryFilterId} onClick={() => setCategoryOpen(!categoryOpen)}
            className="h-11 min-w-0 max-w-[54%] rounded-xl px-3 sm:h-10">
            <ListFilter className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{selectedCategory?.name ?? (
              <><span className="min-[420px]:hidden">Lọc</span><span className="hidden min-[420px]:inline">Lọc danh mục</span></>
            )}</span>
          </Button>
        </div>
        <Input aria-label="Tìm giao dịch" placeholder="Tìm ghi chú, danh mục, quỹ…" value={filter.term} onChange={(event) => onFilter({ ...filter, term: event.target.value })}
          className="h-11 rounded-xl bg-background sm:h-10" leftIcon={<Search className="size-4" aria-hidden="true" />} />
        <div id={categoryFilterId} hidden={!categoryOpen}>
          <Select label="Lọc theo danh mục" value={filter.category} onChange={(event) => onFilter({ ...filter, category: event.target.value })}>
            <option value="">Mọi danh mục</option>
            {availableCategories.map((category) => <option key={category.id} value={category.id}>{category.name}{category.is_archived && ' (đã ẩn)'}</option>)}
          </Select>
        </div>
        {(filter.date || (filtered && entries.length > 0)) && <div className="flex flex-wrap items-center gap-2">
          {filter.date && <Button type="button" size="sm" variant="secondary" aria-label="Bỏ lọc theo ngày" onClick={() => onFilter({ ...filter, date: '' })}>
            <CalendarDays aria-hidden="true" className="size-3.5" />{filter.date === today ? 'Hôm nay' : calendarDateLabel(filter.date)}<X aria-hidden="true" className="size-3.5" />
          </Button>}
          {filtered && entries.length > 0 && <Button type="button" size="sm" variant="ghost" className="text-primary" onClick={clearFilters}>Xóa bộ lọc</Button>}
        </div>}
      </div>
      {!entries.length ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-background px-4 py-7 text-center">
          <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-card text-text-muted">
            {filtered ? <Search className="size-5" /> : <Wallet className="size-5" />}
          </span>
          <p className="text-sm font-semibold">{filtered ? 'Không có giao dịch khớp bộ lọc' : 'Tháng này chưa có giao dịch'}</p>
          {filtered
            ? <Button size="sm" variant="ghost" onClick={clearFilters}>Xóa bộ lọc</Button>
            : <Button size="sm" variant="outline" onClick={onAdd}><Plus aria-hidden="true" className="size-4" /> Ghi giao dịch</Button>}
        </div>
      ) : (
        <div className="space-y-4">
          {[...groups].map(([date, items]) => (
            <div key={date}>
              <h3 className="flex flex-wrap items-baseline gap-x-2 border-b border-border px-1 pb-2 text-xs">
                <time dateTime={date} className="font-bold tabular-nums">{calendarDateLabel(date)}</time>
                <span className="text-text-muted">{date === today ? 'Hôm nay' : WEEKDAY.format(new Date(`${date}T00:00:00Z`))}</span>
              </h3>
              <ul className="divide-y divide-border">
                {items.map((entry) => {
                  const category = categories.get(entry.category_id);
                  const income = entry.kind === 'INCOME';
                  const fund = fundNames.get(entry.budget_fund ?? '');
                  return (
                    <li key={entry.id}>
                      <button type="button" onClick={() => onEdit(entry)}
                        className="flex min-h-16 w-full min-w-0 items-center gap-3 rounded-xl px-1 py-2 text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring sm:px-2">
                        <CategoryIcon icon={category?.icon} color={category?.color} />
                        <span className="min-w-0 flex-1">
                          <span className="block wrap-break-word text-sm font-semibold">{entry.note || category?.name || 'Giao dịch'}</span>
                          <span className="block wrap-break-word text-xs text-text-muted">{MONEY_KINDS[entry.kind]}{entry.note && category ? ` · ${category.name}` : ''}</span>
                          {fund && <span className="mt-1 inline-block wrap-anywhere rounded-md bg-accent px-1.5 py-0.5 text-xs font-medium text-accent-foreground">{fund}</span>}
                        </span>
                        <span className={cn('max-w-[45%] wrap-anywhere text-right text-sm font-bold tabular-nums', income ? 'text-success' : 'text-foreground')}>{income ? '+' : '−'}{formatMoney(entry.amount)}</span>
                        <ChevronRight className="hidden size-4 shrink-0 text-text-muted sm:block" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {more && <Button type="button" variant="outline" size="sm" onClick={more}>Xem thêm giao dịch</Button>}
        </div>
      )}
    </section>
  );
}
