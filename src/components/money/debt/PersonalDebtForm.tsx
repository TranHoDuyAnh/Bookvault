'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { debtInstallmentDate, getDebtInstallments, MAX_DEBT_INSTALLMENTS } from '@/lib/debtInstallments';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import { formatMoney, isMoneyDate, parseMoneyAmount } from '@/lib/money';
import type { PersonalDebt, PersonalDebtAction } from '@/services/personalDebt';

export type DebtEditor =
  | { type: 'debt'; id: string; debt?: PersonalDebt }
  | { type: 'fund'; id: string; kind: 'FUND_IN' | 'FUND_OUT'; amount?: bigint }
  | { type: 'payment'; id: string; debt: PersonalDebt };

export function PersonalDebtForm({ editor, fund, today, cardDueOn, busy, onClose, onSave }: {
  editor: DebtEditor;
  fund: bigint;
  today: string;
  cardDueOn?: string;
  busy: boolean;
  onClose: () => void;
  onSave: (action: PersonalDebtAction) => Promise<void>;
}) {
  const [error, setError] = useState('');
  const debt = editor.type === 'fund' ? undefined : editor.debt;
  const [dateValue, setDateValue] = useState(editor.type === 'debt' ? debt?.due_on ?? '' : today);
  const [installments, setInstallments] = useState(String(debt?.installment_count ?? 1));
  const multiple = Number(installments) > 1;
  const nextInstallment = editor.type === 'payment' && (editor.debt.installment_count ?? 1) > 1
    ? getDebtInstallments(editor.debt).find(({ remaining }) => remaining > BigInt(0))
    : undefined;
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
        const count = Number(installments);
        if (!Number.isInteger(count) || count < 1 || count > MAX_DEBT_INSTALLMENTS) {
          throw new Error(`Nhập số kỳ từ 1 đến ${MAX_DEBT_INSTALLMENTS}.`);
        }
        if (count > 1 && (!date || !isMoneyDate(debtInstallmentDate(date, count - 1)))) {
          throw new Error('Chọn ngày đến hạn kỳ đầu hợp lệ.');
        }
        const total = BigInt(amount) + BigInt(debt?.paid_amount ?? '0');
        if (total > BigInt(0) && total < BigInt(count)) throw new Error('Mỗi kỳ phải có ít nhất 1 đồng.');
        await onSave({ type: 'save', id: editor.id, name, remaining: amount, dueOn: date || null,
          expectedRemaining: debt?.remaining_amount ?? null, installmentCount: count });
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
            {nextInstallment && <span className="mt-1 block text-xs text-text-muted">
              Kỳ {nextInstallment.number} · {calendarDateLabel(nextInstallment.dueOn)} · Còn {formatMoney(nextInstallment.remaining)}
            </span>}
          </p>}
          <Input name="amount" label={editor.type === 'debt' ? 'Dư nợ hiện tại (₫)' : 'Số tiền (₫)'} inputMode="numeric"
            maxLength={18} defaultValue={editor.type === 'fund' ? editor.amount?.toString()
              : editor.type === 'debt' ? debt?.remaining_amount : nextInstallment?.remaining.toString()} placeholder="0" required />
          <div className={editor.type === 'debt' ? 'grid items-start gap-3 min-[430px]:grid-cols-2' : undefined}>
            {editor.type === 'debt' && <Input label="Số kỳ trả theo tháng" type="number" inputMode="numeric" min={1} max={MAX_DEBT_INSTALLMENTS}
              step={1} value={installments} onChange={(event) => setInstallments(event.target.value)} required />}
            <Input name="date" type="date" label={editor.type !== 'debt' ? 'Ngày ghi' : multiple ? 'Ngày đến hạn kỳ đầu' : 'Ngày đến hạn (tùy chọn)'}
              min="1900-01-01" max={editor.type === 'debt' ? '9999-12-31' : today}
              value={dateValue} onChange={(event) => setDateValue(event.target.value)} required={editor.type !== 'debt' || multiple} />
          </div>
          {editor.type === 'debt' && cardDueOn && cardDueOn !== dateValue && (
            <Button type="button" variant="ghost" size="sm" className="text-primary" onClick={() => setDateValue(cardDueOn)}>
              Dùng hạn kỳ sao kê {calendarDateLabel(cardDueOn)}
            </Button>
          )}
          {editor.type === 'debt' && multiple && <p className="text-xs text-text-muted">
            Số tiền chia đều theo kỳ. Tháng ngắn hơn sẽ dùng ngày cuối tháng.
          </p>}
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
