'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { formatMoney, isMoneyDate, parseMoneyAmount } from '@/lib/money';
import type { PersonalDebt, PersonalDebtAction } from '@/services/personalDebt';

export type DebtEditor =
  | { type: 'debt'; id: string; debt?: PersonalDebt }
  | { type: 'fund'; id: string; kind: 'FUND_IN' | 'FUND_OUT' }
  | { type: 'payment'; id: string; debt: PersonalDebt };

export function PersonalDebtForm({ editor, fund, today, busy, onClose, onSave }: {
  editor: DebtEditor;
  fund: bigint;
  today: string;
  busy: boolean;
  onClose: () => void;
  onSave: (action: PersonalDebtAction) => Promise<void>;
}) {
  const [error, setError] = useState('');
  const debt = editor.type === 'fund' ? undefined : editor.debt;
  const title = editor.type === 'debt' ? debt ? 'Sửa khoản nợ' : 'Thêm khoản nợ'
    : editor.type === 'payment' ? 'Ghi trả nợ'
    : editor.kind === 'FUND_IN' ? 'Thêm tiền vào quỹ' : 'Rút tiền khỏi quỹ';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const fields = new FormData(event.currentTarget);
    const amountInput = String(fields.get('amount') ?? '').trim();
    const amount = editor.type === 'debt' && debt && /^0+$/.test(amountInput) ? 0 : parseMoneyAmount(amountInput);
    const date = String(fields.get('date') ?? '');
    if (amount === null) {
      setError('Nhập số tiền bằng số nguyên đồng.');
      return;
    }

    try {
      if (editor.type === 'debt') {
        const name = String(fields.get('name') ?? '').trim();
        if (!name || (date && !isMoneyDate(date))) throw new Error('Kiểm tra tên khoản nợ và ngày đến hạn.');
        await onSave({ type: 'save', id: editor.id, name, remaining: amount, dueOn: date || null, expectedRemaining: debt?.remaining_amount ?? null });
        return;
      }

      if (!isMoneyDate(date) || date > today) throw new Error('Chọn ngày giao dịch từ hôm nay trở về trước.');
      const fromFund = editor.type === 'payment' && fields.get('from-fund') === 'on';
      if (editor.type === 'payment' && BigInt(amount) > BigInt(editor.debt.remaining_amount)) {
        throw new Error('Số tiền trả vượt dư nợ còn lại.');
      }
      if ((fromFund || (editor.type === 'fund' && editor.kind === 'FUND_OUT')) && BigInt(amount) > fund) {
        throw new Error('Quỹ trả nợ không đủ số dư.');
      }

      await onSave({ type: 'record', id: editor.id, amount, date, fromFund,
        kind: editor.type === 'payment' ? 'PAYMENT' : editor.kind,
        debtId: editor.type === 'payment' ? editor.debt.id : null,
      });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không lưu được thay đổi.');
    }
  }

  return (
    <Modal isOpen title={title} onClose={() => { if (!busy) onClose(); }} maxWidth="sm">
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={busy} className="min-w-0 space-y-3">
          {editor.type === 'debt' && (
            <Input name="name" label="Tên khoản nợ" defaultValue={debt?.name} placeholder="Ví dụ Thẻ tín dụng Techcombank" maxLength={80} required />
          )}
          {editor.type === 'payment' && <p className="rounded-xl bg-secondary p-3 text-sm">
            <span className="block wrap-break-word font-semibold">{editor.debt.name}</span>
            <span className="text-text-secondary">Dư nợ {formatMoney(BigInt(editor.debt.remaining_amount))}</span>
          </p>}
          <Input name="amount" label={editor.type === 'debt' ? 'Dư nợ hiện tại (₫)' : 'Số tiền (₫)'} inputMode="numeric"
            maxLength={18} defaultValue={editor.type === 'debt' ? debt?.remaining_amount : undefined} placeholder="0" required />
          <Input name="date" type="date" label={editor.type === 'debt' ? 'Ngày đến hạn (tùy chọn)' : 'Ngày ghi'}
            min="1900-01-01" max={editor.type === 'debt' ? '9999-12-31' : today}
            defaultValue={editor.type === 'debt' ? debt?.due_on ?? '' : today} required={editor.type !== 'debt'} />
          {editor.type === 'payment' && (
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-border p-3 text-sm">
              <input type="checkbox" name="from-fund" defaultChecked={fund > BigInt(0)} className="size-5 shrink-0 accent-primary" />
              <span><span className="block font-semibold">Trừ tiền từ quỹ trả nợ</span><span className="text-xs text-text-muted">Còn {formatMoney(fund)} trong quỹ</span></span>
            </label>
          )}
          {editor.type === 'fund' && <p className="text-sm text-text-secondary">Số dư quỹ hiện tại <strong>{formatMoney(fund)}</strong></p>}
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>Hủy</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</Button>
        </div>
      </form>
    </Modal>
  );
}
