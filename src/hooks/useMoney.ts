'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import { deleteMoneyEntry, getMoneyBalance, getMoneyCategories, getMoneyEntries, saveMoneyCategory, saveMoneyEntry } from '@/services/money';
import type { MoneyCategory, MoneyCategoryDraft, MoneyEntryDraft } from '@/types/money';

export function useMoney(month: string | null, today: string | null) {
  const { user, loading } = useUser();
  const userId = user?.id;
  const client = useQueryClient();
  const categoriesKey = ['money-categories', userId];
  const entriesKey = ['money-entries', userId];
  const balanceKey = ['money-balance', userId];
  const requireUser = () => {
    if (!userId) throw new Error('Bạn cần đăng nhập để ghi thu chi.');
    return userId;
  };

  const categories = useQuery({ queryKey: categoriesKey, queryFn: () => getMoneyCategories(requireUser()), enabled: !!userId, retry: false });
  const entries = useQuery({ queryKey: [...entriesKey, month], queryFn: () => month ? getMoneyEntries(requireUser(), month) : Promise.resolve([]), enabled: !!userId && !!month, retry: false });

  const balance = useQuery({
    queryKey: [...balanceKey, today],
    queryFn: () => getMoneyBalance(requireUser(), today!),
    enabled: !!userId && !!today,
    retry: false,
  });

  function refreshLedger() {
    return Promise.all([
      client.invalidateQueries({ queryKey: entriesKey }),
      client.invalidateQueries({ queryKey: balanceKey }),
      client.invalidateQueries({ queryKey: ['personal-budget', userId] }),
    ]);
  }

  const saveEntry = useMutation({
    mutationFn: ({ draft, id }: { draft: MoneyEntryDraft; id?: string }) => saveMoneyEntry(requireUser(), draft, id),
    onSuccess: refreshLedger,
  });
  const removeEntry = useMutation({
    mutationFn: (id: string) => deleteMoneyEntry(requireUser(), id),
    onSuccess: refreshLedger,
  });
  const saveCategory = useMutation({
    mutationFn: ({ draft, id }: { draft: MoneyCategoryDraft | Pick<MoneyCategory, 'is_archived'>; id?: string }) => saveMoneyCategory(requireUser(), draft, id),
    onSuccess: async (category) => {
      client.setQueryData<MoneyCategory[]>(categoriesKey, (rows = []) =>
        rows.some(({ id }) => id === category.id) ? rows.map((row) => row.id === category.id ? category : row) : [...rows, category],
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: categoriesKey }),
        client.invalidateQueries({ queryKey: ['personal-budget', userId, 'week'] }),
      ]);
    },
  });

  return { loading, categories, entries, balance, saveEntry, removeEntry, saveCategory };
}
