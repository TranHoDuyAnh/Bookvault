'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { debtInstallments, debtPrincipal, optionalPlanAmount } from '@/lib/financialPlanner';
import { formatMoney, isMoneyDate, parseMoneyAmount } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import type { FinancialPlanAction } from '@/services/financialPlanner';
import type { DebtPayment, FundAllocation, MoneyDebt, MoneyFund } from '@/types/financialPlanner';
import type { MoneyCategory, MoneyEntry } from '@/types/money';
import { PlanForm, planText } from './PlanSetup';

type FormProps = {
  requestId: string;
  today: string;
  categories: MoneyCategory[];
  busy: boolean;
  onClose: () => void;
  onSave: (action: FinancialPlanAction, date: string) => Promise<void>;
};

export function SalaryAllocation({ requestId, today, categories, busy, onClose, onSave, income, funds, allocations }: FormProps & {
  income: MoneyEntry[];
  funds: MoneyFund[];
  allocations: FundAllocation[];
}) {
  const earnings = income.filter((entry) => entry.kind === 'INCOME' && entry.entry_date <= today);
  const options = categories.filter((cat) => cat.kind === 'INCOME' && !cat.is_archived);
  const [source, setSource] = useState(earnings[0]?.id ?? '');
  const [rawAmount, setRawAmount] = useState('');
  const [parts, setParts] = useState<Record<string, string>>(() => Object.fromEntries(
    allocations.filter((line) => line.entry_id === earnings[0]?.id).map((line) => [line.fund_id, String(line.amount)]),
  ));
  const existing = earnings.find(({ id }) => id === source);
  const available = existing?.amount ?? parseMoneyAmount(rawAmount);
  const lines = funds.map(({ id }) => ({ fund_id: id, amount: optionalPlanAmount(parts[id] ?? '') }));
  const assigned = lines.reduce((sum, line) => sum + (line.amount ?? 0), 0);
  const excess = available !== null && assigned > available;
  const assignedCounts = new Set(allocations.map(({ entry_id }) => entry_id));

  function selectIncome(value: string) {
    setSource(value);
    setParts(Object.fromEntries(allocations.filter((line) => line.entry_id === value).map((line) => [line.fund_id, String(line.amount)])));
  }

  return (
    <PlanForm title="Phân bổ lương" busy={busy} onClose={onClose} submitLabel="Lưu phân bổ" disabled={!funds.length || excess || (!source && !options.length)}
      onSave={async (fields) => {
        if (available === null || excess || lines.some(({ fund_id, amount }) => parts[fund_id]?.trim() && amount === null)) {
          throw new Error('Kiểm tra số tiền từng quỹ và tổng tiền thực nhận.');
        }
        const date = existing?.entry_date ?? planText(fields, 'date');
        const category = planText(fields, 'category');
        if (!isMoneyDate(date) || date > today || (!existing && !category)) throw new Error('Chọn ngày thực nhận và danh mục thu hợp lệ.');
        await onSave({ type: 'salary', entryId: source || requestId,
          allocations: lines.flatMap(({ fund_id, amount }) => amount ? [{ fund_id, amount }] : []),
          income: existing ? undefined : { categoryId: category, amount: available, date },
        }, date);
      }}>
      <Select label="Khoản thu dùng để phân bổ" value={source} onChange={(event) => selectIncome(event.target.value)}>
        <option value="">Ghi khoản lương mới</option>
        {earnings.map((entry) => <option key={entry.id} value={entry.id}>
          {calendarDateLabel(entry.entry_date)} · {entry.note || categories.find(({ id }) => id === entry.category_id)?.name || 'Khoản thu'} · {formatMoney(entry.amount)}{assignedCounts.has(entry.id) ? ' · Đã chia quỹ' : ''}
        </option>)}
      </Select>
      {!existing && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Lương thực nhận (₫)" value={rawAmount} onChange={(event) => setRawAmount(event.target.value)} inputMode="numeric" maxLength={18} required />
          <Input name="date" label="Ngày thực nhận" type="date" min="1900-01-01" max={today} defaultValue={today} required />
          <Select name="category" label="Danh mục thu" defaultValue={options.find((cat) => cat.name === 'Lương')?.id ?? options[0]?.id ?? ''} required>
            <option value="" disabled>Chọn danh mục</option>
            {options.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
          </Select>
          {!options.length && <p className="text-sm text-text-muted">Thêm danh mục thu trong Sổ giao dịch để ghi lương mới.</p>}
        </div>
      )}
      <div className="grid max-h-64 gap-3 overflow-y-auto p-1 sm:grid-cols-2">
        {funds.map((fund) => <Input key={fund.id} label={`${fund.name} (₫)`} inputMode="numeric" maxLength={18} value={parts[fund.id] ?? ''}
          placeholder="0" onChange={(event) => setParts({ ...parts, [fund.id]: event.target.value })} />)}
      </div>
      <p className={excess ? 'text-sm text-destructive' : 'text-sm text-text-secondary'}>
        Đã phân bổ <strong>{formatMoney(assigned)}</strong>{available !== null && (excess
          ? ` · Vượt ${formatMoney(assigned - available)}` : ` · Chưa phân bổ ${formatMoney(available - assigned)}`)}
      </p>
    </PlanForm>
  );
}

