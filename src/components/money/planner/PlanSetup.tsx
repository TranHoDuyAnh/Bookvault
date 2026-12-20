'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { isMoneyDate, parseMoneyAmount } from '@/lib/money';
import { optionalPlanAmount } from '@/lib/financialPlanner';
import type { FinancialPlanAction } from '@/services/financialPlanner';
import type { FinancialPlanSettings, MoneyDebt, MoneyFund } from '@/types/financialPlanner';

export function PlanForm({ title, busy, onClose, onSave, children, submitLabel = 'Lưu', disabled = false }: {
  title: string;
  busy: boolean;
  onClose: () => void;
  onSave: (fields: FormData) => Promise<void>;
  children: ReactNode;
  submitLabel?: string;
  disabled?: boolean;
}) {
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || disabled) return;
    setError('');
    try {
      await onSave(new FormData(event.currentTarget));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không lưu được kế hoạch.');
    }
  }

  return (
    <Modal isOpen title={title} onClose={() => { if (!busy) onClose(); }} maxWidth="lg">
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={busy} className="min-w-0 space-y-3">{children}</fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Hủy</Button>
          <Button type="submit" disabled={busy || disabled}>{busy ? 'Đang lưu…' : submitLabel}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function planText(fields: FormData, key: string) {
  return String(fields.get(key) ?? '').trim();
}

type Setup =
  | { type: 'settings'; values: FinancialPlanSettings }
  | { type: 'fund'; item?: MoneyFund }
  | { type: 'debt'; item?: MoneyDebt; hasPayments?: boolean };

export function PlanSetup({ setup, today, busy, onClose, onSave }: {
  setup: Setup;
  today: string;
  busy: boolean;
  onClose: () => void;
  onSave: (action: FinancialPlanAction) => Promise<void>;
}) {
  if (setup.type === 'settings') return (
    <PlanForm title="Mục tiêu thoát nợ" busy={busy} onClose={onClose} onSave={async (fields) => {
      const target = planText(fields, 'target');
      const rawBudget = planText(fields, 'budget');
      const budget = optionalPlanAmount(rawBudget);
      if (!isMoneyDate(target) || (rawBudget && budget === null)) throw new Error('Kiểm tra ngày mục tiêu và ngân sách trả nợ.');
      await onSave({ type: 'settings', draft: { target_on: target, monthly_debt_budget: budget } });
    }}>
      <Input name="target" label="Hạn mục tiêu" type="date" min="1900-01-01" max="9999-12-31" required defaultValue={setup.values.target_on} />
      <Input name="budget" label="Ngân sách trả nợ mỗi tháng (₫)" inputMode="numeric" maxLength={18}
        defaultValue={setup.values.monthly_debt_budget?.toString() ?? ''} placeholder="Tùy chọn" />
      <p className="text-xs text-text-muted">So sánh ngân sách này với tổng tiền đã trả và dự kiến trả trong từng tháng.</p>
    </PlanForm>
  );

  if (setup.type === 'fund') return (
    <PlanForm title={setup.item ? 'Đổi tên quỹ' : 'Thêm quỹ'} busy={busy} onClose={onClose} onSave={async (fields) => {
      const name = planText(fields, 'name');
      if (!name) throw new Error('Nhập tên quỹ.');
      await onSave({ type: 'fund', name, id: setup.item?.id });
    }}>
      <Input label="Tên quỹ" name="name" placeholder="Ví dụ Trả nợ" defaultValue={setup.item?.name ?? ''} maxLength={60} required />
    </PlanForm>
  );

  const debt = setup.item;
  return (
    <PlanForm title={debt ? 'Sửa khoản nợ' : 'Thêm khoản nợ'} busy={busy} onClose={onClose} onSave={async (fields) => {
      const name = planText(fields, 'name');
      const principal = parseMoneyAmount(planText(fields, 'principal'));
      const balanceOn = planText(fields, 'balance');
      const firstDue = planText(fields, 'due');
      const minimum = parseMoneyAmount(planText(fields, 'minimum'));
      const rawPlanned = planText(fields, 'planned');
      const planned = rawPlanned ? parseMoneyAmount(rawPlanned) : minimum;
      const rawCharge = planText(fields, 'charge');
      const charge = optionalPlanAmount(rawCharge);
      if (!name || principal === null || minimum === null || planned === null || planned < minimum || (rawCharge && charge === null)) {
        throw new Error('Kiểm tra dư gốc, lãi/phí và số tiền trả. Số dự kiến phải từ mức tối thiểu trở lên.');
      }
      if (!isMoneyDate(balanceOn) || balanceOn > today || !isMoneyDate(firstDue) || firstDue < balanceOn) throw new Error('Kỳ trả đầu tiên phải từ ngày chốt dư gốc trở đi.');
      await onSave({ type: 'debt', id: debt?.id, draft: {
        name, opening_principal: principal, balance_on: balanceOn, first_due_on: firstDue,
        minimum_payment: minimum, planned_payment: planned, estimated_charge: charge,
      } });
    }}>
      <Input label="Tên khoản nợ" name="name" placeholder="Ví dụ Trả góp" defaultValue={debt?.name ?? ''} maxLength={80} required />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input name="principal" label="Dư gốc tại ngày chốt (₫)" inputMode="numeric" maxLength={18} defaultValue={debt?.opening_principal} readOnly={setup.hasPayments} required />
        <Input name="balance" label="Ngày chốt dư gốc" type="date" min="1900-01-01" max={today} defaultValue={debt?.balance_on ?? today} readOnly={setup.hasPayments} required />
        <Input name="due" label="Ngày đến hạn đầu tiên" type="date" min="1900-01-01" max="9999-12-31" defaultValue={debt?.first_due_on ?? ''} readOnly={setup.hasPayments} required />
        <Input name="minimum" label="Trả tối thiểu mỗi tháng (₫)" inputMode="numeric" maxLength={18} defaultValue={debt?.minimum_payment} required />
        <Input name="planned" label="Dự kiến trả mỗi tháng (₫)" inputMode="numeric" maxLength={18} defaultValue={debt?.planned_payment} placeholder="Mặc định bằng mức tối thiểu" />
        <Input name="charge" label="Lãi/phí ước tính mỗi kỳ (₫)" inputMode="numeric" maxLength={18}
          defaultValue={debt?.estimated_charge ?? ''} placeholder="Nhập 0 nếu không có" />
      </div>
      <p className="text-xs text-text-muted">Kỳ trả lặp hằng tháng, dùng ngày cuối tháng nếu tháng đó ngắn hơn. Để trống lãi/phí nếu chưa biết.</p>
      {setup.hasPayments && <p className="text-xs text-text-muted">Dư gốc và mốc bắt đầu được khóa khi đã ghi lần trả. Bạn vẫn có thể sửa mức trả và chi phí dự kiến.</p>}
    </PlanForm>
  );
}
