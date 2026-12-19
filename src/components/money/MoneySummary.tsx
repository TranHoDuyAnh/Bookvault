import { ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react';
import { formatMoney } from '@/lib/money';
import type { MoneyKind } from '@/types/money';

export function MoneySummary({ totals, net, ready }: { totals: Record<MoneyKind, bigint>; net: bigint; ready: boolean }) {
  return (
    <section aria-label="Tổng hợp thu chi" className="overflow-hidden rounded-[1.65rem] border border-[#244552] bg-[linear-gradient(123deg,#112d38,#183e48_65%,#205454)] px-4 py-4 text-white sm:px-6 sm:py-5">
      <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-[1.25fr_1fr_1fr] sm:items-center sm:gap-5">
        <dl className="col-span-2 min-w-0 sm:col-span-1">
          <dt className="flex items-center gap-2 text-xs font-semibold text-[#d4ecea]"><Wallet aria-hidden="true" className="size-4" /> Chênh lệch thu − chi</dt>
          <dd className="mt-1 wrap-anywhere text-[clamp(1.6rem,4vw,2.75rem)] font-bold leading-tight tracking-tight tabular-nums">{ready ? formatMoney(net) : '—'}</dd>
        </dl>
        <dl className="min-w-0 rounded-xl border border-white/20 bg-black/15 p-2.5 sm:p-3.5">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-[#c8f3db]"><ArrowDownLeft aria-hidden="true" className="size-4" /> Tổng thu</dt>
          <dd className="mt-1 wrap-anywhere text-sm font-bold tabular-nums sm:text-lg">{ready ? formatMoney(totals.INCOME) : '—'}</dd>
        </dl>
        <dl className="min-w-0 rounded-xl border border-white/20 bg-black/15 p-2.5 sm:p-3.5">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-[#ffd9be]"><ArrowUpRight aria-hidden="true" className="size-4" /> Tổng chi</dt>
          <dd className="mt-1 wrap-anywhere text-sm font-bold tabular-nums sm:text-lg">{ready ? formatMoney(totals.EXPENSE) : '—'}</dd>
        </dl>
      </div>
    </section>
  );
}
