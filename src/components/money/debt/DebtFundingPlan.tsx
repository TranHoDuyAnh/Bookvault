import { CalendarRange, CircleAlert, Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { getDebtFundingPlan, type DebtTiming } from '@/lib/debtFundingPlan';
import { formatMoney, MAX_MONEY_AMOUNT } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import type { PersonalDebt } from '@/services/personalDebt';

const zero = BigInt(0);

export function DebtFundingPlan({ debts, fund, today, timing, onEdit, onTopUp }: {
  debts: PersonalDebt[];
  fund: bigint;
  today: string;
  timing: DebtTiming;
  onEdit: () => void;
  onTopUp: (amount: bigint) => void;
}) {
  const { nextPayday, hasSchedule, beforePaydayGapOn, sameDayFunding, undated, regularTopUp, payoffOn, window } =
    getDebtFundingPlan(debts, fund, today, timing);

  return (
    <section aria-labelledby="debt-funding-plan" className="min-w-0 space-y-4 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="debt-funding-plan" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-info-subtle text-info"><CalendarRange aria-hidden="true" className="size-4" /></span>
          Trả nợ theo kỳ lương
        </h2>
        <Button type="button" variant="ghost" size="sm" onClick={onEdit}><Pencil aria-hidden="true" className="size-4" /> Sửa lịch</Button>
      </div>

      {hasSchedule ? (
        <div className="space-y-3 rounded-2xl border border-primary/15 bg-accent p-4 sm:p-5">
          <dl className="grid gap-4 sm:grid-cols-2 sm:gap-6">
            <div className="min-w-0 space-y-1">
              <dt className="text-sm font-semibold">Góp đều mỗi kỳ lương</dt>
              <dd className="wrap-anywhere text-2xl font-bold tabular-nums text-accent-foreground sm:text-3xl">
                {formatMoney(regularTopUp)} <span className="text-sm font-medium text-text-secondary">/ kỳ lương</span>
              </dd>
              <dd className="text-xs text-text-secondary">
                {regularTopUp > zero ? (
                  <>Bắt đầu từ lương ngày <time dateTime={nextPayday}>{calendarDateLabel(nextPayday)}</time>.</>
                ) : 'Quỹ đủ cho các hạn từ kỳ lương này.'}
              </dd>
            </div>
            <div className="min-w-0 space-y-1 border-t border-border pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
              <dt className="text-sm font-semibold">Dự kiến trả hết nợ</dt>
              <dd className="text-2xl font-bold tabular-nums text-info sm:text-3xl">
                {payoffOn ? <time dateTime={payoffOn}>{calendarDateLabel(payoffOn)}{payoffOn === today && <span className="ml-2 text-sm font-medium text-text-secondary">Hôm nay</span>}</time> : '—'}
              </dd>
              {payoffOn && <dd className="text-xs text-text-secondary">Ngày dự kiến quỹ đủ để tất toán theo dư nợ đã ghi.</dd>}
              {!payoffOn && <dd className="text-xs text-text-secondary">
                {beforePaydayGapOn ? 'Tính được sau khi xử lý khoản thiếu trước lương.' : 'Cần ngày đến hạn cho các khoản nợ còn lại.'}
              </dd>}
            </div>
          </dl>
          {regularTopUp > zero && regularTopUp <= BigInt(MAX_MONEY_AMOUNT) && <Button type="button" variant="outline" size="sm" onClick={() => onTopUp(regularTopUp)}>
            <Plus aria-hidden="true" className="size-4" /> Ghi góp khoản này
          </Button>}
          {beforePaydayGapOn && <p className="flex items-start gap-2 rounded-xl bg-warning-subtle p-2.5 text-xs font-medium text-warning" role="status">
            <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
            <span>Có hạn <time dateTime={beforePaydayGapOn}>{calendarDateLabel(beforePaydayGapOn)}</time> thiếu tiền trước khi nhận lương.</span>
          </p>}
          {sameDayFunding && <p className="text-xs text-text-secondary">Với hạn trùng ngày lương, lương cần về trước giờ thanh toán.</p>}
        </div>
      ) : <p className="rounded-xl bg-background p-3 text-sm text-text-secondary">{debts.length > 0 && undated === zero
        ? 'Các khoản nợ đã ghi đều được tất toán.' : 'Thêm khoản nợ có ngày đến hạn để tính mức góp đều mỗi kỳ lương.'}</p>}

      <dl className="grid gap-2 min-[440px]:grid-cols-2">
        <div className="rounded-xl bg-background px-3 py-3"><dt className="text-xs text-text-muted">{window.opensOn > today ? 'Kỳ sao kê sắp mở' : 'Kỳ thanh toán thẻ'}</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums"><time dateTime={window.opensOn}>{calendarDateLabel(window.opensOn)}</time> – <time dateTime={window.closesOn}>{calendarDateLabel(window.closesOn)}</time></dd></div>
        <div className="rounded-xl bg-background px-3 py-3"><dt className="text-xs text-text-muted">{nextPayday === today ? 'Hôm nay nhận lương' : 'Lương sắp tới'}</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums"><time dateTime={nextPayday}>{calendarDateLabel(nextPayday)}</time></dd></div>
      </dl>

      {undated > zero && <p className="rounded-xl bg-warning-subtle px-3 py-2 text-xs text-text-secondary">
        Còn <strong>{formatMoney(undated)}</strong> dư nợ chưa có ngày đến hạn. Mở khoản nợ để chọn hạn kỳ sao kê hoặc nhập hạn riêng.
      </p>}
    </section>
  );
}
