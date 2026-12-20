'use client';

import { useState } from 'react';
import { ArrowDownToLine, CalendarClock, Pencil, Plus, RotateCcw, Target, Trash2, Wallet } from 'lucide-react';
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
import type { DebtPayment, MoneyDebt, MoneyFund } from '@/types/financialPlanner';
import type { MoneyCategory, MoneyEntry } from '@/types/money';
import { PlanSetup } from './PlanSetup';
import { RecordDebtPayment, SalaryAllocation } from './PlanTransactions';
import { CashflowPlanner } from './CashflowPlanner';

type Dialog =
  | { type: 'settings' }
  | { type: 'fund'; item?: MoneyFund }
  | { type: 'debt'; item?: MoneyDebt }
  | { type: 'salary'; id: string }
  | { type: 'payment'; id: string; debt: MoneyDebt };

type Deletion = { type: 'debt'; debt: MoneyDebt } | { type: 'payment'; payment: DebtPayment };

const monthLabel = (month: string) => `Tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`;

export function FinancialPlanner({ today, month, entries, categories, ledgerReady, onMonth }: {
  today: string;
  month: string;
  entries: MoneyEntry[];
  categories: MoneyCategory[];
  ledgerReady: boolean;
  onMonth: (month: string) => void;
}) {
  const { planner, save } = useFinancialPlanner(month);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [deleting, setDeleting] = useState<Deletion | null>(null);
  const [pane, setPane] = useState<'debt' | 'cashflow'>('debt');

  if (planner.isError) return <ErrorState title="Không tải được kế hoạch tài chính" description={planner.error.message} onRetry={() => void planner.refetch()} />;
  if (!planner.data) return <Skeleton className="h-60 rounded-3xl" />;

  const { funds, allocations, debts, payments } = planner.data;
  const settings = planner.data.settings ?? DEFAULT_FINANCIAL_PLAN;
  const projection = forecastDebt(debts, payments, today, settings);
  const budgetConflict = projection.budgetGap && projection.budgetGap.month <= settings.target_on.slice(0, 7);
  const verdict = !debts.length ? 'Chưa có khoản nợ'
    : projection.total === 0 ? 'Đã hết dư gốc'
    : projection.missing.length ? 'Chưa đủ dữ liệu'
    : projection.remainingAtTarget === null ? 'Chưa xác định được tại mốc này'
    : projection.remainingAtTarget > 0 ? 'Dự kiến chưa kịp'
    : budgetConflict ? 'Cần bổ sung ngân sách'
    : 'Dự kiến kịp mục tiêu';
  const positive = debts.length > 0 && (!projection.total || (!projection.missing.length && projection.remainingAtTarget === 0 && !budgetConflict));
  const fundTotals = new Map<string, number>();
  for (const { fund_id, amount } of allocations) fundTotals.set(fund_id, (fundTotals.get(fund_id) ?? 0) + amount);
  const monthAssigned = allocations.reduce((sum, { amount }) => sum + amount, 0);
  const groupedPayments = new Map<string, DebtPayment[]>();
  for (const payment of payments) {
    const group = groupedPayments.get(payment.debt_id) ?? [];
    group.push(payment);
    groupedPayments.set(payment.debt_id, group);
  }

  const close = () => setDialog(null);

  async function saveAction(action: FinancialPlanAction, date?: string) {
    await save.mutateAsync(action);
    if (date && date.slice(0, 7) !== month) onMonth(date.slice(0, 7));
    close();
    toast.success(action.type === 'payment' ? 'Đã ghi lần trả nợ vào sổ giao dịch.'
      : action.type === 'salary' ? 'Đã lưu phân bổ lương.' : 'Đã lưu kế hoạch.');
  }

  return (
    <div className="space-y-4">
    <div role="group" aria-label="Góc xem kế hoạch" className="flex flex-wrap gap-1.5">
      <Button type="button" size="sm" variant={pane === 'debt' ? 'secondary' : 'ghost'} aria-pressed={pane === 'debt'} onClick={() => setPane('debt')}>Quỹ và trả nợ</Button>
      <Button type="button" size="sm" variant={pane === 'cashflow' ? 'secondary' : 'ghost'} aria-pressed={pane === 'cashflow'} onClick={() => setPane('cashflow')}>Ngân sách và dòng tiền</Button>
    </div>
    {pane === 'cashflow' ? <CashflowPlanner key={month} today={today} month={month} categories={categories} debts={debts} payments={payments} /> : (
    <section aria-label="Kế hoạch tài chính" className="space-y-4">
      <div className="space-y-4 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-text-muted"><Target aria-hidden="true" className="size-4" /> Mục tiêu thoát nợ</p>
            <h2 className="text-lg font-bold sm:text-xl">{verdict}</h2>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => setDialog({ type: 'settings' })}><Pencil aria-hidden="true" className="size-3.5" /> Đổi mục tiêu</Button>
        </div>
        <dl className="grid gap-x-4 gap-y-3 border-t border-border pt-3 min-[380px]:grid-cols-2 sm:grid-cols-4">
          <div><dt className="text-xs text-text-muted">Hạn mục tiêu</dt><dd className="font-semibold tabular-nums">{calendarDateLabel(settings.target_on)}</dd></div>
          <div><dt className="text-xs text-text-muted">Dư gốc hôm nay</dt><dd className="font-semibold tabular-nums">{formatMoney(projection.total)}</dd></div>
          <div><dt className="text-xs text-text-muted">Dự kiến hết dư gốc</dt><dd className="font-semibold tabular-nums">{projection.payoffOn ? calendarDateLabel(projection.payoffOn) : '—'}</dd></div>
          <div><dt className="text-xs text-text-muted">Dư gốc tại mốc mục tiêu</dt><dd className="font-semibold tabular-nums">{projection.remainingAtTarget !== null && debts.length ? formatMoney(projection.remainingAtTarget) : '—'}</dd></div>
        </dl>
        {projection.missing.length > 0 && <p className="text-sm text-warning">Cần bổ sung ngày chốt dư gốc hoặc lãi/phí ước tính cho {projection.missing.join(', ')}.</p>}
        {projection.budgetGap && <p className="text-sm text-warning">{monthLabel(projection.budgetGap.month)} vượt ngân sách trả nợ {formatMoney(projection.budgetGap.amount)}.</p>}
        {projection.monthlyTotals.length > 0 && (
          <div className="space-y-2 border-t border-border pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">Tiền trả nợ theo tháng</h3>
              {settings.monthly_debt_budget !== null && <Badge variant={budgetConflict ? 'warning' : positive ? 'success' : 'secondary'}>Ngân sách {formatMoney(settings.monthly_debt_budget)}/tháng</Badge>}
            </div>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {projection.monthlyTotals.slice(0, 4).map(({ month: key, amount }) => (
                <li key={key} className="min-w-0 rounded-lg bg-secondary p-2 text-xs">
                  <span className="block text-text-muted">{monthLabel(key)}</span>
                  <strong className="wrap-break-word tabular-nums">{formatMoney(amount)}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}
        {debts.length > 0 && <p className="text-xs leading-relaxed text-text-muted">
          Ước tính theo mức trả và lãi/phí mỗi kỳ bạn nhập. Phần tối thiểu quá hạn được giả định trả bù hôm nay. Dự báo dựa trên lịch trả đã đặt{settings.monthly_debt_budget === null ? ' và chưa đối chiếu ngân sách tháng.' : '.'}
        </p>}
      </div>

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <section aria-labelledby="money-funds-title" className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="money-funds-title" className="flex items-center gap-1.5 font-bold"><Wallet aria-hidden="true" className="size-4 text-text-muted" /> Quỹ trong tháng</h2>
            <Button type="button" size="sm" variant="outline" onClick={() => setDialog({ type: 'fund' })}><Plus aria-hidden="true" className="size-4" /> Thêm quỹ</Button>
          </div>
          <p className="text-sm text-text-secondary">Đã phân bổ <strong className="text-foreground">{formatMoney(monthAssigned)}</strong></p>
          {funds.length ? <ul className="divide-y divide-border rounded-xl border border-border">
            {funds.map((fund) => <li key={fund.id} className="flex min-w-0 items-center gap-2 px-2 py-1">
              <span className="min-w-0 flex-1 wrap-break-word text-sm">{fund.name}</span>
              <span className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(fundTotals.get(fund.id) ?? 0)}</span>
              <Button type="button" size="icon" variant="ghost" aria-label={`Đổi tên quỹ ${fund.name}`} onClick={() => setDialog({ type: 'fund', item: fund })}><Pencil aria-hidden="true" className="size-3.5" /></Button>
            </li>)}
          </ul> : <p className="rounded-xl bg-secondary p-3 text-sm text-text-secondary">Tạo quỹ như Sinh hoạt, Trả nợ hoặc Dự phòng để bắt đầu.</p>}
          <Button type="button" size="sm" disabled={!funds.length || !ledgerReady} onClick={() => setDialog({ type: 'salary', id: crypto.randomUUID() })}>
            <ArrowDownToLine aria-hidden="true" className="size-4" /> Phân bổ lương
          </Button>
          <p className="text-xs text-text-muted">Số trên từng quỹ là tiền đã chia trong tháng đang xem.</p>
        </section>

        <section aria-labelledby="money-debts-title" className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="money-debts-title" className="flex items-center gap-1.5 font-bold"><CalendarClock aria-hidden="true" className="size-4 text-text-muted" /> Nợ và kỳ trả</h2>
            <Button type="button" size="sm" variant="outline" onClick={() => setDialog({ type: 'debt' })}><Plus aria-hidden="true" className="size-4" /> Thêm khoản nợ</Button>
          </div>
          {debts.length ? <ul className="grid gap-2">
            {debts.map((debt) => {
              const history = groupedPayments.get(debt.id) ?? [];
              const remaining = debtPrincipal(debt, history);
              const due = debtInstallments(debt, history, today)[0];
              return (
                <li key={debt.id} className="min-w-0 space-y-2 rounded-xl border border-border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <h3 className="wrap-break-word text-sm font-bold">{debt.name}</h3>
                    <Badge variant={remaining ? due?.overdue ? 'warning' : 'secondary' : 'success'}>{remaining ? due?.overdue ? 'Quá hạn' : 'Đang trả' : 'Hết dư gốc'}</Badge>
                  </div>
                  <p className="text-sm text-text-secondary">Còn <strong className="text-foreground">{formatMoney(remaining)}</strong> · Dự kiến trả {formatMoney(debt.planned_payment)}/tháng</p>
                  {due && <p className="text-xs text-text-muted">Kỳ {calendarDateLabel(due.dueOn)} · Còn tối thiểu {formatMoney(due.remainingMinimum)}</p>}
                  {history.length > 0 && (
                    <details className="rounded-lg bg-secondary px-2">
                      <summary className="min-h-9 cursor-pointer py-2 text-xs font-semibold">Lịch sử trả nợ ({history.length})</summary>
                      <ul className="max-h-52 divide-y divide-border overflow-y-auto">
                        {history.map((payment) => <li key={payment.entry_id} className="flex items-center justify-between gap-1 py-1.5">
                          <div className="space-y-0.5 text-xs">
                            <p>{calendarDateLabel(payment.paid_on)} · <strong>{formatMoney(payment.principal + payment.charge)}</strong></p>
                            <p className="text-text-muted">Kỳ {calendarDateLabel(payment.due_on)} · Gốc {formatMoney(payment.principal)} · Phí {formatMoney(payment.charge)}</p>
                          </div>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Hoàn tác lần trả ngày ${calendarDateLabel(payment.paid_on)}`} onClick={() => setDeleting({ type: 'payment', payment })}>
                            <RotateCcw aria-hidden="true" className="size-3.5" />
                          </Button>
                        </li>)}
                      </ul>
                    </details>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {remaining > 0 && <Button type="button" size="sm" disabled={!ledgerReady} onClick={() => setDialog({ type: 'payment', id: crypto.randomUUID(), debt })}>Ghi lần trả</Button>}
                    <Button type="button" variant="ghost" size="sm" onClick={() => setDialog({ type: 'debt', item: debt })}>Chỉnh sửa</Button>
                    {!history.length && <Button type="button" variant="ghost" size="icon" aria-label={`Xóa nợ ${debt.name}`} onClick={() => setDeleting({ type: 'debt', debt })}>
                      <Trash2 aria-hidden="true" className="size-4 text-destructive" />
                    </Button>}
                  </div>
                </li>
              );
            })}
          </ul> : <p className="rounded-xl bg-secondary p-3 text-sm text-text-secondary">Nhập dư gốc, ngày đến hạn và mức trả hằng tháng để bắt đầu dự báo.</p>}
        </section>
      </div>
      {dialog?.type === 'settings' && <PlanSetup setup={{ type: 'settings', values: settings }} today={today} busy={save.isPending} onClose={close} onSave={saveAction} />}
      {dialog?.type === 'fund' && <PlanSetup setup={dialog} today={today} busy={save.isPending} onClose={close} onSave={saveAction} />}
      {dialog?.type === 'debt' && <PlanSetup setup={{ ...dialog, hasPayments: !!(dialog.item && groupedPayments.get(dialog.item.id)?.length) }}
        today={today} busy={save.isPending} onClose={close} onSave={saveAction} />}
      {dialog?.type === 'salary' && <SalaryAllocation income={entries} requestId={dialog.id} funds={funds} allocations={allocations}
        today={today} categories={categories} busy={save.isPending} onClose={close} onSave={saveAction} />}
      {dialog?.type === 'payment' && <RecordDebtPayment debt={dialog.debt} payments={groupedPayments.get(dialog.debt.id) ?? []} requestId={dialog.id}
        today={today} categories={categories} busy={save.isPending} onClose={close} onSave={saveAction} />}
      {deleting && <ConfirmDialog isOpen isDestructive isLoading={save.isPending}
        title={deleting.type === 'debt' ? 'Xóa khoản nợ?' : 'Hoàn tác lần trả nợ?'}
        description={deleting.type === 'debt' ? deleting.debt.name : 'Giao dịch chi tương ứng sẽ được xóa. Dư gốc và dự báo sẽ được tính lại.'}
        confirmText={deleting.type === 'debt' ? 'Xóa khoản nợ' : 'Hoàn tác'} onClose={() => { if (!save.isPending) setDeleting(null); }}
        onConfirm={async () => {
          try {
            await save.mutateAsync(deleting.type === 'debt' ? { type: 'remove-debt', id: deleting.debt.id } : { type: 'undo-payment', entryId: deleting.payment.entry_id });
            toast.success(deleting.type === 'debt' ? 'Đã xóa khoản nợ.' : 'Đã hoàn tác lần trả.');
          } catch (failure) { toast.error(failure instanceof Error ? failure.message : 'Không cập nhật được kế hoạch.'); }
        }} />}
    </section>
    )}
    </div>
  );
}
