'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DebtTiming } from '@/lib/debtFundingPlan';
import { useUser } from '@/hooks/useUser';
import { getPersonalDebt, getPersonalDebtTiming, savePersonalDebt, savePersonalDebtTiming } from '@/services/personalDebt';

export function usePersonalDebt() {
  const { user } = useUser();
  const client = useQueryClient();
  const queryKey = ['personal-debt', user?.id];
  const snapshot = useQuery({ queryKey, queryFn: getPersonalDebt, enabled: !!user, retry: false });
  const save = useMutation({
    mutationFn: savePersonalDebt,
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });

  const timingKey = ['personal-debt-timing', user?.id];
  const timing = useQuery({ queryKey: timingKey, queryFn: () => getPersonalDebtTiming(user!.id), enabled: !!user, retry: false });
  const saveTiming = useMutation({
    mutationFn: (value: DebtTiming) => {
      if (!user) throw new Error('Bạn cần đăng nhập.');
      return savePersonalDebtTiming(user.id, value);
    },
    onSuccess: (_, value) => client.setQueryData(timingKey, value),
  });

  return { snapshot, save, timing, saveTiming };
}
