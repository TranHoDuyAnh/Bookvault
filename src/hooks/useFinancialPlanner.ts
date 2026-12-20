'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import { getFinancialPlan, saveFinancialPlan, type FinancialPlanAction } from '@/services/financialPlanner';

export function useFinancialPlanner(month: string) {
  const { user } = useUser();
  const userId = user?.id;
  const client = useQueryClient();
  const planner = useQuery({
    queryKey: ['money-plan', userId, month], queryFn: () => getFinancialPlan(month), enabled: !!userId, retry: false,
  });
  const save = useMutation({
    mutationFn: (action: FinancialPlanAction) => {
      if (!userId) throw new Error('Bạn cần đăng nhập.');
      return saveFinancialPlan(userId, action);
    },
    onSettled: async (_, __, action) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['money-plan', userId] }),
        client.invalidateQueries({ queryKey: ['money-cash', userId] }),
        ...(['salary', 'payment', 'undo-payment'].includes(action.type)
          ? [
            client.invalidateQueries({ queryKey: ['money-entries', userId] }),
            client.invalidateQueries({ queryKey: ['money-linkable', userId] }),
          ] : []),
      ]);
    },
  });
  return { planner, save };
}
