import { CalendarRange, ChevronDown } from 'lucide-react';
import { getDebtFundingPlan, type DebtFundingMonth } from '@/lib/debtFundingPlan';
import { formatMoney } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import type { PersonalDebt } from '@/services/personalDebt';

const VISIBLE_MONTHS = 3;

function FundingMonth({ row, today }: { row: DebtFundingMonth; today: string }) {
  const [year, month] = row.month.split('-');

  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold">Tháng {Number(month)}/{year}</p>
        <p className="wrap-anywhere text-xs text-text-muted">
          Đến hạn {formatMoney(row.due)} · Dùng quỹ {formatMoney(row.fromFund)}
        </p>
      </div>
      <div className="min-w-0 space-y-1 text-left sm:text-right">
        {row.firstTopUpOn ? (
          <>
            <p className="wrap-anywhere text-sm font-bold tabular-nums text-warning">Bù thêm {formatMoney(row.topUp)}</p>
            <p className="text-xs text-text-muted">
              {row.firstTopUpOn === today ? 'Cần bù từ hôm nay' : <>Bắt đầu bù chậm nhất <time dateTime={row.firstTopUpOn}>{calendarDateLabel(row.firstTopUpOn)}</time></>}
            </p>
          </>
        ) : <p className="text-sm font-semibold text-success">Quỹ đã đủ</p>}
      </div>
    </li>
  );
}

export function DebtFundingPlan({ debts, fund, today }: { debts: PersonalDebt[]; fund: bigint; today: string }) {
  const { months, undated, regularTopUp } = getDebtFundingPlan(debts, fund, today);
  const zero = BigInt(0);

  return (
    <section aria-labelledby="debt-funding-plan" className="min-w-0 space-y-3 rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
      <h2 id="debt-funding-plan" className="flex items-center gap-2 text-lg font-bold tracking-tight">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-info-subtle text-info"><CalendarRange aria-hidden="true" className="size-4" /></span>
        Cần bù mỗi tháng
      </h2>

      {months.length > 0 ? (
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(13rem,0.75fr)_minmax(0,1.3fr)] lg:gap-6">
          <div className="min-w-0 rounded-2xl bg-info-subtle p-4">
            {regularTopUp > zero ? (
              <>
                <p className="text-sm font-semibold">Nếu góp đều từ tháng này</p>
                <p className="mt-1 wrap-anywhere text-2xl font-bold tabular-nums text-info">{formatMoney(regularTopUp)}<span className="text-xs font-medium text-text-secondary"> / tháng</span></p>
                <p className="mt-1 text-xs leading-relaxed text-text-secondary">Mức tối thiểu để kịp các kỳ đã lên lịch. Có thể dừng góp khi đủ tiền cho phần nợ còn lại.</p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-success">Quỹ đã đủ cho các kỳ đã lên lịch</p>
                <p className="mt-1 text-xs text-text-secondary">Chưa cần bổ sung tiền cho các kỳ bên dưới.</p>
              </>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-text-muted">Nếu dùng quỹ cho các kỳ sớm trước</p>
            <ul className="divide-y divide-border">
              {months.slice(0, VISIBLE_MONTHS).map((row) => <FundingMonth key={row.month} row={row} today={today} />)}
            </ul>
            {months.length > VISIBLE_MONTHS && (
              <details className="group rounded-xl bg-background px-3">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  Xem thêm {months.length - VISIBLE_MONTHS} tháng <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-text-muted group-open:rotate-180" />
                </summary>
                <ul className="divide-y divide-border border-t border-border">
                  {months.slice(VISIBLE_MONTHS).map((row) => <FundingMonth key={row.month} row={row} today={today} />)}
                </ul>
              </details>
            )}
          </div>
        </div>
      ) : <p className="text-sm text-text-secondary">Thêm ngày đến hạn cho khoản nợ để tính số tiền cần bù theo tháng.</p>}

      {undated > zero && <p className="rounded-xl bg-warning-subtle px-3 py-2 text-xs text-text-secondary">
        Còn <strong>{formatMoney(undated)}</strong> dư nợ chưa có ngày đến hạn, sẽ được tính khi bạn thêm ngày.
      </p>}
    </section>
  );
}
