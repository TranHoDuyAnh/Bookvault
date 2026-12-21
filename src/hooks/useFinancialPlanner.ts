'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import { getFinancialPlan, saveFinancialPlan, type FinancialPlanAction } from '@/services/financialPlanner';

export function useFinancialPlanner() {
  const { user } = useUser();
  const userId = user?.id;
  const client = useQueryClient();
  const queryKey = ['money-plan', userId];
  const planner = useQuery({ queryKey, queryFn: getFinancialPlan, enabled: !!userId, retry: false });
  const save = useMutation({
    mutationFn: (action: FinancialPlanAction) => {
      if (!userId) throw new Error('Bạn cần đăng nhập.');
      return saveFinancialPlan(userId, action);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['money-accounts', userId] }),
  });
  return { planner, save };
}
