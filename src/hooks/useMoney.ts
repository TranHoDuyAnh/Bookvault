'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import {
  deleteMoneyEntry, deleteMoneyTransfer, getMoneyAccounts, getMoneyActivity, getMoneyCategories,
  saveMoneyAccount, saveMoneyCategory, saveMoneyEntry, saveMoneyTransfer,
} from '@/services/money';
import type { MoneyAccountDraft, MoneyCategory, MoneyCategoryDraft, MoneyEntryDraft, MoneyTransferDraft } from '@/types/money';

export function useMoney(month: string | null, today: string | null) {
  const { user, loading } = useUser();
  const userId = user?.id;
  const client = useQueryClient();
  const categoriesKey = ['money-categories', userId];
  const activityKey = ['money-activity', userId];
  const accountsKey = ['money-accounts', userId];

  const requireUser = () => {
    if (!userId) throw new Error('Bạn cần đăng nhập để ghi thu chi.');
    return userId;
  };

  const categories = useQuery({ queryKey: categoriesKey, queryFn: () => getMoneyCategories(requireUser()), enabled: !!userId, retry: false });
  const accounts = useQuery({
    queryKey: [...accountsKey, today],
    queryFn: async () => {
      const rows = await getMoneyAccounts();
      // The overview also catches up due payments before the ledger and plan read them.
      void client.invalidateQueries({ queryKey: activityKey });
      void client.invalidateQueries({ queryKey: ['money-plan', userId] });
      void client.invalidateQueries({ queryKey: categoriesKey });
      return rows;
    },
    enabled: !!userId && !!today, retry: false,
  });
  const activity = useQuery({
    queryKey: [...activityKey, month],
    queryFn: () => getMoneyActivity(requireUser(), month!),
    enabled: !!userId && !!month && accounts.isSuccess, retry: false,
  });

  function refreshAccounts() {
    return client.invalidateQueries({ queryKey: accountsKey });
  }

  const saveEntry = useMutation({
    mutationFn: ({ draft, id }: { draft: MoneyEntryDraft; id: string }) => saveMoneyEntry(requireUser(), draft, id),
    onSuccess: refreshAccounts,
  });
  const removeEntry = useMutation({ mutationFn: (id: string) => deleteMoneyEntry(requireUser(), id), onSuccess: refreshAccounts });
  const saveAccount = useMutation({
    mutationFn: ({ draft, id }: { draft: MoneyAccountDraft; id?: string }) => saveMoneyAccount(requireUser(), draft, id),
    onSuccess: refreshAccounts,
  });
  const saveTransfer = useMutation({
    mutationFn: ({ draft, id }: { draft: MoneyTransferDraft; id: string }) => saveMoneyTransfer(requireUser(), draft, id),
    onSuccess: refreshAccounts,
  });
  const removeTransfer = useMutation({ mutationFn: (id: string) => deleteMoneyTransfer(requireUser(), id), onSuccess: refreshAccounts });
  const saveCategory = useMutation({
    mutationFn: ({ draft, id }: { draft: MoneyCategoryDraft | Pick<MoneyCategory, 'is_archived'>; id?: string }) => saveMoneyCategory(requireUser(), draft, id),
    onSuccess: async (category) => {
      client.setQueryData<MoneyCategory[]>(categoriesKey, (rows = []) =>
        rows.some(({ id }) => id === category.id) ? rows.map((row) => row.id === category.id ? category : row) : [...rows, category],
      );
      await client.invalidateQueries({ queryKey: categoriesKey });
    },
  });

  return { loading, categories, accounts, activity, saveEntry, removeEntry, saveAccount, saveTransfer, removeTransfer, saveCategory };
}
