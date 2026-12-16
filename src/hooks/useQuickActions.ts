'use client';

import { useCallback } from 'react';
import { toast } from 'sonner';
import { toISODate } from '@/lib/maintenance';
import {
  useCompleteMaintenanceItem,
  useSnoozeMaintenanceItem,
  useUndoCompleteMaintenance,
  useUpdateMaintenanceItem,
} from './useMaintenance';
import { useLogReadingProgress, useUpdateUserBook } from './useLibrary';
import type { MaintenanceItem, MyLibraryItem } from '@/types/database';

/**
 * One-tap actions shared by the Today page and the command palette.
 * Every action shows a toast with Undo instead of asking for confirmation.
 */
export function useQuickActions() {
  const complete = useCompleteMaintenanceItem();
  const undoComplete = useUndoCompleteMaintenance();
  const snooze = useSnoozeMaintenanceItem();
  const updateItem = useUpdateMaintenanceItem();
  const logProgress = useLogReadingProgress();
  const updateUserBook = useUpdateUserBook();

  const quickComplete = useCallback(
    async (item: MaintenanceItem) => {
      try {
        const { log } = await complete.mutateAsync({
          item,
          doneAt: toISODate(new Date()),
          cost: item.estimated_cost,
          providerName: item.provider_name,
        });
        toast.success(`Đã xong: ${item.title}`, {
          duration: 6000,
          action: {
            label: 'Hoàn tác',
            onClick: () => {
              undoComplete
                .mutateAsync({ before: item, logId: log.id })
                .then(() => toast.success('Đã hoàn tác.'))
                .catch(() => toast.error('Không hoàn tác được.'));
            },
          },
        });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Không thể ghi nhận.');
      }
    },
    [complete, undoComplete]
  );

  const quickSnooze = useCallback(
    async (item: MaintenanceItem, days: number) => {
      try {
        await snooze.mutateAsync({ id: item.id, days });
        toast.success(`Đã hoãn "${item.title}" ${days} ngày`, {
          duration: 6000,
          action: {
            label: 'Hoàn tác',
            onClick: () => {
              updateItem
                .mutateAsync({
                  id: item.id,
                  updates: { snoozed_until: item.snoozed_until },
                })
                .then(() => toast.success('Đã hoàn tác.'))
                .catch(() => toast.error('Không hoàn tác được.'));
            },
          },
        });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Không thể hoãn.');
      }
    },
    [snooze, updateItem]
  );

  const addPages = useCallback(
    async (book: MyLibraryItem, pages: number) => {
      const total = book.total_pages ?? book.page_count ?? null;
      const target = book.current_page + pages;
      try {
        await logProgress.mutateAsync({
          userBookId: book.id,
          currentPage: target,
          totalPages: total,
          currentStatus: book.status,
        });
        const reached = total ? Math.min(target, total) : target;
        toast.success(
          total && reached >= total
            ? `Hoàn thành "${book.title}"`
            : `+${pages} trang · ${book.title} (${reached}${total ? `/${total}` : ''})`,
          {
            duration: 6000,
            action: {
              label: 'Hoàn tác',
              onClick: () => {
                updateUserBook
                  .mutateAsync({
                    userBookId: book.id,
                    updates: {
                      current_page: book.current_page,
                      status: book.status,
                      started_reading_at: book.started_reading_at,
                      finished_reading_at: book.finished_reading_at,
                    },
                  })
                  .then(() => toast.success('Đã hoàn tác.'))
                  .catch(() => toast.error('Không hoàn tác được.'));
              },
            },
          }
        );
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Không thể ghi trang.');
      }
    },
    [logProgress, updateUserBook]
  );

  return { quickComplete, quickSnooze, addPages };
}
