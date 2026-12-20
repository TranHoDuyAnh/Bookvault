'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import { getFinancialCashflow, getScheduleLinkable, saveFinancialCashflow, type CashflowAction } from '@/services/financialCashflow';
import type { CashKind } from '@/types/financialCashflow';

export function useFinancialCashflow(budgetOn: string, days: number, today: string) {
  const { user } = useUser();
  const userId = user?.id;
  const client = useQueryClient();
  const cashflow = useQuery({
    queryKey: ['money-cash', userId, today, budgetOn, days], queryFn: () => getFinancialCashflow(budgetOn, days), enabled: !!userId, retry: false,
  });
  const save = useMutation({
    mutationFn: (action: CashflowAction) => {
      if (!userId) throw new Error('Bạn cần đăng nhập.');
      return saveFinancialCashflow(userId, action);
    },
    onSettled: (_, __, action) => Promise.all([
      client.invalidateQueries({ queryKey: ['money-cash', userId] }),
      ...(action.type === 'resolve' ? [
        client.invalidateQueries({ queryKey: ['money-entries', userId] }),
        client.invalidateQueries({ queryKey: ['money-linkable', userId] }),
        client.invalidateQueries({ queryKey: ['money-plan', userId] }),
      ] : []),
    ]),
  });
  return { cashflow, save };
}

export function useScheduleLinkable(day: string, kind: CashKind, enabled: boolean) {
  const { user } = useUser();
  return useQuery({
    queryKey: ['money-linkable', user?.id, day, kind], queryFn: () => getScheduleLinkable(day, kind),
    enabled: !!user && !!day && enabled, retry: false,
  });
}
