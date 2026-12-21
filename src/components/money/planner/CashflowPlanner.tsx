'use client';

import { useState } from 'react';
import { CalendarRange, ChartNoAxesCombined, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ErrorState } from '@/components/common/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useFinancialCashflow } from '@/hooks/useFinancialCashflow';
import { BUDGET_PERIOD_LABELS, calculateCashflow, scheduledOccurrences, shiftCashDay, type ScheduledOccurrence } from '@/lib/financialCashflow';
import { forecastDebtCash } from '@/lib/financialPlanner';
import { formatMoney, isMoneyDate } from '@/lib/money';
import { cn } from '@/lib/utils';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import type { CashflowAction } from '@/services/financialCashflow';
import type { ScheduleEvent, ScheduleRule, SpendingLimit } from '@/types/financialCashflow';
import type { DebtPayment, MoneyDebt } from '@/types/financialPlanner';
import type { MoneyCategory } from '@/types/money';
import { OpeningCashForm, ResolveScheduleForm, ScheduleRuleForm, SpendingLimitForm } from './CashflowForms';
import { RecurringSchedule } from './RecurringSchedule';
import { CashBalanceChart } from '../charts/CashBalanceChart';

const ZERO = BigInt(0);

type Editor = { type: 'opening' } | { type: 'limit'; item?: SpendingLimit }
  | { type: 'rule'; item?: ScheduleRule } | { type: 'resolve'; occurrence: ScheduledOccurrence; id: string };

type PendingAction = { title: string; description: string; label: string; action: CashflowAction };

