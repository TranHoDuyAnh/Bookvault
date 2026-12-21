import { CalendarRange, ChevronDown, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { getDebtFundingPlan, type DebtPayday, type DebtTiming } from '@/lib/debtFundingPlan';
import { formatMoney } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import type { PersonalDebt } from '@/services/personalDebt';

const VISIBLE_PAYDAYS = 3;
const zero = BigInt(0);

function FundingPayday({ row }: { row: DebtPayday }) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold">Lương ngày <time dateTime={row.payday}>{calendarDateLabel(row.payday)}</time></p>
        <p className="wrap-anywhere text-xs text-text-muted">
          Đến hạn {formatMoney(row.due)} · Dùng quỹ {formatMoney(row.fromFund)}
        </p>
      </div>
      <div className="min-w-0 space-y-1 text-left sm:text-right">
        {row.topUp > zero ? (
          <>
            <p className="wrap-anywhere text-sm font-bold tabular-nums text-warning">Để dành {formatMoney(row.topUp)} từ lương</p>
            {row.dueOnPayday > zero ? (
              <p className="text-xs text-warning">Trong đó {formatMoney(row.dueOnPayday)} đến hạn đúng ngày lương</p>
            ) : row.firstTopUpOn && (
              <p className="text-xs text-text-muted">Hạn đầu cần bù <time dateTime={row.firstTopUpOn}>{calendarDateLabel(row.firstTopUpOn)}</time></p>
            )}
          </>
        ) : <p className="text-sm font-semibold text-success">Quỹ đã đủ</p>}
      </div>
    </li>
  );
}

export function DebtFundingPlan({ debts, fund, today, timing, onEdit }: {
  debts: PersonalDebt[];
  fund: bigint;
  today: string;
  timing: DebtTiming;
  onEdit: () => void;
}) {
  const { nextPayday, beforePayday, paydays, undated, regularTopUp, window } = getDebtFundingPlan(debts, fund, today, timing);
  const hasSchedule = beforePayday.due > zero || paydays.length > 0;
  const sameDay = window.closesOn === nextPayday || paydays.some((row) => row.dueOnPayday > zero);

  return (
    <section aria-labelledby="debt-funding-plan" className="min-w-0 space-y-4 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="debt-funding-plan" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-info-subtle text-info"><CalendarRange aria-hidden="true" className="size-4" /></span>
          Trả nợ theo kỳ lương
        </h2>
        <Button type="button" variant="ghost" size="sm" onClick={onEdit}><Pencil aria-hidden="true" className="size-4" /> Sửa lịch</Button>
      </div>

      <dl className="grid grid-cols-1 gap-2 rounded-2xl bg-background px-3 py-3 min-[420px]:grid-cols-2 sm:px-4">
        <div><dt className="text-xs text-text-muted">{window.opensOn > today ? 'Kỳ sao kê sắp mở' : 'Kỳ thanh toán thẻ'}</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums">{calendarDateLabel(window.opensOn)} – {calendarDateLabel(window.closesOn)}</dd></div>
        <div><dt className="text-xs text-text-muted">Lương sắp tới</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums"><time dateTime={nextPayday}>{calendarDateLabel(nextPayday)}</time></dd></div>
      </dl>

      {hasSchedule ? (
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(13rem,0.75fr)_minmax(0,1.3fr)] lg:gap-6">
          <div className="space-y-2">
            <div className="min-w-0 rounded-2xl bg-info-subtle p-4">
              <p className="text-sm font-semibold">Trước lương {calendarDateLabel(nextPayday)}</p>
              {beforePayday.topUp > zero ? (
                <>
                  <p className="mt-1 wrap-anywhere text-xl font-bold tabular-nums text-warning">Cần bù {formatMoney(beforePayday.topUp)}</p>
                  {beforePayday.firstTopUpOn && <p className="mt-1 text-xs text-text-secondary">
                    {beforePayday.firstTopUpOn === today ? 'Bắt đầu bù từ hôm nay' : <>Hạn đầu cần bù <time dateTime={beforePayday.firstTopUpOn}>{calendarDateLabel(beforePayday.firstTopUpOn)}</time></>}
                  </p>}
                </>
              ) : <p className="mt-1 text-sm font-semibold text-success">
                {beforePayday.due > zero ? 'Quỹ đủ cho các khoản đến hạn trước lương' : 'Chưa có kỳ đến hạn trước lương'}
              </p>}
            </div>
            {regularTopUp > zero && (
              <div className="min-w-0 rounded-2xl bg-background p-4">
                <p className="text-sm font-semibold">Nếu góp đều mỗi kỳ lương</p>
                <p className="mt-1 wrap-anywhere text-xl font-bold tabular-nums text-info">{formatMoney(regularTopUp)}<span className="text-xs font-medium text-text-secondary"> / kỳ lương</span></p>
                <p className="mt-1 text-xs text-text-secondary">Bắt đầu từ {calendarDateLabel(nextPayday)} sau khi đã lo các hạn trước lương.</p>
              </div>
            )}
          </div>
          {paydays.length > 0 && <div className="min-w-0">
            <p className="text-xs font-semibold text-text-muted">Phần cần để dành từ từng kỳ lương</p>
            <ul className="divide-y divide-border">
              {paydays.slice(0, VISIBLE_PAYDAYS).map((row) => <FundingPayday key={row.payday} row={row} />)}
            </ul>
            {paydays.length > VISIBLE_PAYDAYS && (
              <details className="group rounded-xl bg-background px-3">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  Xem thêm {paydays.length - VISIBLE_PAYDAYS} kỳ lương <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-text-muted group-open:rotate-180" />
                </summary>
                <ul className="divide-y divide-border border-t border-border">
                  {paydays.slice(VISIBLE_PAYDAYS).map((row) => <FundingPayday key={row.payday} row={row} />)}
                </ul>
              </details>
            )}
          </div>}
        </div>
      ) : <p className="text-sm text-text-secondary">Thêm khoản nợ và chọn hạn kỳ sao kê để tính số tiền cần chuẩn bị.</p>}

      {sameDay && <p className="text-xs text-text-secondary">Kỳ trùng ngày lương được tính vào lương hôm đó. Lương cần về trước giờ thanh toán.</p>}
      {undated > zero && <p className="rounded-xl bg-warning-subtle px-3 py-2 text-xs text-text-secondary">
        Còn <strong>{formatMoney(undated)}</strong> dư nợ chưa có ngày đến hạn. Mở khoản nợ để chọn hạn kỳ sao kê hoặc nhập hạn riêng.
      </p>}
    </section>
  );
}
