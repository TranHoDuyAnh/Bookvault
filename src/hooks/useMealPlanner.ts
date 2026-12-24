'use client';

import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { GroceryCheck, MealRecipe } from '@/lib/mealPlanner';
import { getMealPlan, setGroceryCheck, type MealPlanData } from '@/services/mealPlanner';

interface CheckChange {
  check: GroceryCheck;
  bought: boolean;
}

export function useMealPlanner(userId: string | undefined, monday: string, sunday: string) {
  const client = useQueryClient();
  const queryKey = ['meal-plan', userId, monday];
  const mutationKey = ['grocery-check', userId, monday];
  const plan = useQuery({
    queryKey,
    queryFn: () => getMealPlan(userId!, monday, sunday),
    enabled: !!userId,
    retry: false,
    refetchOnWindowFocus: 'always',
    refetchOnMount: 'always',
  });

  function updateCheck(key: string, next?: GroceryCheck) {
    client.setQueryData<MealPlanData>(queryKey, (previous) => {
      if (!previous) return previous;
      const checks = previous.checks.filter((check) => check.item_key !== key);
      if (next) checks.push(next);
      return { ...previous, checks };
    });
  }

  const change = useMutation({
    mutationFn: (action: () => Promise<MealRecipe | void>) => action(),
    onSuccess: () => client.invalidateQueries({ queryKey: ['meal-plan', userId] }),
    onError: (error) => toast.error(error.message),
  });

  const toggle = useMutation({
    mutationKey,
    mutationFn: ({ check, bought }: CheckChange) => setGroceryCheck(userId!, monday, check, bought),
    onMutate: async ({ check, bought }) => {
      await client.cancelQueries({ queryKey });
      const previous = client.getQueryData<MealPlanData>(queryKey)?.checks.find((item) => item.item_key === check.item_key);
      updateCheck(check.item_key, bought ? check : undefined);
      return previous;
    },
    onError: (error, { check }, previous) => {
      updateCheck(check.item_key, previous);
      toast.error(error.message);
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey }) === 1) void client.invalidateQueries({ queryKey });
    },
  });

  const pendingChecks = useMutationState({
    filters: { mutationKey, exact: true, status: 'pending' },
    select: (mutation) => {
      const variables = mutation.state.variables;
      return typeof variables === 'object' && variables !== null && 'check' in variables
        ? (variables as CheckChange).check.item_key
        : undefined;
    },
  });

  return { plan, change, toggle, pendingChecks };
}
