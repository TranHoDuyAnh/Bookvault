'use client';

import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { CategoryIcon } from './CategoryIcon';
import { KindToggle, MoneyCategoryEditor } from './MoneyCategoryEditor';
import type { SaveCategory } from './MoneyCategoryManager';
import { formatMoney, isMoneyDate, parseMoneyAmount } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import { cn } from '@/lib/utils';
import { useBudgetFunds } from '@/hooks/useBudget';
import type { MoneyCategory, MoneyEntry, MoneyEntryDraft, MoneyKind } from '@/types/money';

export function MoneyEntryEditor({ entry, initialDate, initialKind = 'EXPENSE', categories, loadingCategories, categoryError, busy, savingCategory, onClose, onSave, onDelete, onSaveCategory }: {
  entry?: MoneyEntry;
  initialDate: string;
  initialKind?: MoneyKind;
  categories: MoneyCategory[];
  loadingCategories: boolean;
  categoryError?: string;
  busy: boolean;
  savingCategory: boolean;
  onClose: () => void;
  onSave: (draft: MoneyEntryDraft) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSaveCategory: SaveCategory;
}) {
  const [kind, setKind] = useState<MoneyKind>(entry?.kind ?? initialKind);
  const [amountInput, setAmount] = useState(entry?.amount.toString() ?? '');
  const [date, setDate] = useState(entry?.entry_date ?? initialDate);
  const [note, setNote] = useState(entry?.note ?? '');
  const { funds } = useBudgetFunds(kind === 'EXPENSE');
  const [fund, setFund] = useState(entry?.budget_fund ?? '');
  const fundOptions = funds.data?.filter(({ archived_at }) => !archived_at) ?? [];
  const archivedFund = funds.data?.find(({ id, archived_at }) => id === entry?.budget_fund && archived_at);
  const [categoryId, setCategoryId] = useState(entry?.category_id ?? '');
  const [newCategory, setNewCategory] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amount = parseMoneyAmount(amountInput);
  const available = categories.filter((category) => category.kind === kind && (!category.is_archived || category.id === entry?.category_id));
  const selected = available.find(({ id }) => id === categoryId);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!amount || !selected || !isMoneyDate(date) || busy) return;
    setError(null);
    const budgetFund = (kind === 'EXPENSE' && fund) || null;
    try {
      await onSave({
        amount, kind, category_id: selected.id, entry_date: date, note: note.trim() || null,
        // Omit the field when unused so ordinary entries also work on the previous schema.
        ...((budgetFund || entry?.budget_fund) && { budget_fund: budgetFund }),
      });
    }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Không lưu được giao dịch.'); }
  }

  return (
    <>
      <Modal isOpen title={entry ? 'Sửa giao dịch' : kind === 'INCOME' ? 'Ghi khoản thu' : 'Ghi khoản chi'} onClose={() => { if (!busy && !savingCategory) onClose(); }} maxWidth="lg">
        <form onSubmit={submit} className="space-y-4">
          <KindToggle value={kind} onChange={(next) => {
            if (next === kind) return;
            setKind(next);
            setCategoryId(entry?.kind === next ? entry.category_id : '');
          }} />
          <div className="rounded-2xl border border-border bg-background p-3">
            <Input label="Số tiền" value={amountInput} onChange={(event) => setAmount(event.target.value)} inputMode="numeric" maxLength={18}
              placeholder="0" required className="h-14 font-semibold tabular-nums md:h-12 md:text-xl" rightIcon={<span aria-hidden="true" className="text-sm font-semibold">₫</span>}
              error={amountInput && !amount ? 'Nhập số tiền nguyên dương bằng đồng, ví dụ 45.000.' : undefined} />
            {amount && <p className="mt-1 text-xs font-medium tabular-nums text-text-muted">{formatMoney(amount)}</p>}
          </div>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <Input label="Ngày giao dịch" type="date" min="1900-01-01" max="9999-12-31" value={date}
              onChange={(event) => setDate(event.target.value)} required className="min-w-0" />
            <Input label="Ghi chú" value={note} onChange={(event) => setNote(event.target.value)} maxLength={250} placeholder="Không bắt buộc" />
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Danh mục</legend>
            {loadingCategories && <p role="status" className="text-sm text-text-muted">Đang tải danh mục…</p>}
            {categoryError && <p role="alert" className="text-sm text-destructive">{categoryError}</p>}
            <div className="grid max-h-52 grid-cols-2 gap-1.5 overflow-y-auto overscroll-contain p-0.5 sm:grid-cols-3">
              {available.map((category) => (
                <button type="button" key={category.id} aria-pressed={selected?.id === category.id} onClick={() => setCategoryId(category.id)}
                  className={cn('flex min-h-11 min-w-0 items-center gap-2 rounded-xl border px-1.5 py-1 text-left text-xs font-semibold hover:bg-accent',
                    selected?.id === category.id ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card text-text-secondary')}>
                  <CategoryIcon icon={category.icon} color={category.color} className="size-7 rounded-lg" />
                  <span className="min-w-0 wrap-break-word">{category.name}{category.is_archived && ' (đã ẩn)'}</span>
                </button>
              ))}
            </div>
            <Button type="button" size="sm" variant="ghost" className="mt-1 text-primary" disabled={loadingCategories || !!categoryError} onClick={() => setNewCategory(true)}>
              <Plus aria-hidden="true" className="size-4" /> Thêm danh mục
            </Button>
          </fieldset>
          {kind === 'EXPENSE' && (
            <Select label="Quỹ ngân sách (tùy chọn)" value={fund} onChange={(event) => setFund(event.target.value)}>
              <option value="">Không gắn quỹ</option>
              {archivedFund && <option value={archivedFund.id}>{archivedFund.name} (đã xóa)</option>}
              {fund && !archivedFund && !fundOptions.some(({ id }) => id === fund) && <option value={fund}>Quỹ đã gắn</option>}
              {fundOptions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </Select>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
            {entry && <Button type="button" variant="ghost" className="mr-auto text-destructive" disabled={busy} onClick={() => setDeleting(true)}><Trash2 aria-hidden="true" className="size-4" /> Xoá</Button>}
            <Button type="submit" disabled={!amount || !selected || !isMoneyDate(date) || busy}>{busy ? 'Đang lưu…' : 'Lưu giao dịch'}</Button>
          </div>
        </form>
      </Modal>
      {newCategory && <MoneyCategoryEditor initialKind={kind} lockedKind busy={savingCategory} onClose={() => setNewCategory(false)}
        onSave={async (draft) => {
          const category = await onSaveCategory(draft);
          setCategoryId(category.id);
          setNewCategory(false);
        }} />}
      {entry && deleting && (
        <ConfirmDialog isOpen title="Xoá giao dịch?" description={`${formatMoney(entry.amount)} · ${calendarDateLabel(entry.entry_date)}`}
          confirmText="Xoá giao dịch" isDestructive isLoading={busy} onClose={() => { if (!busy) setDeleting(false); }}
          onConfirm={async () => {
            try { await onDelete(entry.id); }
            catch (issue) { setError(issue instanceof Error ? issue.message : 'Không xoá được giao dịch.'); }
          }} />
      )}
    </>
  );
}
