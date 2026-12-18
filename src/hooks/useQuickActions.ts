'use client';

import { useCallback } from 'react';
import { toast } from 'sonner';
import { toISODate } from '@/lib/maintenance';
import { workDateLabel } from '@/lib/maintenanceWorkspace';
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
    async (item: MaintenanceItem, doneAt = toISODate(new Date())) => {
      try {
        const { log, updatedItem } = await complete.mutateAsync({
          item,
          doneAt,
          cost: item.estimated_cost,
          providerName: item.provider_name,
        });
        toast.success(`Đã xong: ${item.title}`, {
          description: `Hạn kế tiếp ${workDateLabel(updatedItem.next_due_at)}`,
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
    async (item: MaintenanceItem, days: number, fromDate?: string) => {
      try {
        const updated = await snooze.mutateAsync({ id: item.id, days, fromDate });
        toast.success(updated.snoozed_until ? `Nhắc lại vào ${workDateLabel(updated.snoozed_until)}` : 'Đã hoãn việc.', {
          duration: 6000,
          action: {
            label: 'Hoàn tác',
            onClick: () => {
              updateItem
                .mutateAsync({
                  id: item.id,
                  updates: { snoozed_until: item.snoozed_until },
                  expectedUpdatedAt: updated.updated_at,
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
        const savedAt = await logProgress.mutateAsync({
          userBookId: book.id,
          currentPage: target,
          totalPages: total,
          currentStatus: book.status,
          expectedUpdatedAt: book.updated_at,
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
                    expectedUpdatedAt: savedAt,
                    updates: {
                      current_page: book.current_page,
                      status: book.status,
                      started_reading_at: book.started_reading_at,
                      finished_reading_at: book.finished_reading_at,
                    },
                  })
                  .then(() => toast.success('Đã hoàn tác.'))
                  .catch(() => toast.error('Không hoàn tác được. Có thể tiến độ đã thay đổi.'));
              },
            },
          }
        );
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Không thể ghi trang.');
        return false;
      }
      return true;
    },
    [logProgress, updateUserBook]
  );

  return { quickComplete, quickSnooze, addPages };
}
