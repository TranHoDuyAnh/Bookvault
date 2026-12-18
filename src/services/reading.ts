import { createClient } from '@/lib/supabase/client';
import { readingDate } from '@/lib/library';
import type { BookStatus, UserBook } from '@/types/database';

export async function updateBookProgress({
  userBookId,
  currentPage,
  totalPages,
  currentStatus,
  markFinished = false,
  expectedUpdatedAt,
}: {
  userBookId: string;
  currentPage: number;
  totalPages?: number | null;
  currentStatus?: BookStatus;
  markFinished?: boolean;
  expectedUpdatedAt?: string;
}): Promise<string> {
  const supabase = createClient();

  const clampedPage = totalPages ? Math.min(currentPage, totalPages) : currentPage;
  const isFinished = markFinished || (totalPages ? clampedPage >= totalPages : false);
  const today = readingDate();
  const updates: Partial<UserBook> = {
    current_page: Math.max(0, markFinished && totalPages ? totalPages : clampedPage),
  };

  if (isFinished && currentStatus !== 'READ') {
    updates.status = 'READ';
    updates.finished_reading_at = today;
  } else if (!isFinished && (currentStatus === 'OWNED' || currentStatus === 'WISHLIST')) {
    updates.status = 'READING';
    updates.started_reading_at = today;
  }

  let query = supabase.from('user_books').update(updates).eq('id', userBookId);
  if (expectedUpdatedAt) query = query.eq('updated_at', expectedUpdatedAt);
  const { data, error } = await query.select('updated_at').maybeSingle();

  if (error) throw new Error(`Cập nhật tiến độ thất bại: ${error.message}`);
  if (!data) throw new Error('Tiến độ đã thay đổi. Kiểm tra số trang rồi thử lại.');
  return data.updated_at;
}
