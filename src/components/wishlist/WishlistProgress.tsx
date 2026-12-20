import { formatMoney } from '@/lib/money';
import { wishlistSavings } from '@/lib/wishlist';
import type { WishlistItem } from '@/types/wishlist';

export function WishlistProgress({ item, always = false }: { item: WishlistItem; always?: boolean }) {
  const { goal, remaining } = wishlistSavings(item);
  if (goal === null && item.saved_amount === 0 && !always) return null;
  return (
    <div className="grid max-w-lg gap-1.5 text-xs text-text-secondary">
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 tabular-nums">
        <span>Đã để dành <strong className="text-foreground">{formatMoney(item.saved_amount)}</strong>{goal !== null && ` / ${formatMoney(goal)}`}</span>
        {remaining !== null && (
          <span className={remaining === 0 ? 'font-semibold text-success' : 'text-text-muted'}>
            {remaining === 0 ? 'Đã đủ mục tiêu' : `Còn thiếu ${formatMoney(remaining)}`}
          </span>
        )}
      </div>
      {goal !== null && (
        <progress aria-label="Tiến độ để dành" value={Math.min(item.saved_amount, goal)} max={goal}
          className="h-1.5 w-full overflow-hidden rounded-full bg-secondary [color:var(--primary)] [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-secondary [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary" />
      )}
    </div>
  );
}
