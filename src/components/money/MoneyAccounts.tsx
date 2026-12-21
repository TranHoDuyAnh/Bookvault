import { ArrowLeftRight, Banknote, Landmark, Pencil, PiggyBank, Plus, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { MoneyAccount } from '@/types/money';

export const ACCOUNT_LABELS = { DAILY: 'Thu chi', DEBT: 'Trả nợ', SAVINGS: 'Tiết kiệm' } as const;

const accountStyles = {
  DAILY: { Icon: Wallet, color: 'bg-info-subtle text-info' },
  DEBT: { Icon: Landmark, color: 'bg-warning-subtle text-warning' },
  SAVINGS: { Icon: PiggyBank, color: 'bg-success-subtle text-success' },
};

export function MoneyAccounts({ accounts, selected, onSelect, onEdit, onAdd, onTransfer }: {
  accounts: MoneyAccount[];
  selected: string;
  onSelect: (id: string) => void;
  onEdit: (account: MoneyAccount) => void;
  onAdd: () => void;
  onTransfer: () => void;
}) {
  const total = accounts.reduce((sum, account) => sum + BigInt(account.balance), BigInt(0));

  return (
    <section aria-label="Tài khoản" className="space-y-3">
      <div className="rounded-3xl border border-[#244552] bg-[linear-gradient(125deg,#112d38,#173b44_65%,#205454)] p-4 text-white sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold text-[#d4ecea]"><Banknote aria-hidden="true" className="size-4" /> Tổng số dư</p>
            <p className="mt-1 wrap-anywhere text-[clamp(1.9rem,6vw,3.1rem)] font-bold leading-tight tracking-tight tabular-nums">{formatMoney(total)}</p>
          </div>
          {accounts.length > 1 && <Button size="sm" variant="outline" onClick={onTransfer}
            className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white">
            <ArrowLeftRight aria-hidden="true" className="size-4" /> Chuyển nội bộ
          </Button>}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">Tài khoản</h2>
        <Button size="sm" variant="outline" onClick={onAdd}><Plus aria-hidden="true" className="size-4" /> Thêm tài khoản</Button>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {accounts.map((account) => {
          const { Icon, color } = accountStyles[account.kind];
          return (
            <li key={account.id} className={cn('flex min-w-0 items-start gap-1 rounded-2xl border bg-card',
              selected === account.id ? 'border-primary ring-1 ring-primary/25' : 'border-border')}>
              <button type="button" aria-pressed={selected === account.id} onClick={() => onSelect(selected === account.id ? '' : account.id)}
                className="flex min-h-20 min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
                <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', color)}><Icon aria-hidden="true" className="size-5" /></span>
                <span className="min-w-0">
                  <span className="block wrap-break-word text-sm font-semibold">{account.name}</span>
                  <span className="block text-xs text-text-muted">{ACCOUNT_LABELS[account.kind]}</span>
                  <span className="mt-0.5 block wrap-anywhere font-bold tabular-nums">{formatMoney(BigInt(account.balance))}</span>
                </span>
              </button>
              <Button className="mr-1 mt-1 shrink-0" variant="ghost" size="icon" onClick={() => onEdit(account)} aria-label={`Sửa tài khoản ${account.name}`}>
                <Pencil aria-hidden="true" className="size-4" />
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