export function RecordDebtPayment({ requestId, today, categories, busy, onClose, onSave, debt, payments }: FormProps & {
  debt: MoneyDebt;
  payments: DebtPayment[];
}) {
  const options = categories.filter((cat) => cat.kind === 'EXPENSE' && !cat.is_archived);
  const remaining = debtPrincipal(debt, payments);
  const installments = debtInstallments(debt, payments, today);
  const [dueOn, setDueOn] = useState(installments[0]?.dueOn ?? debt.first_due_on);
  const [paidOn, setPaidOn] = useState(today);
  const [rawPrincipal, setPrincipal] = useState('');
  const [rawCharge, setCharge] = useState(debt.estimated_charge === 0 ? '0' : '');
  const principal = optionalPlanAmount(rawPrincipal);
  const charge = optionalPlanAmount(rawCharge);

  return (
    <PlanForm title={`Ghi trả nợ · ${debt.name}`} busy={busy} onClose={onClose} submitLabel="Lưu lần trả" disabled={!options.length}
      onSave={async (fields) => {
        const categoryId = planText(fields, 'category');
        if (principal === null || charge === null || principal > remaining || principal + charge <= 0) {
          throw new Error('Nhập tiền gốc không vượt dư nợ và lãi/phí thực trả. Nhập 0 nếu khoản đó không phát sinh.');
        }
        if (!categoryId || !isMoneyDate(dueOn) || !isMoneyDate(paidOn) || paidOn < debt.balance_on || paidOn > today) {
          throw new Error('Kiểm tra kỳ trả, ngày thanh toán và danh mục chi.');
        }
        await onSave({ type: 'payment', categoryId, draft: { entry_id: requestId, debt_id: debt.id, due_on: dueOn, paid_on: paidOn, principal, charge } }, paidOn);
      }}>
      <p className="text-sm text-text-secondary">Dư gốc hiện tại <strong className="text-foreground">{formatMoney(remaining)}</strong></p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Kỳ đến hạn" type="date" min={debt.first_due_on} max="9999-12-31" value={dueOn} onChange={(event) => setDueOn(event.target.value)} required />
        <Input label="Ngày đã trả" type="date" min={debt.balance_on} max={today} value={paidOn} onChange={(event) => setPaidOn(event.target.value)} required />
        <Input label="Tiền gốc đã trả (₫)" inputMode="numeric" maxLength={18} value={rawPrincipal} onChange={(event) => setPrincipal(event.target.value)} required />
        <Input label="Lãi/phí đã trả (₫)" inputMode="numeric" maxLength={18} value={rawCharge} onChange={(event) => setCharge(event.target.value)} placeholder="Nhập 0 nếu không có" required />
        <Select name="category" label="Danh mục chi" defaultValue={options.find((cat) => cat.name === 'Chi khác')?.id ?? options[0]?.id ?? ''} required>
          <option value="" disabled>Chọn danh mục</option>
          {options.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
        </Select>
      </div>
      {!options.length && <p className="text-sm text-text-muted">Thêm danh mục chi trong Sổ giao dịch để ghi thanh toán.</p>}
      {principal !== null && charge !== null && <p className="text-sm text-text-secondary">Ghi vào sổ thu chi <strong>{formatMoney(principal + charge)}</strong></p>}
    </PlanForm>
  );
}
