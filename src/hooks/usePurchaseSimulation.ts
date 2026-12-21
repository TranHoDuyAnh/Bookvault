'use client';

import { useQuery } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import { shiftCashDay } from '@/lib/financialCashflow';
import { DEFAULT_FINANCIAL_PLAN } from '@/lib/financialPlanner';
import { BASE_CASH_DAYS, MAX_SIMULATION_DAYS, simulationDays } from '@/lib/purchaseSimulation';
import { getFinancialCashflow } from '@/services/financialCashflow';
import { getFinancialPlan } from '@/services/financialPlanner';
import { getMoneyEntriesInRange } from '@/services/money';

export function usePurchaseSimulation(today: string, chosenDate: string) {
  const { user } = useUser();
  const userId = user?.id;
  const currentMonth = today.slice(0, 7);
  const plan = useQuery({
    queryKey: ['money-plan', userId, currentMonth], queryFn: () => getFinancialPlan(currentMonth),
    enabled: !!userId, retry: false,
  });
  const cash = useQuery({
    queryKey: ['money-cash', userId, today, today, BASE_CASH_DAYS], queryFn: () => getFinancialCashflow(today, BASE_CASH_DAYS),
    enabled: !!userId, retry: false,
  });
  const origin = cash.data?.today ?? today;
  const date = chosenDate < origin ? origin : chosenDate;
  const target = plan.data?.settings?.target_on ?? DEFAULT_FINANCIAL_PLAN.target_on;
  const days = simulationDays(origin, date, target);
  // Fetch the fixed tail once. Editing the purchase date should only recompute locally.
  const tailStart = shiftCashDay(origin, BASE_CASH_DAYS);
  const tailEnd = shiftCashDay(origin, MAX_SIMULATION_DAYS - 1);
  const tail = useQuery({
    queryKey: ['money-entries', userId, 'simulation', tailStart, tailEnd],
    queryFn: () => userId ? getMoneyEntriesInRange(userId, tailStart, tailEnd) : Promise.resolve([]),
    enabled: !!userId && !!cash.data && days > BASE_CASH_DAYS, retry: false,
  });
  const laterMonth = date.slice(0, 7);
  const laterPlan = useQuery({
    queryKey: ['money-plan', userId, laterMonth], queryFn: () => getFinancialPlan(laterMonth),
    enabled: !!userId && laterMonth !== currentMonth, retry: false,
  });

  return { plan, cash, tail, laterPlan, origin, days, currentMonth, laterMonth };
}
