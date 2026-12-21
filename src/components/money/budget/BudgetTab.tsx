'use client';

import { useState } from 'react';
import { ArrowRight, CalendarDays, CircleCheck, Pencil, PiggyBank, Plus, Trash2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ErrorState } from '@/components/common/ErrorState';
import { MoneyPeriod } from '@/components/money/MoneyPeriod';
import { MoneyProgress } from '@/components/money/MoneyProgress';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useBudget, useBudgetFunds, useBudgetWeekPreference } from '@/hooks/useBudget';
import { BUDGET_TEMPLATE_MONTH, budgetMonth, budgetPeriod, summarizeBudgetFunds } from '@/lib/budget';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import type { BudgetFund } from '@/types/budget';
import { BudgetEditor } from './BudgetEditor';
import { BudgetFundEditor } from './BudgetFundEditor';
import { BudgetWeeks } from './BudgetWeeks';

const ZERO = BigInt(0);

export function BudgetTab({ today }: { today: string | null }) {
  const current = today && budgetMonth(today);
  const [chosen, setChosen] = useState<string | null>(null);
  // Preview the first configured template if the current cycle starts before it.
  const month = chosen ?? (current && current < BUDGET_TEMPLATE_MONTH ? BUDGET_TEMPLATE_MONTH : current);
  const period = month ? budgetPeriod(month) : null;
  const { snapshot, save } = useBudget(period?.start ?? null);
  const { funds: catalog, addFund, archiveFund } = useBudgetFunds();
  const { preference, updatePreference } = useBudgetWeekPreference();
  const [addingFund, setAddingFund] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmMove, setConfirmMove] = useState(false);
  const [fundToDelete, setFundToDelete] = useState<BudgetFund | null>(null);
  const data = snapshot.data;

  if (!today || !current || !month || !period) return <Skeleton className="h-52 rounded-3xl" />;

  const plan = data?.plan;
  const funds = data ? summarizeBudgetFunds(data, catalog.data ?? []) : [];
  const activeFunds = funds.filter(({ archived_at }) => !archived_at);
  const archivedFunds = funds.filter(({ archived_at }) => archived_at);
  const allocated = funds.reduce((total, fund) => total + fund.allocated, ZERO);
  const spent = funds.reduce((total, fund) => total + fund.spent, ZERO);
  const salary = BigInt(plan?.actual_salary ?? plan?.expected_salary ?? 0);
  const difference = salary - allocated;
  const checklist = [
    { id: 'SALARY', label: 'Kiểm tra số tiền lương thực nhận', amount: null },
    ...activeFunds.filter(({ allocated }) => allocated > ZERO).map(({ id, name, allocated: amount }) => ({ id, label: `Phân bổ cho ${name}`, amount })),
  ];
  const checkedCount = checklist.filter(({ id }) => plan?.checked.includes(id)).length;
  const livingLeft = activeFunds.find(({ id }) => id === 'LIVING')?.remaining ?? ZERO;
  const hasSavingsFund = activeFunds.some(({ id }) => id === 'SAVINGS');
  const transfer = plan?.savings_transfer ?? 0;
  const closed = today > period.end;
  const template = month >= '2027-01' && month <= '2027-03';
  const showWeek = preference.data === true;

  function changeMonth(next: string) {
    setChosen(next);
    setEditing(false);
    setAddingFund(false);
    setConfirmMove(false);
  }

  async function moveSurplus(move: boolean) {
    try {
      await save.mutateAsync({ type: 'surplus', move });
      toast.success(move ? 'Đã phân bổ tiền dư vào Tiết kiệm.' : 'Đã hoàn tác chuyển dư.');
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : 'Không cập nhật được ngân sách.');
    }
  }

  async function changeFundArchive(fund: BudgetFund, archived: boolean) {
    try {
      await archiveFund.mutateAsync({ id: fund.id, archived });
      toast.success(archived ? `Đã xóa quỹ ${fund.name}.` : `Đã khôi phục quỹ ${fund.name}.`);
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : 'Không cập nhật được quỹ.');
    }
  }

  async function toggleBudgetWeek() {
    try {
      await updatePreference.mutateAsync(!showWeek);
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : 'Không lưu được tùy chọn Ngân sách tuần.');
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="text-lg font-bold tracking-tight">Ngân sách kỳ lương</h2>
          <p className="flex items-center gap-1.5 text-xs text-text-muted sm:text-sm">
            <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-primary" /> {calendarDateLabel(period.start)} – {calendarDateLabel(period.end)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MoneyPeriod month={month} current={current} onChange={changeMonth} groupLabel="Kỳ ngân sách" currentLabel="Kỳ này" />
          {preference.data !== undefined && (
            <Button type="button" size="sm" variant="outline" role="switch" aria-checked={showWeek}
              disabled={updatePreference.isPending} onClick={() => void toggleBudgetWeek()}>
              <span aria-hidden="true" className={cn('relative h-4 w-7 shrink-0 rounded-full', showWeek ? 'bg-primary' : 'bg-text-muted')}>
                <span className={cn('absolute top-0.5 size-3 rounded-full bg-white', showWeek ? 'right-0.5' : 'left-0.5')} />
              </span>
              Hiển thị ngân sách tuần
            </Button>
          )}
        </div>
      </header>

      {preference.isError && <ErrorState title="Không tải được tùy chọn Ngân sách tuần" description={preference.error.message}
        onRetry={() => void preference.refetch()} />}

      {snapshot.isError || catalog.isError ? (
        <ErrorState title="Không tải được ngân sách" description={(snapshot.error ?? catalog.error)?.message}
          onRetry={() => { void snapshot.refetch(); void catalog.refetch(); }} />
      ) : !data || !catalog.data ? <Skeleton className="h-56 rounded-3xl" /> : <>
        <section aria-label="Tổng phân bổ" className="space-y-4 rounded-[1.75rem] bg-[#173832] bg-[radial-gradient(ellipse_at_top_right,#376d56,transparent_74%)] p-4 text-white sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="flex items-center gap-2 text-sm font-semibold text-[#d3e9d8]"><Wallet aria-hidden="true" className="size-4" /> {plan ? 'Tổng phân bổ' : 'Chưa lập ngân sách'}</p>
              {plan ? <p className="wrap-anywhere text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">{formatMoney(allocated)}</p>
                : <p className="text-sm text-[#d3e9d8]">{spent > ZERO ? `Đã chi có nhãn quỹ ${formatMoney(spent)}` : 'Lập kế hoạch cho kỳ lương này.'}</p>}
              <p className="text-xs text-[#e0f4e6]">Kỳ lương bắt đầu ngày {period.start.slice(8)} hằng tháng</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setAddingFund(true)}
                className="rounded-xl border-white/25 bg-white/10 text-white hover:bg-white/20 focus-visible:outline-white">
                <Plus aria-hidden="true" className="size-4" /> Thêm quỹ
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}
                className="rounded-xl border-transparent bg-[#b7fc54] text-[#1d2920] hover:bg-[#d0ff91] hover:text-[#1d2920] focus-visible:outline-white">
                <Pencil aria-hidden="true" className="size-4" /> {plan ? 'Sửa ngân sách' : 'Lập ngân sách'}
              </Button>
            </div>
          </div>
          {plan && <MoneyProgress label="Tỷ lệ lương đã phân bổ vào các quỹ" value={allocated} limit={salary} tone="lime" />}
          {plan && (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-2xl border border-white/15 bg-black/10 px-3 py-3 sm:grid-cols-4 sm:px-4">
              <div className="min-w-0"><dt className="text-xs text-[#d3e9d8]">Lương dự kiến</dt><dd className="wrap-anywhere text-sm font-semibold tabular-nums">{formatMoney(plan.expected_salary)}</dd></div>
              <div className="min-w-0"><dt className="text-xs text-[#d3e9d8]">Lương thực nhận</dt><dd className="wrap-anywhere text-sm font-semibold tabular-nums">{plan.actual_salary === null ? 'Chưa nhập' : formatMoney(plan.actual_salary)}</dd></div>
              <div className="min-w-0"><dt className="text-xs text-[#d3e9d8]">{difference < ZERO ? 'Phân bổ vượt lương' : 'Còn để phân bổ'}</dt>
                <dd className={cn('wrap-anywhere text-sm font-semibold tabular-nums', difference < ZERO && 'text-[#ffdc9b]')}>{formatMoney(difference < ZERO ? -difference : difference)}</dd>
              </div>
              <div className="min-w-0"><dt className="text-xs text-[#d3e9d8]">Đã chi từ quỹ</dt><dd className="wrap-anywhere text-sm font-semibold tabular-nums">{formatMoney(spent)}</dd></div>
            </dl>
          )}
        </section>

        {!template && <Button type="button" variant="ghost" size="sm" onClick={() => changeMonth(BUDGET_TEMPLATE_MONTH)}>Xem mẫu 01–03/2027 <ArrowRight aria-hidden="true" className="size-4" /></Button>}
        <div className={cn('grid min-w-0 items-start gap-4', plan && 'lg:grid-cols-[minmax(0,1.45fr)_minmax(16rem,1fr)]')}>
          <section aria-labelledby="budget-funds-title" className="min-w-0 space-y-3 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
            <h3 id="budget-funds-title" className="text-base font-bold">Các quỹ</h3>
            {activeFunds.length ? <ul className="grid gap-2 sm:grid-cols-2">
              {activeFunds.map((fund) => (
                <li key={fund.id} className={cn('min-w-0 rounded-2xl border px-3 py-3 sm:px-4',
                  fund.remaining < ZERO ? 'border-warning/30 bg-warning-subtle' : 'border-border bg-background')}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="wrap-anywhere text-sm font-semibold">{fund.name}</p>
                    <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0 text-text-muted hover:text-destructive"
                      aria-label={`Xóa quỹ ${fund.name}`} disabled={archiveFund.isPending} onClick={() => setFundToDelete(fund)}>
                      <Trash2 aria-hidden="true" className="size-4" />
                    </Button>
                  </div>
                  {plan && <p className={cn('mt-1 wrap-anywhere text-lg font-bold tabular-nums', fund.remaining < ZERO ? 'text-warning' : 'text-success')}>
                    {fund.remaining < ZERO ? 'Vượt ' : 'Còn '}{formatMoney(fund.remaining < ZERO ? -fund.remaining : fund.remaining)}
                  </p>}
                  {(plan || fund.spent > ZERO) && <p className="wrap-anywhere text-xs text-text-muted">Phân bổ {formatMoney(fund.adjusted)} · Đã chi {formatMoney(fund.spent)}</p>}
                  {plan && <MoneyProgress className="mt-3" label={`Mức sử dụng quỹ ${fund.name}`} value={fund.spent}
                    limit={fund.adjusted} tone={fund.remaining < ZERO ? 'warning' : 'primary'} />}
                </li>
              ))}
            </ul> : <p className="text-sm text-text-secondary">Chưa có quỹ đang dùng.</p>}
            {archivedFunds.length > 0 && <details className="rounded-xl border border-border p-3">
              <summary className="cursor-pointer text-sm font-medium text-text-secondary">Quỹ đã xóa ({archivedFunds.length})</summary>
              <ul className="mt-2 divide-y divide-border">
                {archivedFunds.map((fund) => (
                  <li key={fund.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="wrap-anywhere text-sm font-medium">{fund.name}</p>
                      <p className="wrap-anywhere text-xs text-text-muted">Phân bổ {formatMoney(fund.adjusted)} · Đã chi {formatMoney(fund.spent)}</p>
                    </div>
                    <Button type="button" size="sm" variant="ghost" disabled={archiveFund.isPending}
                      aria-label={`Khôi phục quỹ ${fund.name}`} onClick={() => void changeFundArchive(fund, false)}>Khôi phục</Button>
                  </li>
                ))}
              </ul>
            </details>}
          </section>

          {plan && <section aria-labelledby="budget-checklist-title" className="min-w-0 space-y-3 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="budget-checklist-title" className="flex items-center gap-2 text-base font-bold">
                <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-success" /> Checklist ngày nhận lương
              </h3>
              <p className="rounded-lg bg-accent px-2 py-1 text-xs font-semibold tabular-nums text-accent-foreground">{checkedCount}/{checklist.length} đã xong</p>
            </div>
            <MoneyProgress label="Tiến độ checklist ngày nhận lương" value={BigInt(checkedCount)} limit={BigInt(checklist.length)} />
            <ul className="divide-y divide-border">
              {checklist.map(({ id, label, amount }) => (
                <li key={id}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-2.5 py-2 text-sm">
                    <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={plan.checked.includes(id)} disabled={save.isPending}
                      onChange={async (event) => {
                        try { await save.mutateAsync({ type: 'check', item: id, checked: event.target.checked }); }
                        catch (failure) { toast.error(failure instanceof Error ? failure.message : 'Không cập nhật được checklist.'); }
                      }} />
                    <span className="min-w-0 flex-1">{label}</span>
                    {amount !== null && <span className="max-w-[44%] wrap-anywhere text-right text-xs font-semibold tabular-nums">{formatMoney(amount)}</span>}
                  </label>
                </li>
              ))}
            </ul>
          </section>}
        </div>

        {showWeek && <BudgetWeeks key={`week-${month}`} anchor={!chosen || month === current ? today : period.start} today={today}
          archivedFundIds={archivedFunds.map(({ id }) => id)} />}
        {plan && closed && ((hasSavingsFund && livingLeft > ZERO) || transfer > 0) && (
          <section aria-label="Chốt cuối kỳ" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-sm font-semibold"><PiggyBank aria-hidden="true" className="size-4 text-success" /> Chốt cuối kỳ</h3>
              <p className="mt-1 wrap-anywhere text-xs text-text-secondary">
                {transfer > 0 ? `Đã phân bổ ${formatMoney(transfer)} tiền dư sang Tiết kiệm.` : `Sinh hoạt còn ${formatMoney(livingLeft)} sau khi kết thúc kỳ.`}
              </p>
            </div>
            {transfer > 0
              ? <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => void moveSurplus(false)}>Hoàn tác</Button>
              : <Button size="sm" variant="outline" disabled={save.isPending} onClick={() => setConfirmMove(true)}>Chuyển dư sang tiết kiệm</Button>}
          </section>
        )}
        {addingFund && <BudgetFundEditor busy={addFund.isPending} onClose={() => setAddingFund(false)}
          onSave={async (name) => {
            await addFund.mutateAsync(name);
            setAddingFund(false);
            setEditing(true);
            toast.success('Đã tạo quỹ. Bạn có thể phân bổ tiền cho quỹ ngay.');
          }} />}
        {editing && <BudgetEditor key={`editor-${month}`} plan={plan ?? null} funds={catalog.data} busy={save.isPending} onClose={() => setEditing(false)}
          onSave={async (amounts) => {
            await save.mutateAsync({ type: 'save', amounts });
            setEditing(false);
            toast.success('Đã lưu ngân sách.');
          }} />}
        {confirmMove && <ConfirmDialog isOpen title="Chuyển dư sang tiết kiệm?"
          description={`Xác nhận đã đủ chi phí cho kỳ vừa kết thúc trước khi phân bổ ${formatMoney(livingLeft)} trong ngân sách.`}
          confirmText="Chuyển dư" isLoading={save.isPending} onClose={() => { if (!save.isPending) setConfirmMove(false); }}
          onConfirm={() => moveSurplus(true)} />}
        {fundToDelete && <ConfirmDialog isOpen isDestructive title={`Xóa quỹ ${fundToDelete.name}?`}
          description="Quỹ sẽ biến mất khỏi ngân sách đang dùng và danh sách nhãn ghi chi. Bạn vẫn có thể xem lịch sử và khôi phục quỹ."
          confirmText="Xóa quỹ" isLoading={archiveFund.isPending} onClose={() => setFundToDelete(null)}
          onConfirm={() => changeFundArchive(fundToDelete, true)} />}
      </>}
    </div>
  );
}