export function CashflowPlanner({ today, month, categories, debts, payments }: {
  today: string;
  month: string;
  categories: MoneyCategory[];
  debts: MoneyDebt[];
  payments: DebtPayment[];
}) {
  const [budgetOn, setBudgetOn] = useState(month === today.slice(0, 7) ? today : `${month}-01`);
  const [days, setDays] = useState(30);
  const [fullCalendar, setFullCalendar] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const { cashflow, save } = useFinancialCashflow(budgetOn, days, today);

  if (cashflow.isError) return <ErrorState title="Không tải được ngân sách và dòng tiền" description={cashflow.error.message} onRetry={() => void cashflow.refetch()} />;
  if (!cashflow.data) return <Skeleton className="h-60 rounded-3xl" />;

  const snapshot = cashflow.data;
  const endOn = shiftCashDay(snapshot.today, days - 1);
  const occurrences = scheduledOccurrences(snapshot.rules, snapshot.events, endOn);
  const debtCash = forecastDebtCash(debts, payments, snapshot.today, endOn);
  const forecast = calculateCashflow(snapshot, occurrences, debtCash, days);
  const categoriesById = new Map(categories.map(({ id, name }) => [id, name]));
  const close = () => setEditor(null);

  async function saveEditor(action: CashflowAction) {
    await save.mutateAsync(action);
    close();
    toast.success(action.type === 'resolve' ? 'Đã đối chiếu kỳ định kỳ.' : 'Đã lưu.');
  }

  function skip({ rule, dueOn }: ScheduledOccurrence) {
    setPending({
      title: 'Bỏ qua kỳ này?', description: `${rule.name} · ${calendarDateLabel(dueOn)} sẽ được loại khỏi dự báo. Các kỳ khác vẫn theo lịch.`,
      label: 'Bỏ qua kỳ', action: { type: 'resolve', ruleId: rule.id, dueOn, action: 'SKIP' },
    });
  }

  function undo(event: ScheduleEvent) {
    const linked = event.status === 'LINKED';
    setPending({
      title: linked ? 'Bỏ liên kết giao dịch?' : 'Khôi phục kỳ đã bỏ qua?',
      description: linked ? 'Giao dịch đã ghi vẫn nằm trong sổ. Bạn có thể ghép lại kỳ này với giao dịch phù hợp.' : 'Kỳ này sẽ được đưa trở lại lịch dự kiến.',
      label: linked ? 'Bỏ liên kết' : 'Khôi phục',
      action: { type: 'resolve', ruleId: event.rule_id, dueOn: event.due_on, action: 'UNDO', entryId: event.entry_id ?? undefined },
    });
  }

  return (
    <section aria-label="Ngân sách và dòng tiền" className="min-w-0 space-y-4">
      <section className="min-w-0 space-y-4 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5" aria-labelledby="cash-forecast-title">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 id="cash-forecast-title" className="flex items-center gap-1.5 text-lg font-bold"><ChartNoAxesCombined aria-hidden="true" className="size-5 text-text-muted" /> Dự báo dòng tiền</h2>
            <p className="text-xs text-text-muted">{calendarDateLabel(snapshot.today)} đến {calendarDateLabel(endOn)} · Số dư cuối ngày</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => setEditor({ type: 'opening' })}>
            {snapshot.settings ? 'Đổi số dư đầu ngày' : 'Nhập số dư đầu ngày'}
          </Button>
        </div>

        <div className="w-full sm:max-w-48">
          <Select label="Thời gian dự báo" value={days} onChange={(event) => { setDays(Number(event.target.value)); setFullCalendar(false); }}>
            <option value={30}>30 ngày</option><option value={60}>60 ngày</option><option value={90}>90 ngày</option>
          </Select>
        </div>

        {forecast.closing === null ? (
          <p className="rounded-xl bg-secondary p-3 text-sm text-text-secondary">Nhập số tiền có thể sử dụng vào đầu một ngày để tính ngày thiếu tiền đầu tiên.</p>
        ) : (
          <>
            <dl className="grid gap-3 rounded-xl bg-secondary p-3 min-[390px]:grid-cols-3">
              <div><dt className="text-xs text-text-muted">Thiếu tiền lần đầu</dt>
                <dd className={cn('font-semibold tabular-nums', forecast.firstShortage && 'text-destructive')}>
                  {forecast.firstShortage ? calendarDateLabel(forecast.firstShortage.day) : 'Chưa thấy thiếu hụt'}
                </dd>
              </div>
              <div><dt className="text-xs text-text-muted">Số dư thấp nhất</dt>
                <dd className="font-semibold tabular-nums">{forecast.lowest?.balance === null || !forecast.lowest ? '—' : formatMoney(forecast.lowest.balance)}</dd>
              </div>
              <div><dt className="text-xs text-text-muted">Số dư cuối kỳ</dt><dd className="font-semibold tabular-nums">{formatMoney(forecast.closing)}</dd></div>
            </dl>
            <CashBalanceChart rows={forecast.rows} firstShortageOn={forecast.firstShortage?.day} />
            <div className="space-y-2">
              <ul className="divide-y divide-border rounded-xl border border-border">
                {forecast.rows.slice(0, fullCalendar ? days : 7).map((row) => {
                  const hasPlan = row.plannedIncome > ZERO || row.plannedExpense > ZERO || row.plannedDebt > ZERO;
                  return (
                    <li key={row.day} className="grid min-w-0 gap-1 px-2.5 py-2 text-xs sm:grid-cols-[5rem_minmax(0,1fr)_max-content] sm:items-center sm:gap-3">
                      <time className="font-semibold tabular-nums" dateTime={row.day}>{calendarDateLabel(row.day)}</time>
                      <div className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5 text-text-secondary">
                        {(row.income > ZERO || row.expense > ZERO) && <span>Đã ghi {formatMoney(row.income)} thu · {formatMoney(row.expense)} chi</span>}
                        {hasPlan && <span>Dự kiến {formatMoney(row.plannedIncome)} thu · {formatMoney(row.plannedExpense + row.plannedDebt)} chi{row.plannedDebt > ZERO ? ` (nợ ${formatMoney(row.plannedDebt)})` : ''}</span>}
                        {!hasPlan && row.income === ZERO && row.expense === ZERO && <span className="text-text-muted">Không có khoản thu chi</span>}
                      </div>
                      <strong className={cn('tabular-nums', row.balance !== null && row.balance < ZERO && 'text-destructive')}>
                        {row.balance === null ? '—' : formatMoney(row.balance)}
                      </strong>
                    </li>
                  );
                })}
              </ul>
              <Button type="button" variant="ghost" size="sm" aria-expanded={fullCalendar} onClick={() => setFullCalendar(!fullCalendar)}>
                {fullCalendar ? 'Thu gọn về 7 ngày' : `Xem đủ ${days} ngày`}
              </Button>
            </div>
          </>
        )}
        <p className="text-xs leading-relaxed text-text-muted">Khoản chi quá hạn được dự kiến trả hôm nay. Khoản thu quá hạn sẽ ảnh hưởng số dư sau khi ghi nhận. Dự báo lấy các khoản đã ghi, lịch định kỳ và kỳ trả nợ làm đầu vào.</p>
        {debtCash.some(({ minimumOnly }) => minimumOnly) && <p className="text-xs text-warning">Khoản nợ chưa rõ lãi/phí được dự trù theo mức thanh toán tối thiểu.</p>}
      </section>

      <section aria-labelledby="cash-budget-title" className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="cash-budget-title" className="flex items-center gap-1.5 font-bold"><CalendarRange aria-hidden="true" className="size-4 text-text-muted" /> Ngân sách ngày, tuần, tháng</h2>
          <Button type="button" size="sm" variant="outline" onClick={() => setEditor({ type: 'limit' })}><Plus aria-hidden="true" className="size-4" /> Thêm ngân sách</Button>
        </div>
        <div className="sm:max-w-52">
          <Input type="date" label="Ngày xem ngân sách" min="1900-01-01" max="9999-12-31" value={budgetOn}
            onChange={(event) => { if (isMoneyDate(event.target.value)) setBudgetOn(event.target.value); }} />
        </div>
        {snapshot.budgets.length ? (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {snapshot.budgets.map((limit) => {
              const spent = BigInt(limit.spent);
              const remaining = BigInt(limit.amount) - spent;
              const name = limit.category_id ? categoriesById.get(limit.category_id) ?? 'Danh mục chi' : 'Mọi khoản chi';
              return (
                <li key={limit.id} className="min-w-0 space-y-1.5 rounded-xl border border-border p-3">
                  <div className="flex items-center justify-between gap-1">
                    <Badge variant="secondary">{BUDGET_PERIOD_LABELS[limit.period]}</Badge>
                    <div className="flex shrink-0">
                      <Button type="button" variant="ghost" size="icon" aria-label={`Sửa ngân sách ${name} ${BUDGET_PERIOD_LABELS[limit.period]}`}
                        onClick={() => setEditor({ type: 'limit', item: limit })}><Pencil aria-hidden="true" className="size-3.5" /></Button>
                      <Button type="button" variant="ghost" size="icon" aria-label={`Xóa ngân sách ${name} ${BUDGET_PERIOD_LABELS[limit.period]}`}
                        onClick={() => setPending({ title: 'Xóa ngân sách?', description: name, label: 'Xóa ngân sách', action: { type: 'delete-budget', id: limit.id } })}>
                        <Trash2 aria-hidden="true" className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                  <h3 className="wrap-break-word text-sm font-semibold">{name}</h3>
                  <p className="text-xs text-text-muted">{calendarDateLabel(limit.start_on)}{limit.start_on !== limit.end_on && ` – ${calendarDateLabel(limit.end_on)}`}</p>
                  <p className="text-xs text-text-secondary">Đã chi {formatMoney(spent)} / {formatMoney(limit.amount)}</p>
                  <progress aria-label={`Đã dùng ngân sách ${name}`} value={spent >= BigInt(limit.amount) ? limit.amount : Number(spent)} max={limit.amount}
                    className="h-1.5 w-full overflow-hidden rounded-full bg-secondary [color:var(--primary)] [&::-webkit-progress-bar]:bg-secondary [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary" />
                  <p className={cn('text-sm font-bold tabular-nums', remaining < ZERO && 'text-destructive')}>
                    {remaining < ZERO ? `Vượt ${formatMoney(-remaining)}` : `Còn ${formatMoney(remaining)}`}
                  </p>
                </li>
              );
            })}
          </ul>
        ) : <p className="rounded-xl bg-secondary p-3 text-sm text-text-secondary">Thêm hạn mức cho mọi khoản chi hoặc một danh mục cụ thể.</p>}
        <p className="text-xs text-text-muted">Hạn mức lặp theo kỳ lịch. Tuần tính từ thứ Hai đến Chủ nhật. Mỗi hạn mức đối chiếu riêng với giao dịch đã ghi.</p>
      </section>

      <RecurringSchedule today={snapshot.today} rules={snapshot.rules} events={snapshot.events} occurrences={occurrences}
        onEdit={(item) => setEditor({ type: 'rule', item })}
        onDelete={(rule) => setPending({ title: 'Xóa lịch định kỳ?', description: rule.name, label: 'Xóa lịch', action: { type: 'delete-rule', id: rule.id } })}
        onResolve={(occurrence) => setEditor({ type: 'resolve', id: crypto.randomUUID(), occurrence })}
        onSkip={skip} onUndo={undo} />

      {editor?.type === 'opening' && <OpeningCashForm today={snapshot.today} settings={snapshot.settings} busy={save.isPending} onClose={close} onSave={saveEditor} />}
      {editor?.type === 'limit' && <SpendingLimitForm item={editor.item} categories={categories} busy={save.isPending} onClose={close} onSave={saveEditor} />}
      {editor?.type === 'rule' && <ScheduleRuleForm item={editor.item} today={snapshot.today} categories={categories}
        locked={!!editor.item && snapshot.events.some((event) => event.rule_id === editor.item?.id)} busy={save.isPending} onClose={close} onSave={saveEditor} />}
      {editor?.type === 'resolve' && <ResolveScheduleForm occurrence={editor.occurrence} requestId={editor.id}
        today={snapshot.today} categories={categories} busy={save.isPending} onClose={close} onSave={saveEditor} />}
      {pending && <ConfirmDialog isOpen isDestructive={pending.action.type !== 'resolve' || pending.action.action === 'SKIP'}
        title={pending.title} description={pending.description} confirmText={pending.label}
        isLoading={save.isPending} onClose={() => { if (!save.isPending) setPending(null); }}
        onConfirm={async () => {
          try {
            await save.mutateAsync(pending.action);
            toast.success('Đã cập nhật lịch và dự báo.');
          } catch (failure) { toast.error(failure instanceof Error ? failure.message : 'Không cập nhật được.'); }
        }} />}
    </section>
  );
}
