import { cn } from '@/lib/utils';

export function MoneyProgress({ value, limit, label, tone = 'primary', className }: {
  value: bigint;
  limit: bigint;
  label: string;
  tone?: 'primary' | 'warning' | 'lime';
  className?: string;
}) {
  if (limit <= BigInt(0)) return null;
  const percent = value >= limit ? 100 : value <= BigInt(0) ? 0 : Number(value * BigInt(10000) / limit) / 100;

  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(percent)}
      className={cn('h-1.5 overflow-hidden rounded-full', tone === 'lime' ? 'bg-white/20' : 'bg-secondary', className)}>
      <div className={cn('h-full rounded-full', tone === 'lime' ? 'bg-[#b7fc54]' : tone === 'warning' ? 'bg-warning' : 'bg-primary')}
        style={{ width: `${percent}%` }} />
    </div>
  );
}
