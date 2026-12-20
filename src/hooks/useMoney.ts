'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import { deleteMoneyEntry, getMoneyCategories, getMoneyEntries, saveMoneyCategory, saveMoneyEntry } from '@/services/money';
import type { MoneyCategory, MoneyCategoryDraft, MoneyEntryDraft } from '@/types/money';

export function useMoney(month: string | null) {
  const { user, loading } = useUser();
  const userId = user?.id;
  const client = useQueryClient();
  const categoriesKey = ['money-categories', userId];
  const entriesKey = ['money-entries', userId];
  const requireUser = () => {
    if (!userId) throw new Error('Bạn cần đăng nhập để ghi thu chi.');
    return userId;
  };

  const categories = useQuery({ queryKey: categoriesKey, queryFn: () => getMoneyCategories(requireUser()), enabled: !!userId, retry: false });
  const entries = useQuery({ queryKey: [...entriesKey, month], queryFn: () => month ? getMoneyEntries(requireUser(), month) : Promise.resolve([]), enabled: !!userId && !!month, retry: false });

  const saveEntry = useMutation({
    mutationFn: ({ draft, id }: { draft: MoneyEntryDraft; id?: string }) => saveMoneyEntry(requireUser(), draft, id),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: entriesKey }),
      client.invalidateQueries({ queryKey: ['money-plan', userId] }),
      client.invalidateQueries({ queryKey: ['money-cash', userId] }),
      client.invalidateQueries({ queryKey: ['money-linkable', userId] }),
    ]),
  });
  const removeEntry = useMutation({
    mutationFn: (id: string) => deleteMoneyEntry(requireUser(), id),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: entriesKey }),
      client.invalidateQueries({ queryKey: ['money-plan', userId] }),
      client.invalidateQueries({ queryKey: ['money-cash', userId] }),
      client.invalidateQueries({ queryKey: ['money-linkable', userId] }),
    ]),
  });
  const saveCategory = useMutation({
    mutationFn: ({ draft, id }: { draft: MoneyCategoryDraft | Pick<MoneyCategory, 'is_archived'>; id?: string }) => saveMoneyCategory(requireUser(), draft, id),
    onSuccess: async (category) => {
      client.setQueryData<MoneyCategory[]>(categoriesKey, (rows = []) =>
        rows.some(({ id }) => id === category.id) ? rows.map((row) => row.id === category.id ? category : row) : [...rows, category],
      );
      await client.invalidateQueries({ queryKey: categoriesKey });
    },
  });

  return { loading, categories, entries, saveEntry, removeEntry, saveCategory };
}
