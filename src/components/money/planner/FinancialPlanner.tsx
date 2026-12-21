'use client';

import { useState } from 'react';
import { CalendarClock, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ErrorState } from '@/components/common/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useFinancialPlanner } from '@/hooks/useFinancialPlanner';
import { debtInstallments, debtPrincipal, DEFAULT_FINANCIAL_PLAN, forecastDebt } from '@/lib/financialPlanner';
import { formatMoney } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import type { FinancialPlanAction } from '@/services/financialPlanner';
import type { AccountMoneyDebt } from '@/types/financialPlanner';
import type { MoneyAccount, MoneyCategory } from '@/types/money';
import { PlanSetup } from './PlanSetup';
import { RecordDebtPayment } from './PlanTransactions';

type Dialog =
  | { type: 'settings' }
  | { type: 'debt'; item?: AccountMoneyDebt }
  | { type: 'payment'; id: string; debt: AccountMoneyDebt };

type Deletion = { kind: 'debt' | 'payment'; id: string; label: string };

export function FinancialPlanner({ today, accounts, categories }: {
  today: string;
  accounts: MoneyAccount[];
  categories: MoneyCategory[];
}) {
  const { planner, save } = useFinancialPlanner();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [deleting, setDeleting] = useState<Deletion | null>(null);

  if (planner.isError) return <ErrorState title="Không tải được kế hoạch trả nợ" description={planner.error.message} onRetry={() => void planner.refetch()} />;
  if (!planner.data) return <Skeleton className="h-60 rounded-3xl" />;

  const { debts, payments } = planner.data;
  const settings = { ...DEFAULT_FINANCIAL_PLAN, ...planner.data.settings };
  const projection = forecastDebt(debts, payments, today, settings);
  const verdict = !debts.length ? 'Chưa có khoản nợ'
    : projection.total === 0 ? 'Đã hết dư gốc'
    : projection.missing.length ? 'Cần bổ sung lãi/phí'
    : projection.remainingAtTarget === null ? 'Chưa xác định được'
    : projection.remainingAtTarget > 0 ? 'Dự kiến chưa kịp mục tiêu'
    : 'Dự kiến kịp mục tiêu';
  const accountNames = new Map(accounts.map(({ id, name }) => [id, name]));
  const close = () => setDialog(null);

  async function saveAction(action: FinancialPlanAction) {
    await save.mutateAsync(action);
    close();
    toast.success(action.type === 'payment' ? 'Đã ghi lần trả nợ.' : 'Đã lưu kế hoạch.');
  }

  return (
    <section aria-label="Kế hoạch trả nợ" className="space-y-4">
      <div className="space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Mục tiêu trả nợ</h2>
            <p className="mt-0.5 text-sm text-text-secondary">{verdict}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setDialog({ type: 'settings' })}><Pencil aria-hidden="true" className="size-3.5" /> Đổi mục tiêu</Button>
        </div>
        <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 sm:grid-cols-3">
          <div><dt className="text-xs text-text-muted">Tổng dư gốc</dt><dd className="wrap-anywhere text-lg font-bold tabular-nums">{formatMoney(projection.total)}</dd></div>
          <div><dt className="text-xs text-text-muted">Hạn mục tiêu</dt><dd className="text-lg font-bold tabular-nums">{calendarDateLabel(settings.target_on)}</dd></div>
          <div><dt className="text-xs text-text-muted">Dự kiến hết nợ</dt><dd className="text-lg font-bold tabular-nums">{projection.payoffOn ? calendarDateLabel(projection.payoffOn) : '—'}</dd></div>
        </dl>
      </div>

      <section aria-labelledby="money-debts-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="money-debts-title" className="flex items-center gap-2 text-base font-bold"><CalendarClock aria-hidden="true" className="size-4 text-text-muted" /> Khoản nợ</h2>
          <Button size="sm" onClick={() => setDialog({ type: 'debt' })}><Plus aria-hidden="true" className="size-4" /> Thêm khoản nợ</Button>
        </div>
        {debts.some(({ auto_account_id }) => auto_account_id) &&
          <p className="text-xs text-text-muted">Tự ghi cập nhật sổ trong app. Thanh toán tại ngân hàng vẫn do bạn thực hiện.</p>}
        {!debts.length && <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-text-secondary">Thêm khoản nợ để theo dõi số tiền còn lại và lịch trả hằng tháng.</p>}
        {debts.length > 0 && <ul className="grid items-start gap-3 sm:grid-cols-2">
          {debts.map((debt) => {
            const history = payments.filter(({ debt_id }) => debt_id === debt.id);
            const remaining = debtPrincipal(debt, history);
            const nextDue = debt.next_auto_due_on;
            const due = nextDue ?? debtInstallments(debt, history, today)[0]?.dueOn;
            const waiting = !!(nextDue && nextDue <= today);
            const account = debt.auto_account_id && accountNames.get(debt.auto_account_id);
            return (
              <li key={debt.id} className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="wrap-break-word font-bold">{debt.name}</h3>
                  <Badge variant={!remaining ? 'success' : waiting ? 'warning' : 'secondary'}>
                    {!remaining ? 'Hết dư gốc' : waiting ? 'Chờ đủ số dư' : account ? 'Tự ghi theo kỳ' : 'Ghi thủ công'}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-text-muted">Dư gốc</p>
                  <p className="wrap-anywhere text-xl font-bold tabular-nums">{formatMoney(remaining)}</p>
                </div>
                {remaining > 0 && <div className="space-y-1 text-sm text-text-secondary">
                  <p>{formatMoney(debt.planned_payment)}/tháng{due && ` · Kỳ ${calendarDateLabel(due)}`}</p>
                  {account && <p className="wrap-break-word text-xs">Trừ từ <strong>{account}</strong></p>}
                </div>}
                {history.length > 0 && (
                  <details className="rounded-lg bg-secondary px-2">
                    <summary className="min-h-9 cursor-pointer py-2 text-xs font-semibold">Lịch sử trả nợ ({history.length})</summary>
                    <ul className="max-h-56 divide-y divide-border overflow-y-auto">
                      {history.map((payment) => <li key={payment.entry_id} className="flex items-center justify-between gap-2 py-2">
                        <div className="min-w-0 space-y-0.5 text-xs">
                          <p>{calendarDateLabel(payment.paid_on)} · <strong>{formatMoney(payment.principal + payment.charge)}</strong>{payment.automatic && ' · Tự ghi'}</p>
                          <p className="text-text-muted">Kỳ {calendarDateLabel(payment.due_on)} · Gốc {formatMoney(payment.principal)} · Phí {formatMoney(payment.charge)}</p>
                        </div>
                        {!account && <Button variant="ghost" size="icon" aria-label={`Hoàn tác lần trả ngày ${calendarDateLabel(payment.paid_on)}`}
                          onClick={() => setDeleting({ kind: 'payment', id: payment.entry_id, label: 'Số dư tài khoản và dư gốc sẽ được tính lại.' })}>
                          <RotateCcw aria-hidden="true" className="size-4" />
                        </Button>}
                      </li>)}
                    </ul>
                    {account && <p className="pb-2 text-xs text-text-muted">Chọn Ghi thủ công trong phần chỉnh sửa để hoàn tác một lần trả.</p>}
                  </details>
                )}
                <div className="flex flex-wrap gap-1">
                  {remaining > 0 && <Button size="sm" variant="outline" onClick={() => setDialog({ type: 'payment', id: crypto.randomUUID(), debt })}>Ghi lần trả</Button>}
                  <Button size="sm" variant="ghost" onClick={() => setDialog({ type: 'debt', item: debt })}>Chỉnh sửa</Button>
                  {!history.length && <Button variant="ghost" size="icon" aria-label={`Xóa nợ ${debt.name}`}
                    onClick={() => setDeleting({ kind: 'debt', id: debt.id, label: debt.name })}>
                    <Trash2 aria-hidden="true" className="size-4 text-destructive" />
                  </Button>}
                </div>
              </li>
            );
          })}
        </ul>}
      </section>

      {dialog?.type === 'settings' && <PlanSetup setup={{ type: 'settings', values: settings }}
        today={today} accounts={accounts} busy={save.isPending} onClose={close} onSave={saveAction} />}
      {dialog?.type === 'debt' && <PlanSetup setup={{ ...dialog, hasPayments: payments.some(({ debt_id }) => debt_id === dialog.item?.id) }}
        today={today} accounts={accounts} busy={save.isPending} onClose={close} onSave={saveAction} />}
      {dialog?.type === 'payment' && <RecordDebtPayment debt={dialog.debt}
        payments={payments.filter(({ debt_id }) => debt_id === dialog.debt.id)} requestId={dialog.id}
        today={today} accounts={accounts} categories={categories} busy={save.isPending} onClose={close} onSave={saveAction} />}
      {deleting && <ConfirmDialog isOpen isDestructive isLoading={save.isPending}
        title={deleting.kind === 'debt' ? 'Xóa khoản nợ?' : 'Hoàn tác lần trả nợ?'} description={deleting.label}
        confirmText={deleting.kind === 'debt' ? 'Xóa khoản nợ' : 'Hoàn tác'} onClose={() => setDeleting(null)}
        onConfirm={async () => {
          try {
            await save.mutateAsync(deleting.kind === 'debt' ? { type: 'remove-debt', id: deleting.id } : { type: 'undo-payment', entryId: deleting.id });
            setDeleting(null);
            toast.success(deleting.kind === 'debt' ? 'Đã xóa khoản nợ.' : 'Đã hoàn tác lần trả.');
          } catch (failure) { toast.error(failure instanceof Error ? failure.message : 'Không cập nhật được kế hoạch.'); }
        }} />}
    </section>
  );
}
