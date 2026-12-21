'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import { getMoneyCategories } from '@/services/money';
import { addBudgetFund, getBudgetFunds, getBudgetSnapshot, getBudgetWeek, saveBudgetAction, type BudgetAction } from '@/services/budget';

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
  return { funds, addFund };
}

export function useBudgetWeek(start: string) {
  const { user } = useUser();
  const client = useQueryClient();

  return useQuery({
    queryKey: ['personal-budget', user?.id, 'week', start],
    queryFn: async () => {
      if (!user) throw new Error('Bạn cần đăng nhập.');
      const categoriesKey = ['money-categories', user.id];
      // Reuse the ledger's category initialization before adding the weekly categories in SQL.
      await client.ensureQueryData({ queryKey: categoriesKey, queryFn: () => getMoneyCategories(user.id) });
      const week = await getBudgetWeek(start);
      if (week.categories_changed) void client.invalidateQueries({ queryKey: categoriesKey });
      return week;
    },
    enabled: !!user,
    retry: false,
  });
}
