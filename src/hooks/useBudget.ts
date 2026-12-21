'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import { addBudgetFund, archiveBudgetFund, getBudgetFunds, getBudgetSnapshot, getBudgetWeek, getHiddenBudgetWeeks, hideBudgetWeek, saveBudgetAction, saveBudgetWeek, type BudgetAction } from '@/services/budget';
import type { BudgetWeekLimits } from '@/types/budget';

export function useBudget(start: string | null) {
  const { user } = useUser();
  const client = useQueryClient();
  const budgetsKey = ['personal-budget', user?.id];
  const snapshot = useQuery({
    queryKey: [...budgetsKey, start],
    queryFn: () => getBudgetSnapshot(start!),
    enabled: !!user && !!start,
    retry: false,
  });
  const save = useMutation({
    mutationFn: (action: BudgetAction) => {
      if (!user || !start) throw new Error('Chọn kỳ lương trước khi lưu.');
      return saveBudgetAction(start, action);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: budgetsKey }),
  });

  return { snapshot, save };
}

export function useBudgetFunds(enabled = true) {
  const { user } = useUser();
  const client = useQueryClient();
  const queryKey = ['personal-budget-funds', user?.id];
  const funds = useQuery({ queryKey, queryFn: getBudgetFunds, enabled: !!user && enabled, retry: false });
  const addFund = useMutation({
    mutationFn: addBudgetFund,
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
  const archiveFund = useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) => archiveBudgetFund(id, archived),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey }),
      client.invalidateQueries({ queryKey: ['personal-budget', user?.id] }),
    ]),
  });
  return { funds, addFund, archiveFund };
}

export function useBudgetWeek(start: string | null) {
  const { user } = useUser();
  const client = useQueryClient();
  const queryKey = ['personal-budget', user?.id, 'week', start];
  const week = useQuery({
    queryKey,
    queryFn: () => getBudgetWeek(start!),
    enabled: !!user && !!start,
    retry: false,
  });
  const save = useMutation({
    mutationFn: (limits: BudgetWeekLimits) => saveBudgetWeek(start!, limits),
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
  return { week, save };
}

export function useHiddenBudgetWeeks() {
  const { user } = useUser();
  const client = useQueryClient();
  const queryKey = ['personal-budget', user?.id, 'hidden-weeks'];
  const list = useQuery({ queryKey, queryFn: getHiddenBudgetWeeks, enabled: !!user, retry: false });
  const changeVisibility = useMutation({
    mutationFn: ({ start, hidden }: { start: string; hidden: boolean }) => hideBudgetWeek(start, hidden),
    onSuccess: async (_, { start, hidden }) => {
      const weekKey = ['personal-budget', user?.id, 'week', start];
      // Make the restored week eligible to fetch before selecting it in the UI.
      await client.invalidateQueries({ queryKey: weekKey, refetchType: hidden ? 'none' : 'active' });
      client.setQueryData<string[]>(queryKey, (dates = []) => {
        const updated = dates.filter((date) => date !== start);
        return hidden ? [...updated, start].sort().reverse() : updated;
      });
      await client.invalidateQueries({ queryKey });
    },
  });
  return { list, changeVisibility };
}
