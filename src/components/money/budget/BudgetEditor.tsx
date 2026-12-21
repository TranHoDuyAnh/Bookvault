'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { parseMoneyAmount } from '@/lib/money';
import type { BudgetFund, BudgetAmounts } from '@/types/budget';

function readAmount(value: FormDataEntryValue | null) {
  const text = String(value ?? '').trim();
  if (/^0+$/.test(text)) return 0;
  const amount = parseMoneyAmount(text);
  if (amount === null) throw new Error('Nhập số tiền hợp lệ bằng đồng.');
  return amount;
}

export function BudgetEditor({ plan, funds, busy, onSave, onClose }: {
  plan: BudgetAmounts | null;
  funds: BudgetFund[];
  busy: boolean;
  onSave: (amounts: BudgetAmounts) => Promise<void>;
  onClose: () => void;
}) {
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const fields = new FormData(event.currentTarget);
    try {
      const actual = fields.get('actual_salary');
      await onSave({
        expected_salary: readAmount(fields.get('expected_salary')),
        actual_salary: String(actual ?? '').trim() ? readAmount(actual) : null,
        allocations: Object.fromEntries(funds.flatMap(({ id, archived_at }) => {
          const previous = plan?.allocations[id];
          if (archived_at) return previous === undefined ? [] : [[id, previous]];
          return [[id, readAmount(fields.get(id))]];
        })),
      });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không lưu được ngân sách.');
    }
  }

  return (
    <Modal isOpen title={plan ? 'Sửa ngân sách' : 'Lập ngân sách'} maxWidth="lg" onClose={() => { if (!busy) onClose(); }}>
      <form className="space-y-4" onSubmit={submit}>
        <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2" disabled={busy}>
          <Input name="expected_salary" label="Lương dự kiến (₫)" inputMode="numeric" maxLength={18} defaultValue={plan?.expected_salary ?? 0} required />
          <Input name="actual_salary" label="Lương thực nhận (₫)" inputMode="numeric" maxLength={18} defaultValue={plan?.actual_salary ?? ''} placeholder="Có thể để trống" />
          {funds.filter(({ archived_at }) => !archived_at).map(({ id, name }) => (
            <Input key={id} name={id} label={`Quỹ ${name.toLocaleLowerCase('vi-VN')} (₫)`} inputMode="numeric"
              maxLength={18} defaultValue={plan?.allocations[id] ?? 0} required />
          ))}
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>Hủy</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu ngân sách'}</Button>
        </div>
      </form>
    </Modal>
  );
}
