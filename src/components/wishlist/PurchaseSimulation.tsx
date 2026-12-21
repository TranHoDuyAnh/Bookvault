'use client';

import { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { ErrorState } from '@/components/common/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { usePurchaseSimulation } from '@/hooks/usePurchaseSimulation';
import { shiftCashDay } from '@/lib/financialCashflow';
import { formatMoney, isMoneyDate, parseMoneyAmount } from '@/lib/money';
import { BASE_CASH_DAYS, comparePurchasePlans, MAX_SIMULATION_DAYS } from '@/lib/purchaseSimulation';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import type { FinancialPlanSnapshot } from '@/types/financialPlanner';
import type { MoneyEntry } from '@/types/money';
import type { WishlistItem } from '@/types/wishlist';

const EMPTY_ENTRIES: MoneyEntry[] = [];
const ZERO = BigInt(0);
const DEBT_SOURCE = 'debt-budget';
const monthLabel = (month: string) => `tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`;

type SimulationResult = ReturnType<typeof comparePurchasePlans>;
type Scenario = SimulationResult['now'];

function ScenarioCard({ title, date, result, horizon }: {
  title: string; date?: string; result: Scenario; horizon: string;
}) {
  const debt = result.debt;
  let goal = 'Chưa đủ dữ liệu';
  if (debt.status === 'empty') goal = 'Chưa có khoản nợ';
  if (debt.status === 'settled') goal = 'Đã hết dư nợ';
  if (debt.status === 'past') goal = 'Đã qua hạn mục tiêu';
  if (debt.status === 'projected' && debt.remainingAtGoal !== null) {
    goal = debt.remainingAtGoal > ZERO ? `Còn ${formatMoney(debt.remainingAtGoal)}` : 'Dự kiến kịp';
  }
  return (
    <article className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3">
      <header className="space-y-1">
        <h3 className="text-sm font-bold">{title}</h3>
        {date && <time dateTime={date} className="text-xs tabular-nums text-text-muted">{calendarDateLabel(date)}</time>}
      </header>
      <dl className="space-y-2 text-sm">
        <div>
          <dt className="text-xs text-text-muted">Thiếu tiền lần đầu</dt>
          <dd className={result.firstShortage ? 'font-semibold tabular-nums text-destructive' : 'font-medium'}>
            {result.firstShortage
              ? <>{calendarDateLabel(result.firstShortage.day)}{result.firstShortage.balance !== null && <span className="block text-xs">Thiếu {formatMoney(-result.firstShortage.balance)}</span>}</>
              : result.openingKnown ? 'Chưa thấy thiếu hụt' : 'Chưa có số dư đầu ngày'}
          </dd>
        </div>
        {result.lowest?.balance != null && <div>
          <dt className="text-xs text-text-muted">Số dư thấp nhất</dt>
          <dd className="font-medium tabular-nums">{formatMoney(result.lowest.balance)}</dd>
        </div>}
        <div className="border-t border-border pt-2">
          <dt className="text-xs text-text-muted">Tại hạn mục tiêu</dt>
          <dd className="font-semibold">{goal}</dd>
        </div>
        {debt.status === 'projected' && (
          <div>
            <dt className="text-xs text-text-muted">Dự kiến hết nợ</dt>
            <dd className="tabular-nums">{debt.payoffOn ? calendarDateLabel(debt.payoffOn) : `Sau ${calendarDateLabel(horizon)}`}</dd>
          </div>
        )}
      </dl>
    </article>
  );
}

function FundShare({ month, snapshot, fundId, amount }: {
  month: string; snapshot?: FinancialPlanSnapshot; fundId: string; amount: number;
}) {
  if (!snapshot) return <p className="text-xs text-text-muted">Chưa tải được phân bổ {monthLabel(month)}.</p>;
  const allocations = snapshot.allocations.filter((entry) => entry.fund_id === fundId);
  if (!allocations.length) return <p className="text-xs text-text-muted">{monthLabel(month)} chưa có khoản phân bổ cho quỹ này.</p>;
  const total = allocations.reduce((sum, line) => sum + BigInt(line.amount), ZERO);
  const delta = total - BigInt(amount);
  return <p className="text-xs text-text-secondary">Đã chia {monthLabel(month)} <strong>{formatMoney(total)}</strong>
    {delta < ZERO ? ` · Giá mua vượt phần đã chia ${formatMoney(-delta)}` : ` · Chênh lệch sau mua ${formatMoney(delta)}`}
  </p>;
}

export function PurchaseSimulation({ item, today, onClose }: { item: WishlistItem; today: string; onClose: () => void }) {
  const maxOn = shiftCashDay(today, MAX_SIMULATION_DAYS - 1);
  const [price, setPrice] = useState(item.target_price?.toString() ?? '');
  const [laterOn, setLaterOn] = useState(item.purchase_date && item.purchase_date > today && item.purchase_date <= maxOn
    ? item.purchase_date : shiftCashDay(today, 30));
  const [fundId, setFundId] = useState('');
  const [fromDebtBudget, setFromDebtBudget] = useState(false);
  const validDate = isMoneyDate(laterOn) && laterOn > today && laterOn <= maxOn;
  const state = usePurchaseSimulation(today, validDate ? laterOn : shiftCashDay(today, 30));
  const { plan, cash, tail, laterPlan, days, origin, currentMonth, laterMonth } = state;
  const amount = parseMoneyAmount(price);
  const ready = !!cash.data && !!plan.data && (days <= BASE_CASH_DAYS || !!tail.data);
  const result = useMemo(() => {
    if (!ready || !plan.data || !cash.data || amount === null || !validDate || laterOn <= origin) return null;
    const laterEntries = days > BASE_CASH_DAYS ? tail.data ?? EMPTY_ENTRIES : EMPTY_ENTRIES;
    return comparePurchasePlans({ cash: cash.data, plan: plan.data, laterEntries, days }, amount, laterOn, fromDebtBudget);
  }, [ready, plan.data, cash.data, amount, validDate, laterOn, origin, days, tail.data, fromDebtBudget]);

  const error = plan.error ?? cash.error ?? (days > BASE_CASH_DAYS ? tail.error : null);

  return (
    <Modal isOpen title="Mô phỏng mua món" description={item.title} onClose={onClose} maxWidth="3xl">
      <div className="space-y-4">
        <Badge variant="outline">Chỉ mô phỏng</Badge>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input label="Giá thử (₫)" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Ví dụ 2.500.000"
            inputMode="numeric" maxLength={18} error={price.trim() && amount === null ? 'Nhập giá bằng số nguyên đồng.' : undefined} />
          <Input label="Dời mua đến ngày" type="date" value={laterOn} min={shiftCashDay(today, 1)} max={maxOn}
            onChange={(event) => setLaterOn(event.target.value)} error={!validDate ? 'Chọn ngày sau hôm nay trong vòng một năm.' : undefined} />
          <Select label="Quỹ dùng để mua" value={fundId} onChange={(event) => { setFundId(event.target.value); setFromDebtBudget(event.target.value === DEBT_SOURCE); }}>
            <option value="">Tiền khả dụng</option>
            <option value={DEBT_SOURCE}>Phần dành trả nợ</option>
            {plan.data?.funds.map((fund) => <option key={fund.id} value={fund.id}>{fund.name}</option>)}
          </Select>
        </div>
        {fundId !== DEBT_SOURCE && <label className="flex items-start gap-2 text-sm text-text-secondary">
          <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={fromDebtBudget}
            onChange={(event) => setFromDebtBudget(event.target.checked)} />
          Giữ trước tiền mua từ ngân sách trả nợ của tháng mua
        </label>}
        {fundId && fundId !== DEBT_SOURCE && amount !== null && (
          <div className="space-y-1 rounded-lg bg-secondary p-2.5">
            <FundShare month={currentMonth} snapshot={plan.data} fundId={fundId} amount={amount} />
            {laterMonth !== currentMonth && <FundShare month={laterMonth} snapshot={laterPlan.data} fundId={fundId} amount={amount} />}
            <p className="text-xs text-text-muted">Số quỹ là phần lương đã chia, dùng để so sánh với giá mua. Dự báo số dư dùng tiền thực tế trong kế hoạch.</p>
          </div>
        )}

        {error ? <ErrorState title="Không tải được kế hoạch để mô phỏng" description={error.message} onRetry={() => {
          void plan.refetch();
          void cash.refetch();
          if (days > BASE_CASH_DAYS && cash.data) void tail.refetch();
        }} /> : !ready ? <Skeleton className="h-36 rounded-xl" /> : (
          <>
            {cash.data?.opening_today === null && (
              <p className="rounded-lg bg-secondary p-3 text-sm text-text-secondary">
                Nhập số dư đầu ngày trong mục Ngân sách và dòng tiền để xem ngày thiếu tiền và tác động đến lịch trả nợ.{' '}
                <Link className="inline-flex items-center gap-1 font-semibold text-primary hover:underline" href="/app/money">
                  Mở Tiền cá nhân <ExternalLink aria-hidden="true" className="size-3.5" />
                </Link>
              </p>
            )}
            {result && (
              <>
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold">Mục tiêu thoát nợ {calendarDateLabel(result.targetOn)}</h2>
                  <p className="text-xs text-text-muted">Dự báo đến {calendarDateLabel(result.endOn)} theo số dư cuối ngày.</p>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-3" aria-live="polite">
                  <ScenarioCard title="Chưa mua" result={result.baseline} horizon={result.endOn} />
                  <ScenarioCard title="Mua hôm nay" date={origin} result={result.now} horizon={result.endOn} />
                  <ScenarioCard title="Dời ngày mua" date={laterOn} result={result.later} horizon={result.endOn} />
                </div>
                <p className="text-xs leading-relaxed text-text-muted">Ngày thiếu tiền giả định vẫn trả nợ theo lịch. Dự báo hết nợ giả định trả trong số tiền còn lại, ưu tiên mức tối thiểu đến hạn trong ngày. Phần chưa trả tiếp tục được tính vào dư nợ.</p>
                {fromDebtBudget && <p className="text-xs leading-relaxed text-text-muted">Giá mua làm giảm phần dành trả nợ của tháng mua. Khi chưa đặt ngân sách tháng, mô phỏng dùng tổng tiền trả theo lịch của tháng đó.</p>}
                {result.hasUnknownFees && <p className="text-xs text-warning">Một số khoản nợ chưa rõ lãi/phí. Dòng tiền dự trù mức tối thiểu, còn ngày hết nợ chưa thể ước tính.</p>}
              </>
            )}
          </>
        )}
        <div className="flex justify-end border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={onClose}>Quay lại món</Button>
        </div>
      </div>
    </Modal>
  );
}
