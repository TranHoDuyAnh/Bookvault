import { cn } from '@/lib/utils';

export function ReadingMeter({ percent, className }: { percent: number; className?: string }) {
  return (
    <div role="progressbar" aria-label="Tiến độ đọc" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
      className={cn('h-2.5 overflow-hidden rounded-full bg-[#e8d9c5] dark:bg-[#534035]', className)}>
      <div className="h-full rounded-full bg-[#926248] motion-safe:transition-[width] dark:bg-[#efc18e]" style={{ width: `${percent}%` }} />
    </div>
  );
}
