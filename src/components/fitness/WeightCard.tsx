'use client';

import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useBodyMetrics, useRecordWeight } from '@/hooks/useFitness';
import {
  fitnessDate, formatFitnessDate, formatFitnessTime, groupWeightByDate, movingAverage,
  shiftFitnessDate, WEIGHT_HISTORY_DAYS,
} from '@/lib/fitness';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';

const INPUT_CLASS = 'h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 text-base text-foreground md:text-sm';
const weightFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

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
  const { data: metrics, isLoading, isError, refetch } = useBodyMetrics();
  const record = useRecordWeight();
  const [input, setInput] = useState('');
  const [measuredAt, setMeasuredAt] = useState<string | null>(null);
  const [visibleDays, setVisibleDays] = useState(7);

  const now = new Date();
  const today = fitnessDate(now);
  const earliest = shiftFitnessDate(today, -WEIGHT_HISTORY_DAYS);
  const currentDateTime = `${today}T${formatFitnessTime(now)}`;
  const days = useMemo(() => groupWeightByDate(metrics ?? []), [metrics]);
  const points = useMemo(() => days.map(({ date, value }) => ({ date, value })).reverse(), [days]);
  const trend = useMemo(() => movingAverage(points, 7), [points]);

  const latest = days[0]?.entries[0];
  const latestTrend = trend.at(-1)?.value;
  const weekAgo = trend.length > 1 ? trend.filter((p) => Date.parse(today) - Date.parse(p.date) >= 6 * 86_400_000).at(-1)?.value : undefined;
  const delta = latestTrend !== undefined && weekAgo !== undefined ? Math.round((latestTrend - weekAgo) * 10) / 10 : null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const kg = Number(input.replace(',', '.'));
    if (!Number.isFinite(kg) || kg < 20 || kg > 400) {
      toast.error('Nhập cân nặng hợp lệ (kg).');
      return;
    }
    const savedAt = new Date();
    const date = measuredAt === null ? savedAt : new Date(`${measuredAt}+07:00`);
    if (!Number.isFinite(date.getTime()) || date > savedAt || fitnessDate(date) < earliest) {
      toast.error(`Chọn ngày giờ cân trong ${WEIGHT_HISTORY_DAYS} ngày gần đây.`);
      return;
    }
    try {
      await record.mutateAsync({ measuredAt: date, weightKg: Math.round(kg * 100) / 100 });
      setInput('');
      setMeasuredAt(null);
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
          {latest && (
            <div className="mt-0.5">
              <p className="text-sm text-text-secondary">
                <span className="text-2xl font-semibold tabular-nums text-foreground">{weightFormat.format(Number(latest.weight_kg))}</span> kg
              </p>
              <p className="text-xs text-text-muted">
                <time dateTime={latest.metric_date}>{formatFitnessDate(latest.metric_date)}</time>
                {latest.measured_at && (
                  <> · <time dateTime={latest.measured_at}>{formatFitnessTime(new Date(latest.measured_at))}</time></>
                )}
              </p>
            </div>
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
      ) : isError ? (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-2 text-sm text-text-muted">
          Không tải được lịch sử cân.
          <Button variant="outline" size="sm" onClick={() => refetch()}>Thử lại</Button>
        </div>
      ) : null}

      <form onSubmit={save} className="mt-4 space-y-2">
        <label htmlFor="weight-input" className="text-sm font-medium text-foreground">Cân nặng (kg)</label>
        <div className="flex items-center gap-2">
          <input
            id="weight-input"
            inputMode="decimal"
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/[^\d.,]/g, ''))}
            placeholder="Ví dụ 70,5"
            className={INPUT_CLASS}
          />
          <Button className="shrink-0" type="submit" disabled={!input || record.isPending}>
            Lưu lần cân
          </Button>
        </div>
        {measuredAt !== null && (
          <div className="space-y-1">
            <label htmlFor="weight-time" className="text-sm font-medium text-foreground">Ngày giờ cân (giờ Việt Nam)</label>
            <input
              id="weight-time"
              type="datetime-local"
              value={measuredAt}
              min={`${earliest}T00:00`}
              required
              onChange={(e) => setMeasuredAt(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-text-muted">
          {measuredAt === null && <span>Tự ghi ngày giờ lúc lưu (giờ Việt Nam)</span>}
          <button
            type="button"
            className="min-h-10 font-medium text-primary underline underline-offset-4"
            onClick={() => setMeasuredAt(measuredAt === null ? currentDateTime : null)}
          >
            {measuredAt === null ? 'Chọn ngày giờ cân' : 'Dùng ngày giờ lúc lưu'}
          </button>
        </div>
      </form>

      {points.length >= 2 && (
        <div className="mt-3 border-t border-border pt-3">
          <WeightChart raw={points.slice(-45)} trend={trend.slice(-45)} />
          <p className="text-xs text-text-muted">Chấm là trung bình từng ngày, đường là trung bình 7 ngày ({latestTrend?.toFixed(1)} kg).</p>
        </div>
      )}

      <div className="mt-4 border-t border-border pt-3">
        <h3 className="text-sm font-semibold text-foreground">Lịch sử cân nặng</h3>
        {!isLoading && !isError && days.length === 0 && <p className="mt-2 text-sm text-text-muted">Chưa có lần cân nào.</p>}
        <ul className="divide-y divide-border">
          {days.slice(0, visibleDays).map(({ date, entries }) => (
            <li key={date} className="py-2.5">
              <time dateTime={date} className="text-sm font-medium text-foreground">{formatFitnessDate(date)}</time>
              <ul className="mt-1 space-y-1">
                {entries.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 text-sm tabular-nums">
                    {entry.measured_at ? (
                      <time dateTime={entry.measured_at} className="text-text-secondary">{formatFitnessTime(new Date(entry.measured_at))}</time>
                    ) : <span className="text-text-muted">Không có giờ cân</span>}
                    <span className="font-semibold text-foreground">{weightFormat.format(Number(entry.weight_kg))} kg</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        {visibleDays < days.length && (
          <Button variant="outline" size="sm" className="mt-2" onClick={() => setVisibleDays(visibleDays + 7)}>
            Xem các ngày trước
          </Button>
        )}
      </div>
    </section>
  );
}
