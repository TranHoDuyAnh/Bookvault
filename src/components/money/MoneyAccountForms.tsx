'use client';

import { useState } from 'react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { formatMoney, isMoneyDate, parseMoneyAmount } from '@/lib/money';
import type { MoneyAccount, MoneyAccountDraft, MoneyAccountKind, MoneyTransfer, MoneyTransferDraft } from '@/types/money';
import { ACCOUNT_LABELS } from './MoneyAccounts';
import { MoneyForm, moneyFormText } from './MoneyForm';

export function MoneyAccountForm({ account, busy, onClose, onSave }: {
  account?: MoneyAccount;
  busy: boolean;
  onClose: () => void;
  onSave: (draft: MoneyAccountDraft) => Promise<void>;
}) {
  return (
    <MoneyForm title={account ? 'Sửa tài khoản' : 'Thêm tài khoản'} busy={busy} onClose={onClose} onSave={async (fields) => {
      const name = moneyFormText(fields, 'name');
      const opening = moneyFormText(fields, 'opening') || '0';
      const kind = moneyFormText(fields, 'kind') as MoneyAccountKind;
      const magnitude = /^-?0+$/.test(opening) ? 0 : parseMoneyAmount(opening.replace(/^-/, ''));
      if (!name || !Object.hasOwn(ACCOUNT_LABELS, kind)) throw new Error('Nhập tên và loại tài khoản.');
      if (magnitude === null && opening !== account?.opening_amount) throw new Error('Nhập số dư bằng số nguyên đồng.');
      const amount = magnitude === null ? opening : String(opening.startsWith('-') ? -magnitude : magnitude);
      await onSave({ name, kind, opening_amount: amount });
    }}>
      <Input name="name" label="Tên tài khoản" defaultValue={account?.name} placeholder="Ví dụ Tiết kiệm du lịch" maxLength={60} required />
      <Select name="kind" label="Loại tài khoản" defaultValue={account?.kind ?? 'DAILY'}>
        {Object.entries(ACCOUNT_LABELS).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
      </Select>
      <Input name="opening" label="Số dư đầu kỳ (₫)" defaultValue={account?.opening_amount ?? '0'} inputMode="decimal" maxLength={24} />
      <p className="text-xs text-text-muted">Nhập số tiền đã có trước giao dịch đầu tiên ghi vào tài khoản này.</p>
    </MoneyForm>
  );
}

export function MoneyTransferForm({ accounts, transfer, initialAccount, today, busy, onClose, onSave, onDelete }: {
  accounts: MoneyAccount[];
  transfer?: MoneyTransfer;
  initialAccount: string;
  today: string;
  busy: boolean;
  onClose: () => void;
  onSave: (draft: MoneyTransferDraft) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);
  const destination = accounts.find(({ id, kind }) => id === initialAccount && kind !== 'DAILY');
  const [from, setFrom] = useState(transfer?.from_account_id ??
    (destination ? accounts.find(({ id }) => id !== destination.id)?.id : initialAccount) ?? '');
  const [to, setTo] = useState(transfer?.to_account_id ?? destination?.id ?? '');

  return (
    <>
      <MoneyForm title={transfer ? 'Sửa chuyển nội bộ' : 'Chuyển nội bộ'} busy={busy} onClose={onClose} onSave={async (fields) => {
        const amount = parseMoneyAmount(moneyFormText(fields, 'amount'));
        const date = moneyFormText(fields, 'date');
        if (!from || !to || from === to || !amount || !isMoneyDate(date)) throw new Error('Kiểm tra hai tài khoản, số tiền và ngày chuyển.');
        await onSave({ from_account_id: from, to_account_id: to, amount, entry_date: date, note: moneyFormText(fields, 'note') || null });
      }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Từ tài khoản" value={from} onChange={(event) => {
            setFrom(event.target.value);
            if (event.target.value === to) setTo('');
          }} required>
            <option value="" disabled>Chọn tài khoản nguồn</option>
            {accounts.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Select>
          <Select label="Đến tài khoản" value={to} onChange={(event) => setTo(event.target.value)} required>
            <option value="" disabled>Chọn tài khoản nhận</option>
            {accounts.filter(({ id }) => id !== from).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Select>
          <Input name="amount" label="Số tiền (₫)" defaultValue={transfer?.amount} inputMode="numeric" maxLength={18} required />
          <Input name="date" label="Ngày chuyển" type="date" min="1900-01-01" max="9999-12-31" defaultValue={transfer?.entry_date ?? today} required />
        </div>
        <Input label="Ghi chú" name="note" defaultValue={transfer?.note ?? ''} placeholder="Không bắt buộc" maxLength={250} />
        {transfer && <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(true)}>Xóa chuyển nội bộ</Button>}
      </MoneyForm>
      {transfer && deleting && (
        <ConfirmDialog isOpen isDestructive title="Xóa chuyển nội bộ?" description={formatMoney(transfer.amount)}
          confirmText="Xóa giao dịch" isLoading={busy} onClose={() => setDeleting(false)} onConfirm={() => onDelete(transfer.id)} />
      )}
    </>
  );
}
