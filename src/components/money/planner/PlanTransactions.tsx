'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { debtInstallments, debtPrincipal, optionalPlanAmount } from '@/lib/financialPlanner';
import { formatMoney, isMoneyDate, MAX_MONEY_AMOUNT } from '@/lib/money';
import type { FinancialPlanAction } from '@/services/financialPlanner';
import type { AccountMoneyDebt, DebtPayment } from '@/types/financialPlanner';
import type { MoneyAccount, MoneyCategory } from '@/types/money';
import { MoneyForm, moneyFormText } from '../MoneyForm';

export function RecordDebtPayment({ requestId, today, categories, accounts, busy, onClose, onSave, debt, payments }: {
  requestId: string;
  today: string;
  categories: MoneyCategory[];
  accounts: MoneyAccount[];
  busy: boolean;
  onClose: () => void;
  onSave: (action: FinancialPlanAction) => Promise<void>;
  debt: AccountMoneyDebt;
  payments: DebtPayment[];
}) {
  const options = categories.filter((cat) => cat.kind === 'EXPENSE' && !cat.is_archived);
  const remaining = debtPrincipal(debt, payments);
  const installments = debtInstallments(debt, payments, today);
  const [dueOn, setDueOn] = useState(installments[0]?.dueOn ?? debt.first_due_on);
  const [paidOn, setPaidOn] = useState(today);
  const [rawPrincipal, setPrincipal] = useState('');
  const [rawCharge, setCharge] = useState(debt.estimated_charge?.toString() ?? '');
  const principal = optionalPlanAmount(rawPrincipal);
  const charge = optionalPlanAmount(rawCharge);

  return (
    <MoneyForm title={`Ghi trả nợ · ${debt.name}`} busy={busy} onClose={onClose} submitLabel="Lưu lần trả" disabled={!options.length}
      onSave={async (fields) => {
        const categoryId = moneyFormText(fields, 'category');
        const accountId = moneyFormText(fields, 'account');
        if (principal === null || charge === null || principal > remaining || principal + charge <= 0 || principal + charge > MAX_MONEY_AMOUNT) {
          throw new Error('Nhập tiền gốc không vượt dư nợ và lãi/phí thực trả. Nhập 0 nếu khoản đó không phát sinh.');
        }
        if (!accountId || !categoryId || !isMoneyDate(dueOn) || !isMoneyDate(paidOn) || paidOn < debt.balance_on || paidOn > today) {
          throw new Error('Kiểm tra kỳ trả, ngày thanh toán, tài khoản và danh mục chi.');
        }
        await onSave({ type: 'payment', categoryId, accountId, draft: { entry_id: requestId, debt_id: debt.id, due_on: dueOn, paid_on: paidOn, principal, charge } });
      }}>
      <p className="text-sm text-text-secondary">Dư gốc hiện tại <strong className="text-foreground">{formatMoney(remaining)}</strong></p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Kỳ đến hạn" type="date" min={debt.first_due_on} max="9999-12-31" value={dueOn} onChange={(event) => setDueOn(event.target.value)} required />
        <Input label="Ngày đã trả" type="date" min={debt.balance_on} max={today} value={paidOn} onChange={(event) => setPaidOn(event.target.value)} required />
        <Input label="Tiền gốc đã trả (₫)" inputMode="numeric" maxLength={18} value={rawPrincipal} onChange={(event) => setPrincipal(event.target.value)} required />
        <Input label="Lãi/phí đã trả (₫)" inputMode="numeric" maxLength={18} value={rawCharge} onChange={(event) => setCharge(event.target.value)} placeholder="Nhập 0 nếu không có" required />
        <Select name="account" label="Tài khoản chi" defaultValue={debt.auto_account_id ?? accounts.find(({ is_default }) => is_default)?.id} required>
          {accounts.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Select>
        <Select name="category" label="Danh mục chi" defaultValue={options.find((cat) => cat.name === 'Chi khác')?.id ?? options[0]?.id ?? ''} required>
          <option value="" disabled>Chọn danh mục</option>
          {options.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
        </Select>
      </div>
      {!options.length && <p className="text-sm text-text-muted">Thêm danh mục chi trong Sổ giao dịch để ghi thanh toán.</p>}
      {principal !== null && charge !== null && <p className="text-sm text-text-secondary">Ghi vào sổ thu chi <strong>{formatMoney(principal + charge)}</strong></p>}
    </MoneyForm>
  );
}
