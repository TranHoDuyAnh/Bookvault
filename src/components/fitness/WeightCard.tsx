'use client';

import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useBodyMetrics, useUpsertBodyMetric } from '@/hooks/useFitness';
import { movingAverage } from '@/lib/fitness';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';

function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function WeightChart({ raw, trend }: { raw: { date: string; value: number }[]; trend: { date: string; value: number }[] }) {
  const W = 320;
  const H = 96;
  const PAD = 8;

  const values = [...raw, ...trend].map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(0.5, max - min);

  const first = raw[0].date;
  const last = raw[raw.length - 1].date;
  const t0 = Date.parse(first);
  const t1 = Date.parse(last);
  const range = Math.max(1, t1 - t0);

  const x = (date: string) => PAD + ((Date.parse(date) - t0) / range) * (W - PAD * 2);
  const y = (v: number) => H - PAD - ((v - min) / span) * (H - PAD * 2);

  const line = trend.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-24 w-full"
      role="img"
      aria-label={`Biểu đồ cân nặng từ ${min.toFixed(1)} đến ${max.toFixed(1)} kg`}
    >
      {raw.map((p) => (
        <circle key={p.date} cx={x(p.date)} cy={y(p.value)} r="2.5" className="fill-text-disabled" />
      ))}
      {trend.length > 1 && <path d={line} fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-primary" />}
    </svg>
  );
}

export function WeightCard() {
  const { data: metrics = [], isLoading } = useBodyMetrics();
  const upsert = useUpsertBodyMetric();
  const today = useMemo(() => todayIso(), []);
  const [input, setInput] = useState('');

  const points = useMemo(
    () =>
      metrics
        .filter((m) => m.weight_kg !== null)
        .map((m) => ({ date: m.metric_date, value: Number(m.weight_kg) })),
    [metrics]
  );
  const trend = useMemo(() => movingAverage(points, 7), [points]);

  const todayWeight = points.find((p) => p.date === today)?.value;
  const latestTrend = trend.at(-1)?.value;
  const weekAgo = trend.length > 1 ? trend.filter((p) => Date.parse(today) - Date.parse(p.date) >= 6 * 86_400_000).at(-1)?.value : undefined;
  const delta = latestTrend !== undefined && weekAgo !== undefined ? Math.round((latestTrend - weekAgo) * 10) / 10 : null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const kg = parseFloat(input.replace(',', '.'));
    if (!Number.isFinite(kg) || kg < 20 || kg > 400) {
      toast.error('Nhập cân nặng hợp lệ (kg).');
      return;
    }
    try {
      await upsert.mutateAsync({ date: today, weightKg: Math.round(kg * 10) / 10 });
      setInput('');
      toast.success('Đã lưu cân nặng.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không lưu được.');
    }
  };

  return (
    <section aria-labelledby="weight-title" className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="weight-title" className="text-base font-semibold text-foreground">
            Cân nặng
          </h2>
          {latestTrend !== undefined ? (
            <p className="mt-0.5 text-sm text-text-secondary">
              <span className="text-2xl font-semibold tabular-nums text-foreground">{latestTrend.toFixed(1)}</span> kg
              <span className="text-xs text-text-muted"> (trung bình 7 ngày)</span>
            </p>
          ) : (
            <p className="mt-0.5 text-sm text-text-muted">Cân mỗi sáng sau khi ngủ dậy để so sánh được.</p>
          )}
        </div>
        {delta !== null && (
          <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium tabular-nums text-text-secondary">
            {delta > 0 ? '+' : ''}
            {delta} kg / tuần
          </span>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="mt-3 h-24 w-full" />
      ) : points.length >= 2 ? (
        <div className="mt-3">
          <WeightChart raw={points.slice(-45)} trend={trend.slice(-45)} />
          <p className="text-xs text-text-muted">Chấm là số cân mỗi ngày, đường là trung bình 7 ngày.</p>
        </div>
      ) : null}

      <form onSubmit={save} className="mt-3 flex items-center gap-2">
        <label htmlFor="weight-input" className="sr-only">
          Cân nặng hôm nay (kg)
        </label>
        <input
          id="weight-input"
          inputMode="decimal"
          value={input}
          onChange={(e) => setInput(e.target.value.replace(/[^\d.,]/g, ''))}
          placeholder={todayWeight ? `Hôm nay: ${todayWeight} kg` : 'Cân nặng hôm nay (kg)'}
          className="h-11 min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-base text-foreground placeholder:text-text-muted md:h-9 md:text-sm"
        />
        <Button type="submit" disabled={!input || upsert.isPending}>
          {todayWeight ? 'Cập nhật' : 'Lưu'}
        </Button>
      </form>
    </section>
  );
}
