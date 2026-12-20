import { CalendarDays, ChevronRight, Hourglass } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatMoney } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import { WISHLIST_PRIORITIES, wishlistReviewLabel } from '@/lib/wishlist';
import type { WishlistItem } from '@/types/wishlist';
import { WishlistImage } from './WishlistImage';
import { WishlistProgress } from './WishlistProgress';

export function WishlistCard({ item, today, onOpen }: { item: WishlistItem; today: string; onOpen: () => void }) {
  const review = item.status === 'WATCHING' ? item.review_on : null;
  return (
    <li>
      <article className="group relative grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl border border-border bg-card p-3 hover:bg-secondary/35 sm:gap-4 sm:p-4">
        <WishlistImage url={item.image_url} className="size-16 sm:size-22" />
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pr-5">
            <h3 className="wrap-break-word text-sm font-bold leading-tight sm:text-base">
              <button type="button" onClick={onOpen}
                className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-2 focus-visible:outline-ring">
                {item.title}
              </button>
            </h3>
            <Badge variant={item.priority === 'NEED_SOON' ? 'warning' : 'secondary'}>{WISHLIST_PRIORITIES[item.priority]}</Badge>
          </div>
          {item.target_price !== null && (
            <p className="text-xs text-text-secondary">Giá mục tiêu <strong className="tabular-nums text-foreground">{formatMoney(item.target_price)}</strong></p>
          )}
          <WishlistProgress item={item} />
          {(item.purchase_date || review) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
              {item.purchase_date && (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays aria-hidden="true" className="size-3.5 shrink-0" /> Dự kiến mua <time dateTime={item.purchase_date}>{calendarDateLabel(item.purchase_date)}</time>
                </span>
              )}
              {review && (
                <span className={`inline-flex items-center gap-1 ${review <= today ? 'font-semibold text-warning' : ''}`}>
                  <Hourglass aria-hidden="true" className="size-3.5 shrink-0" /> {wishlistReviewLabel(review, today)}
                </span>
              )}
            </div>
          )}
        </div>
        <ChevronRight aria-hidden="true" className="pointer-events-none absolute right-3 top-3.5 size-4 text-text-muted sm:right-4 sm:top-4" />
      </article>
    </li>
  );
}
