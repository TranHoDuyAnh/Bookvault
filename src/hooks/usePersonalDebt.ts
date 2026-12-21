'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import { getPersonalDebt, savePersonalDebt } from '@/services/personalDebt';

export function usePersonalDebt() {
  const { user } = useUser();
  const client = useQueryClient();
  const queryKey = ['personal-debt', user?.id];
  const snapshot = useQuery({ queryKey, queryFn: getPersonalDebt, enabled: !!user, retry: false });
  const save = useMutation({
    mutationFn: savePersonalDebt,
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });

  return { snapshot, save };
}
