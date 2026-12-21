'use client';

import { useState } from 'react';
import { ArrowDownLeft, CalendarDays, ChevronDown, CreditCard, History, Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ErrorState } from '@/components/common/ErrorState';
import { MoneyProgress } from '@/components/money/MoneyProgress';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { usePersonalDebt } from '@/hooks/usePersonalDebt';
import { getCardPaymentWindow } from '@/lib/debtFundingPlan';
import { getDebtInstallments } from '@/lib/debtInstallments';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import type { PersonalDebt, PersonalDebtAction } from '@/services/personalDebt';
import { DebtFundingPlan } from './DebtFundingPlan';
import { DebtTimingForm } from './DebtTimingForm';
import { PersonalDebtForm, type DebtEditor } from './PersonalDebtForm';

export function PersonalDebtTab({ today }: { today: string | null }) {
  const { snapshot, save, timing, saveTiming } = usePersonalDebt();
  const [editingTiming, setEditingTiming] = useState(false);
  const [editor, setEditor] = useState<DebtEditor | null>(null);
  const [removing, setRemoving] = useState<PersonalDebt | null>(null);

  if (snapshot.isError) return <ErrorState title="Không tải được sổ nợ" description={snapshot.error.message} onRetry={() => void snapshot.refetch()} />;
  if (!snapshot.data || !today) return <Skeleton className="h-52 rounded-3xl" />;

  const { debts, events, fund_amount } = snapshot.data;
  const zero = BigInt(0);
  const fund = BigInt(fund_amount);
  const total = debts.reduce((sum, debt) => sum + BigInt(debt.remaining_amount), zero);
  const paid = debts.reduce((sum, debt) => sum + BigInt(debt.paid_amount), zero);
  const debtRows = debts.map((debt) => {
    const remaining = BigInt(debt.remaining_amount);
    const installments = getDebtInstallments(debt);
    const next = installments.find((period) => period.remaining > zero);
    return { debt, remaining, installments, next };
  }).sort((a, b) => Number(a.remaining === zero) - Number(b.remaining === zero) ||
    (a.next?.dueOn ?? '9999-12-31').localeCompare(b.next?.dueOn ?? '9999-12-31'));
  const nextDue = debtRows.find(({ next }) => !!next)?.next;

  async function saveEditor(action: PersonalDebtAction) {
    await save.mutateAsync(action);
    setEditor(null);
    toast.success(action.type === 'save' ? 'Đã lưu khoản nợ.'
      : action.type === 'record' && action.kind === 'PAYMENT' ? 'Đã ghi lần trả nợ.' : 'Đã cập nhật quỹ trả nợ.');
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <section aria-label="Dư nợ và quỹ trả nợ" className="rounded-[1.75rem] bg-[#2e214c] bg-[radial-gradient(ellipse_at_top_right,#6b468e,transparent_72%)] p-4 text-white sm:p-7">
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold text-[#f4e9ff]">
              <CreditCard aria-hidden="true" className="size-4" /> Tổng dư nợ
            </p>
            <p className="mt-1 wrap-anywhere text-[clamp(1.9rem,5vw,3rem)] font-bold tracking-tight tabular-nums">{formatMoney(total)}</p>
            {paid > zero && <div className="mt-3 space-y-2">
              <p className="text-xs text-[#f4e9ff]">Đã ghi trả <strong className="tabular-nums">{formatMoney(paid)}</strong></p>
              <MoneyProgress label="Tiến độ trả các khoản nợ đã ghi" value={paid} limit={paid + total} tone="lime" />
            </div>}
            {nextDue && <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#f4e9ff]">
              <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
              <span>{nextDue.dueOn < today ? 'Hạn chưa xử lý' : 'Hạn gần nhất'} <time dateTime={nextDue.dueOn} className="font-semibold">{calendarDateLabel(nextDue.dueOn)}</time></span>
            </p>}
          </div>
          <div className="min-w-0 rounded-2xl border border-white/20 bg-black/15 p-4 sm:p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-[#f4e9ff]">
              <PiggyBank aria-hidden="true" className="size-4" /> Quỹ trả nợ
            </p>
            <p className="mt-1 wrap-anywhere text-2xl font-bold tabular-nums sm:text-3xl">{formatMoney(fund)}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" onClick={() => setEditor({ type: 'fund', id: crypto.randomUUID(), kind: 'FUND_IN' })}
                className="rounded-xl bg-[#efe2ff] text-[#35234d] hover:bg-white focus-visible:outline-white">
                <ArrowDownLeft aria-hidden="true" className="size-4" /> Thêm tiền
              </Button>
              {fund > zero && <Button type="button" size="sm" variant="ghost" onClick={() => setEditor({ type: 'fund', id: crypto.randomUUID(), kind: 'FUND_OUT' })}
                className="rounded-xl text-white hover:bg-white/15 hover:text-white focus-visible:outline-white">Rút khỏi quỹ</Button>}
            </div>
          </div>
        </div>
      </section>

      {timing.isError ? (
        <ErrorState title="Không tải được lịch sao kê và lương" description={timing.error.message} onRetry={() => void timing.refetch()} />
      ) : timing.data ? (
        <DebtFundingPlan debts={debts} fund={fund} today={today} timing={timing.data} onEdit={() => setEditingTiming(true)}
          onTopUp={(amount) => setEditor({ type: 'fund', id: crypto.randomUUID(), kind: 'FUND_IN', amount })} />
      ) : <Skeleton className="h-36 rounded-3xl" />}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,1fr)]">
        <section aria-labelledby="personal-debt-title" className="min-w-0 space-y-4 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="personal-debt-title" className="text-lg font-bold tracking-tight">Khoản nợ</h2>
            <Button type="button" size="sm" variant="outline" className="rounded-xl" onClick={() => setEditor({ type: 'debt', id: crypto.randomUUID() })}>
              <Plus aria-hidden="true" className="size-4" /> Thêm khoản nợ
            </Button>
          </div>
          {debts.length ? (
            <ul className="space-y-2.5">
              {debtRows.map(({ debt, remaining, installments, next }) => {
                const overdue = !!next && next.dueOn < today;
                return (
                  <li key={debt.id} className={cn('min-w-0 space-y-2 rounded-2xl border px-3 py-3.5 sm:px-4', overdue ? 'border-warning/40 bg-warning-subtle' : 'border-border bg-background')}>
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-warning-subtle text-warning"><CreditCard aria-hidden="true" className="size-4" /></span>
                        <h3 className="wrap-anywhere font-semibold">{debt.name}</h3>
                      </div>
                      <p className={cn('wrap-anywhere pt-1.5 font-bold tabular-nums', remaining === zero && 'text-success')}>
                        {remaining === zero ? 'Đã tất toán' : formatMoney(remaining)}
                      </p>
                    </div>
                    {next && <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-xs', overdue ? 'text-warning' : 'text-text-muted')}>
                      <CalendarDays aria-hidden="true" className="size-3.5" />
                      <span>{overdue ? 'Quá hạn từ' : 'Đến hạn'} <time dateTime={next.dueOn}>{calendarDateLabel(next.dueOn)}</time></span>
                      {installments.length > 1 && <span>· Kỳ {next.number}/{installments.length} · Còn {formatMoney(next.remaining)}</span>}
                    </p>}
                    {installments.length > 1 && installments[0].amount > zero && (
                      <details className="group rounded-xl border border-border bg-card px-3">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                          Lịch trả {installments.length} kỳ <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-text-muted group-open:rotate-180" />
                        </summary>
                        <ol className="max-h-64 divide-y divide-border overflow-y-auto border-t border-border">
                          {installments.map((period) => (
                            <li key={period.dueOn} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-2 text-xs">
                              <span className="text-text-secondary">Kỳ {period.number} · <time dateTime={period.dueOn}>{calendarDateLabel(period.dueOn)}</time></span>
                              <span className={cn('wrap-anywhere text-right font-semibold tabular-nums', period.remaining === zero && 'text-success')}>
                                {period.remaining === zero ? 'Đã trả · ' : period.remaining < period.amount ? 'Còn ' : ''}
                                {formatMoney(period.remaining === zero ? period.amount : period.remaining)}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </details>
                    )}
                    <div className="flex flex-wrap items-center gap-1">
                      {remaining > zero && <Button type="button" size="sm" variant="secondary" className="rounded-xl"
                        onClick={() => setEditor({ type: 'payment', id: crypto.randomUUID(), debt })}>Ghi trả nợ</Button>}
                      <Button type="button" size="sm" variant="ghost" className="rounded-xl" aria-label={`Sửa khoản nợ ${debt.name}`}
                        onClick={() => setEditor({ type: 'debt', id: debt.id, debt })}><Pencil aria-hidden="true" className="size-3.5" /> Sửa</Button>
                      {BigInt(debt.paid_amount) === zero && <Button type="button" size="icon" variant="ghost" aria-label={`Xóa khoản nợ ${debt.name}`}
                        onClick={() => setRemoving(debt)}><Trash2 aria-hidden="true" className="size-4 text-text-muted" /></Button>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <p className="rounded-2xl bg-background p-4 text-sm text-text-secondary">Thêm thẻ tín dụng hoặc khoản vay bạn muốn theo dõi.</p>}
        </section>
        <section aria-labelledby="personal-debt-activity" className="min-w-0 space-y-3 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
          <h2 id="personal-debt-activity" className="flex items-center gap-2 text-base font-bold">
            <History aria-hidden="true" className="size-4 text-text-muted" /> Hoạt động gần đây
          </h2>
          {events.length ? (
            <ul className="divide-y divide-border">
              {events.map((event) => (
                <li key={event.id} className="flex min-w-0 items-start justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="wrap-anywhere text-sm font-semibold">
                      {event.kind === 'FUND_IN' ? 'Thêm tiền vào quỹ' : event.kind === 'FUND_OUT' ? 'Rút khỏi quỹ' : event.debt_name ?? 'Trả nợ'}
                    </p>
                    <p className="text-xs text-text-muted">
                      <time dateTime={event.recorded_on}>{calendarDateLabel(event.recorded_on)}</time>
                      {event.kind === 'PAYMENT' && (event.from_fund ? ' · Trả từ quỹ' : ' · Trả ngoài quỹ')}
                    </p>
                  </div>
                  <p className={cn('shrink-0 text-right text-sm font-semibold tabular-nums', event.kind === 'FUND_IN' && 'text-success')}>
                    {event.kind === 'FUND_IN' ? '+' : '−'}{formatMoney(event.amount)}
                  </p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-text-muted">Các lần thêm tiền và trả nợ sẽ hiện ở đây.</p>}
        </section>
      </div>

      {editingTiming && timing.data && <DebtTimingForm timing={timing.data} busy={saveTiming.isPending} onClose={() => setEditingTiming(false)}
        onSave={async (value) => {
          await saveTiming.mutateAsync(value);
          setEditingTiming(false);
          toast.success('Đã lưu lịch sao kê và nhận lương.');
        }} />}
      {editor && <PersonalDebtForm editor={editor} fund={fund} today={today}
        cardDueOn={timing.data && getCardPaymentWindow(today, timing.data).closesOn}
        busy={save.isPending} onClose={() => setEditor(null)} onSave={saveEditor} />}
      {removing && <ConfirmDialog isOpen title="Xóa khoản nợ?" description={removing.name} confirmText="Xóa khoản nợ"
        isDestructive isLoading={save.isPending} onClose={() => setRemoving(null)}
        onConfirm={async () => {
          try {
            await save.mutateAsync({ type: 'remove', id: removing.id });
            toast.success('Đã xóa khoản nợ.');
          } catch (error) { toast.error(error instanceof Error ? error.message : 'Không xóa được khoản nợ.'); }
        }} />}
    </div>
  );
}
