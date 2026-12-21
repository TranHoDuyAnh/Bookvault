'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import { getBudgetSnapshot, saveBudgetAction, type BudgetAction } from '@/services/budget';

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
