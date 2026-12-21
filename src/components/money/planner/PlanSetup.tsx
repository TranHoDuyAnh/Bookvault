'use client';

import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { MoneyForm, moneyFormText } from '../MoneyForm';
import { isMoneyDate, parseMoneyAmount } from '@/lib/money';
import { optionalPlanAmount } from '@/lib/financialPlanner';
import type { FinancialPlanAction } from '@/services/financialPlanner';
import type { AccountMoneyDebt, FinancialPlanSettings } from '@/types/financialPlanner';
import type { MoneyAccount } from '@/types/money';

type Setup =
  | { type: 'settings'; values: Pick<FinancialPlanSettings, 'target_on'> }
  | { type: 'debt'; item?: AccountMoneyDebt; hasPayments?: boolean };

export function PlanSetup({ setup, today, accounts, busy, onClose, onSave }: {
  setup: Setup;
  today: string;
  accounts: MoneyAccount[];
  busy: boolean;
  onClose: () => void;
  onSave: (action: FinancialPlanAction) => Promise<void>;
}) {
  if (setup.type === 'settings') return (
    <MoneyForm title="Mục tiêu thoát nợ" busy={busy} onClose={onClose} onSave={async (fields) => {
      const target = moneyFormText(fields, 'target');
      if (!isMoneyDate(target)) throw new Error('Kiểm tra ngày mục tiêu.');
      await onSave({ type: 'settings', draft: { target_on: target } });
    }}>
      <Input name="target" label="Hạn mục tiêu" type="date" min="1900-01-01" max="9999-12-31" required defaultValue={setup.values.target_on} />
    </MoneyForm>
  );

  const debt = setup.item;
  const debtAccounts = accounts.filter(({ kind }) => kind === 'DEBT');
  return (
    <MoneyForm title={debt ? 'Sửa khoản nợ' : 'Thêm khoản nợ'} busy={busy} onClose={onClose} onSave={async (fields) => {
      const name = moneyFormText(fields, 'name');
      const principal = parseMoneyAmount(moneyFormText(fields, 'principal'));
      const balanceOn = moneyFormText(fields, 'balance');
      const firstDue = moneyFormText(fields, 'due');
      const planned = parseMoneyAmount(moneyFormText(fields, 'planned'));
      const rawMinimum = moneyFormText(fields, 'minimum');
      const minimum = rawMinimum ? parseMoneyAmount(rawMinimum) : planned;
      const rawCharge = moneyFormText(fields, 'charge');
      const charge = optionalPlanAmount(rawCharge);
      if (!name || principal === null || minimum === null || planned === null || planned < minimum || (rawCharge && charge === null)) {
        throw new Error('Kiểm tra dư gốc, lãi/phí và số tiền trả. Số dự kiến phải từ mức tối thiểu trở lên.');
      }
      if (!isMoneyDate(balanceOn) || balanceOn > today || !isMoneyDate(firstDue) || firstDue < balanceOn) throw new Error('Kỳ trả đầu tiên phải từ ngày chốt dư gốc trở đi.');
      const account = moneyFormText(fields, 'account');
      if (account && (charge === null || charge >= planned)) {
        throw new Error('Để tự ghi trả nợ, nhập lãi/phí mỗi kỳ thấp hơn mức trả hằng tháng. Nhập 0 nếu không có.');
      }
      await onSave({ type: 'debt', id: debt?.id, draft: {
        name, opening_principal: principal, balance_on: balanceOn, first_due_on: firstDue,
        minimum_payment: minimum, planned_payment: planned, estimated_charge: charge, auto_account_id: account || null,
      } });
    }}>
      <Input label="Tên khoản nợ" name="name" placeholder="Ví dụ Trả góp" defaultValue={debt?.name ?? ''} maxLength={80} required />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input name="principal" label="Dư gốc tại ngày chốt (₫)" inputMode="numeric" maxLength={18} defaultValue={debt?.opening_principal} readOnly={setup.hasPayments} required />
        <Input name="balance" label="Ngày chốt dư gốc" type="date" min="1900-01-01" max={today} defaultValue={debt?.balance_on ?? today} readOnly={setup.hasPayments} required />
        <Input name="due" label="Ngày đến hạn đầu tiên" type="date" min="1900-01-01" max="9999-12-31" defaultValue={debt?.first_due_on ?? ''} readOnly={setup.hasPayments} required />
        <Input name="planned" label="Trả mỗi tháng (₫)" inputMode="numeric" maxLength={18} defaultValue={debt?.planned_payment} required />
        <Input name="charge" label="Lãi/phí ước tính mỗi kỳ (₫)" inputMode="numeric" maxLength={18}
          defaultValue={debt?.estimated_charge ?? ''} placeholder="Nhập 0 nếu không có" />
      </div>
      <details open={debt && debt.minimum_payment !== debt.planned_payment} className="rounded-xl border border-border px-3 py-2">
        <summary className="cursor-pointer text-sm font-medium">Mức trả tối thiểu</summary>
        <div className="pt-2">
          <Input name="minimum" aria-label="Mức trả tối thiểu mỗi tháng (₫)" inputMode="numeric" maxLength={18}
            defaultValue={debt && debt.minimum_payment !== debt.planned_payment ? debt.minimum_payment : undefined}
            placeholder="Mặc định bằng mức trả hằng tháng" />
        </div>
      </details>
      <Select name="account" label="Tự ghi trả nợ từ tài khoản" defaultValue={debt?.auto_account_id ?? ''}>
        <option value="">Ghi thủ công</option>
        {debtAccounts.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </Select>
      <p className="text-xs text-text-muted">{debtAccounts.length
        ? 'App ghi chi từ kỳ đến hạn tiếp theo khi đủ số dư. Kỳ thiếu tiền sẽ chờ bạn bổ sung.'
        : 'Tạo tài khoản loại Trả nợ để bật tự ghi theo kỳ.'}</p>
      <p className="text-xs text-text-muted">Kỳ trả lặp hằng tháng, dùng ngày cuối tháng nếu tháng đó ngắn hơn. Để trống lãi/phí nếu chưa biết.</p>
      {setup.hasPayments && <p className="text-xs text-text-muted">Dư gốc và mốc bắt đầu được khóa khi đã ghi lần trả. Bạn vẫn có thể sửa mức trả và chi phí dự kiến.</p>}
    </MoneyForm>
  );
}
