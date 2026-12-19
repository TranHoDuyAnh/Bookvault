import { ChevronRight, Plus, Search, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { CategoryIcon } from './CategoryIcon';
import { formatMoney, MONEY_KINDS } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import { cn } from '@/lib/utils';
import type { MoneyCategory, MoneyEntry, MoneyKind } from '@/types/money';

export type LedgerFilter = { kind: MoneyKind | 'all'; category: string; term: string };

const WEEKDAY = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' });

export function MoneyLedger({ entries, count, categories, availableCategories, filter, today, onFilter, onAdd, onEdit, more }: {
  entries: MoneyEntry[];
  count: number;
  categories: ReadonlyMap<string, MoneyCategory>;
  availableCategories: MoneyCategory[];
  filter: LedgerFilter;
  today: string;
  onFilter: (filter: LedgerFilter) => void;
  onAdd: () => void;
  onEdit: (entry: MoneyEntry) => void;
  more: (() => void) | null;
}) {
  const groups = new Map<string, MoneyEntry[]>();
  for (const entry of entries) {
    const group = groups.get(entry.entry_date);
    if (group) group.push(entry);
    else groups.set(entry.entry_date, [entry]);
  }
  const filtered = filter.kind !== 'all' || !!filter.category || !!filter.term.trim();
  return (
    <section id="money-ledger" aria-labelledby="money-ledger-title" className="min-w-0 space-y-3 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="money-ledger-title" className="text-base font-bold">Sổ giao dịch</h2>
        <p className="text-xs font-medium text-text-muted" aria-live="polite">{count} giao dịch</p>
      </div>
      <div className="grid min-w-0 gap-2 min-[375px]:grid-cols-[auto_minmax(0,1fr)]">
        <div role="group" aria-label="Lọc loại giao dịch" className="flex flex-wrap gap-1">
          {(['all', 'EXPENSE', 'INCOME'] as const).map((kind) => (
            <button key={kind} type="button" aria-pressed={filter.kind === kind}
              onClick={() => onFilter({ ...filter, kind, category: '' })}
              className={cn('min-h-11 rounded-xl px-2.5 text-sm font-semibold hover:bg-accent md:min-h-9',
                filter.kind === kind ? 'bg-accent text-accent-foreground' : 'bg-secondary text-text-secondary')}>
              {kind === 'all' ? 'Tất cả' : MONEY_KINDS[kind]}
            </button>
          ))}
        </div>
        <Select aria-label="Lọc theo danh mục" value={filter.category} onChange={(event) => onFilter({ ...filter, category: event.target.value })}>
          <option value="">Mọi danh mục</option>
          {availableCategories.map((category) => <option key={category.id} value={category.id}>{category.name}{category.is_archived && ' (đã ẩn)'}</option>)}
        </Select>
        <div className="min-w-0 min-[375px]:col-span-2">
          <Input aria-label="Tìm giao dịch" placeholder="Tìm ghi chú, danh mục…" value={filter.term} onChange={(event) => onFilter({ ...filter, term: event.target.value })}
            leftIcon={<Search className="size-4" aria-hidden="true" />} />
        </div>
      </div>
      {!entries.length ? (
        <div className="space-y-2 rounded-xl border border-dashed border-border p-4">
          <p className="flex items-center gap-2 text-sm font-semibold"><Wallet aria-hidden="true" className="size-4 text-text-muted" /> {filtered ? 'Không có giao dịch khớp bộ lọc' : 'Tháng này chưa có giao dịch'}</p>
          {filtered
            ? <Button size="sm" variant="ghost" onClick={() => onFilter({ kind: 'all', category: '', term: '' })}>Xoá bộ lọc</Button>
            : <Button size="sm" variant="ghost" onClick={onAdd}><Plus aria-hidden="true" className="size-4" /> Ghi giao dịch</Button>}
        </div>
      ) : (
        <div className="space-y-3">
          {[...groups].map(([date, items]) => (
            <div key={date}>
              <h3 className="flex flex-wrap items-baseline gap-x-2 rounded-lg bg-secondary px-2.5 py-2 text-xs">
                <time dateTime={date} className="font-bold tabular-nums">{calendarDateLabel(date)}</time>
                <span className="text-text-muted">{date === today ? 'Hôm nay' : WEEKDAY.format(new Date(`${date}T00:00:00Z`))}</span>
              </h3>
              <ul className="divide-y divide-border">
                {items.map((entry) => {
                  const category = categories.get(entry.category_id);
                  const income = entry.kind === 'INCOME';
                  return (
                    <li key={entry.id}>
                      <button type="button" onClick={() => onEdit(entry)}
                        className="flex min-h-14 w-full min-w-0 items-center gap-2 rounded-lg px-1 py-2 text-left hover:bg-accent sm:px-2">
                        <CategoryIcon icon={category?.icon} color={category?.color} />
                        <span className="min-w-0 flex-1">
                          <span className="block wrap-break-word text-sm font-semibold">{entry.note || category?.name || 'Giao dịch'}</span>
                          <span className="block wrap-break-word text-xs text-text-muted">{MONEY_KINDS[entry.kind]}{entry.note && category ? ` · ${category.name}` : ''}</span>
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
