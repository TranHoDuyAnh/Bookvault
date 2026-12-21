'use client';

import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { parseMoneyAmount } from '@/lib/money';
import type { BudgetWeekLimits, BudgetWeekSnapshot } from '@/types/budget';

interface CategoryLimit {
  key: string;
  categoryId: string;
  originalName: string;
  amount: string;
}

export function BudgetWeekEditor({ dates, snapshot, busy, onSave, onClose }: {
  dates: string;
  snapshot: BudgetWeekSnapshot;
  busy: boolean;
  onSave: (limits: BudgetWeekLimits) => Promise<void>;
  onClose: () => void;
}) {
  const [revision] = useState(snapshot.revision);
  const [rows, setRows] = useState<CategoryLimit[]>(() => snapshot.items.map((item) => ({
    key: item.id,
    categoryId: item.category_id ?? '',
    originalName: item.name,
    amount: String(item.limit),
  })));
  const [reserve, setReserve] = useState(() => String(snapshot.reserve_limit ?? ''));
  const [error, setError] = useState('');
  const categoryNames = new Map(snapshot.categories.map(({ id, name }) => [id, name]));

  function updateRow(key: string, patch: Partial<CategoryLimit>) {
    setRows((current) => current.map((row) => row.key === key ? { ...row, ...patch } : row));
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const limits: Record<string, number> = {};
    for (const row of rows) {
      const name = categoryNames.get(row.categoryId);
      if (!name) {
        setError('Chọn danh mục chi đang dùng trong Thu chi hoặc xóa dòng chưa khớp.');
        return;
      }
      if (row.categoryId in limits) {
        setError(`Danh mục ${name} chỉ có một hạn mức mỗi tuần.`);
        return;
      }
      const amount = parseMoneyAmount(row.amount);
      if (amount === null) {
        setError(`Nhập hạn mức hợp lệ cho ${name}.`);
        return;
      }
      limits[row.categoryId] = amount;
    }
    const reserveAmount = reserve.trim() ? parseMoneyAmount(reserve) : null;
    if (reserve.trim() && reserveAmount === null) {
      setError('Nhập hạn mức Dự phòng hợp lệ hoặc để trống.');
      return;
    }
    try {
      await onSave({ revision, limits, reserve: reserveAmount });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không lưu được ngân sách tuần.');
    }
  }

  return (
    <Modal isOpen title="Sửa ngân sách tuần" maxWidth="lg" onClose={() => { if (!busy) onClose(); }}>
      <form className="space-y-4" onSubmit={submit}>
        <p className="text-sm text-text-secondary">Áp dụng cho tuần {dates}. Hạn mức Sinh hoạt dùng danh mục chi từ sổ Thu chi.</p>
        {!snapshot.categories.length && (
          <p role="alert" className="text-sm text-destructive">Chưa có danh mục chi đang dùng. Hãy thêm hoặc khôi phục danh mục trong Thu chi.</p>
        )}
        <fieldset disabled={busy} className="min-w-0 space-y-3">
          <legend className="sr-only">Hạn mức theo danh mục chi</legend>
          {rows.map((row, index) => {
            const missing = Boolean(row.originalName && !categoryNames.has(row.categoryId));
            return (
              <div key={row.key} className="rounded-xl border border-border p-3">
                <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)_auto]">
                  <Select label={`Danh mục chi ${index + 1}`} value={missing ? '' : row.categoryId}
                    onChange={(event) => updateRow(row.key, { categoryId: event.target.value, originalName: '' })}>
                    <option value="">Chọn danh mục chi</option>
                    {snapshot.categories.map(({ id, name }) => <option key={id} value={id}
                      disabled={id !== row.categoryId && rows.some((other) => other.categoryId === id)}>{name}</option>)}
                  </Select>
                  <Input label={`Hạn mức ${index + 1} (₫)`} inputMode="numeric" maxLength={18} value={row.amount}
                    onChange={(event) => updateRow(row.key, { amount: event.target.value })} />
                  <Button type="button" variant="ghost" size="icon" aria-label={`Xóa hạng mục ${index + 1}`}
                    onClick={() => { setRows((current) => current.filter(({ key }) => key !== row.key)); setError(''); }}>
                    <Trash2 aria-hidden="true" className="size-4" />
                  </Button>
                </div>
                {missing && <p className="mt-2 text-xs text-destructive">Danh mục “{row.originalName}” chưa có hoặc đã lưu trữ trong Thu chi.</p>}
              </div>
            );
          })}
          <Button type="button" variant="outline" size="sm" disabled={!snapshot.categories.length}
            onClick={() => setRows((current) => [...current, { key: crypto.randomUUID(), categoryId: '', originalName: '', amount: '' }])}>
            <Plus aria-hidden="true" className="size-4" /> Thêm hạng mục
          </Button>
          <Input label="Hạn mức quỹ Dự phòng (₫)" inputMode="numeric" maxLength={18} value={reserve}
            placeholder="Để trống để bỏ hạn mức" onChange={(event) => { setReserve(event.target.value); setError(''); }} />
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>Hủy</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu ngân sách tuần'}</Button>
        </div>
      </form>
    </Modal>
  );
}
