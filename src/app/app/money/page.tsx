'use client';

import { Suspense, useSyncExternalStore } from 'react';
import { useSearchParams } from 'next/navigation';
import { CreditCard, ListChecks, Wallet } from 'lucide-react';
import { MoneyLedgerTab } from '@/components/money/MoneyLedgerTab';
import { BudgetTab } from '@/components/money/budget/BudgetTab';
import { PersonalDebtTab } from '@/components/money/debt/PersonalDebtTab';
import { cn } from '@/lib/utils';
import { vietnamDateKey } from '@/lib/vietnamCalendar';

const tabs = [
  { id: 'ledger', name: 'Thu chi', Icon: Wallet },
  { id: 'budget', name: 'Ngân sách', Icon: ListChecks },
  { id: 'debt', name: 'Nợ', Icon: CreditCard },
] as const;

function subscribeToDate(update: () => void) {
  const timer = window.setInterval(update, 30_000);
  document.addEventListener('visibilitychange', update);
  return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', update); };
}

type TabId = typeof tabs[number]['id'];

// The open tab lives in the address (?tab=debt) so a reload or a shared link lands on it.
function setActive(tab: TabId) {
  const url = new URL(window.location.href);
  if (tab === 'ledger') url.searchParams.delete('tab');
  else url.searchParams.set('tab', tab);
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
}

export default function MoneyPage() {
  return <Suspense fallback={null}><MoneyTabs /></Suspense>;
}

function MoneyTabs() {
  const today = useSyncExternalStore(subscribeToDate, vietnamDateKey, () => null);
  const requested = useSearchParams().get('tab');
  const active: TabId = tabs.find(({ id }) => id === requested)?.id ?? 'ledger';

  return (
    <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <div className="min-w-0 space-y-1">
          <h1 className="app-page-title">Thu chi</h1>
        </div>
        <div role="tablist" aria-label="Các mục trong Thu chi" className="grid w-full max-w-lg grid-cols-3 gap-1 rounded-2xl border border-border bg-card p-1 sm:w-auto sm:min-w-80">
          {tabs.map(({ id, name: label, Icon }, index) => (
            <button key={id} type="button" id={`money-${id}-tab`} role="tab" aria-selected={active === id} aria-controls={`money-${id}-panel`}
              tabIndex={active === id ? 0 : -1} onClick={() => setActive(id)} onKeyDown={(event) => {
                const { key } = event;
                if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'Home' && key !== 'End') return;
                event.preventDefault();
                const nextIndex = key === 'Home' ? 0 : key === 'End' ? tabs.length - 1
                  : (index + (key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
                const next = tabs[nextIndex].id;
                setActive(next);
                document.getElementById(`money-${next}-tab`)?.focus();
              }}
              className={cn('flex min-h-11 min-w-0 flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-xl px-1.5 py-1.5 text-center text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring sm:gap-x-2 sm:px-3 sm:text-sm',
                active === id ? 'bg-primary text-primary-foreground' : 'text-text-secondary hover:bg-accent')}>
              <Icon aria-hidden="true" className="size-4 shrink-0" /> {label}
            </button>
          ))}
        </div>
      </header>
      <MoneyLedgerTab today={today} active={active === 'ledger'} onActivate={() => setActive('ledger')} />
      <div role="tabpanel" id="money-budget-panel" aria-labelledby="money-budget-tab" hidden={active !== 'budget'}>
        {active === 'budget' && <BudgetTab today={today} />}
      </div>
      <div role="tabpanel" id="money-debt-panel" aria-labelledby="money-debt-tab" hidden={active !== 'debt'}>
        {active === 'debt' && <PersonalDebtTab today={today} />}
      </div>
    </div>
  );
}
