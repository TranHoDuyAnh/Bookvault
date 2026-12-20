import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { WishlistItem, WishlistPriority, WishlistStatus } from '../types/wishlist.ts';

export const WISHLIST_PRIORITIES = {
  NEED_SOON: 'Cần sớm',
  USEFUL: 'Có ích',
  NICE_TO_HAVE: 'Thích thì mua',
} satisfies Record<WishlistPriority, string>;

export const WISHLIST_STATUSES = {
  WATCHING: 'Đang theo dõi',
  PURCHASED: 'Đã mua',
  DISMISSED: 'Đã bỏ qua',
} satisfies Record<WishlistStatus, string>;

const priorityRank: Record<WishlistPriority, number> = { NEED_SOON: 0, USEFUL: 1, NICE_TO_HAVE: 2 };

export function compareWishlistItems(a: WishlistItem, b: WishlistItem) {
  if (a.status === 'WATCHING' && b.status !== 'WATCHING') return -1;
  if (b.status === 'WATCHING' && a.status !== 'WATCHING') return 1;
  if (a.status !== 'WATCHING' && b.status !== 'WATCHING') return b.updated_at.localeCompare(a.updated_at);
  const priority = priorityRank[a.priority] - priorityRank[b.priority];
  if (priority) return priority;
  if (a.purchase_date !== b.purchase_date) {
    if (a.purchase_date === null) return 1;
    if (b.purchase_date === null) return -1;
    return a.purchase_date.localeCompare(b.purchase_date);
  }
  return b.created_at.localeCompare(a.created_at);
}

export function wishlistSavings({ target_price, savings_goal, saved_amount }: Pick<WishlistItem, 'target_price' | 'savings_goal' | 'saved_amount'>) {
  const goal = savings_goal ?? target_price;
  return {
    goal,
    remaining: goal === null ? null : Math.max(0, goal - saved_amount),
  };
}

export function wishlistReviewDate(today: string, days: number) {
  return format(addDays(parseISO(today), days), 'yyyy-MM-dd');
}

export function wishlistReviewLabel(reviewOn: string, today: string) {
  const days = differenceInCalendarDays(parseISO(reviewOn), parseISO(today));
  return days > 0 ? `Cân nhắc còn ${days} ngày` : 'Đến lúc xem lại';
}

export function wishlistHttpsUrl(input: string): string | null {
  const value = input.trim();
  if (!/^https:\/\//i.test(value) || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return url.username || url.password || url.href.length > 2048 ? null : url.href;
  } catch {
    return null;
  }
}
