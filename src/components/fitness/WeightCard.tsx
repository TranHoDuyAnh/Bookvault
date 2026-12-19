'use client';

import { QuickEntry } from '@/components/layout/QuickEntry';

import { useMemo, useState, type FormEvent } from 'react';
import { ChevronRight, Plus, Weight } from 'lucide-react';
import { toast } from 'sonner';
import { useBodyMetrics, useRecordWeight } from '@/hooks/useFitness';
import {
  fitnessDate, formatFitnessDate, formatFitnessTime, groupWeightByDate, movingAverage,
  shiftFitnessDate, WEIGHT_HISTORY_DAYS, type DatedValue,
} from '@/lib/fitness';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';

const INPUT_CLASS = 'h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-base text-foreground';
const weightFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const shortDate = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

function WeightChart({ daily, trend }: { daily: DatedValue[]; trend: DatedValue[] }) {
  const width = 360;
  const height = 86;
  const pad = 6;
  const values = [...daily, ...trend].map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(0.5, max - min);
  const first = daily[0].date;
  const last = daily[daily.length - 1].date;
  const start = Date.parse(first);
  const duration = Date.parse(last) - start;

  const x = (date: string) => pad + ((Date.parse(date) - start) / duration) * (width - pad * 2);
  const y = (value: number) => (height / 2) - ((value - (min + max) / 2) / span) * (height - pad * 2);
  const line = trend.map((point, i) => `${i === 0 ? 'M' : 'L'}${x(point.date)},${y(point.value)}`).join(' ');
  const fill = `${line} L${x(last)},${height} H${x(first)} Z`;

  return (
    <figure>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="block h-[4.5rem] w-full text-primary"
        role="img"
        aria-label={`Cân nặng từ ${shortDate(first)} đến ${shortDate(last)}, trong khoảng ${weightFormat.format(min)} đến ${weightFormat.format(max)} kg`}
      >
        <defs>
          <linearGradient id="weight-trend-fill" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".22" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`M0 ${height / 2} H${width}`} fill="none" strokeDasharray="3 4" className="stroke-border" />
        <path d={fill} fill="url(#weight-trend-fill)" />
        <path d={line} fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-primary" />
        {daily.map((point) => (
          <circle key={point.date} cx={x(point.date)} cy={y(point.value)} r="2.7" className="fill-text-muted">
            <title>{shortDate(point.date)} · {weightFormat.format(point.value)} kg</title>
          </circle>
        ))}
      </svg>
      <figcaption className="mt-1 flex items-center justify-between gap-2 text-[11px] tabular-nums text-text-muted">
        <time dateTime={first}>{shortDate(first)}</time>
        <span>Đường trung bình 7 ngày</span>
        <time dateTime={last}>{shortDate(last)}</time>
      </figcaption>
    </figure>
  );
}

export function WeightCard() {
  const { data: metrics, isLoading, isError, refetch } = useBodyMetrics();
  const record = useRecordWeight();
  const [panel, setPanel] = useState<'entry' | 'history' | null>(null);
  const [input, setInput] = useState('');
  const [measuredAt, setMeasuredAt] = useState<string | null>(null);

  const days = useMemo(() => groupWeightByDate(metrics ?? []), [metrics]);
  const points = useMemo(() => days.map(({ date, value }) => ({ date, value })).reverse(), [days]);
  const trend = useMemo(() => movingAverage(points, 7), [points]);
  const latest = days[0]?.entries[0];
  const latestTrend = trend.at(-1)?.value;
  const now = new Date();
  const today = fitnessDate(now);
  const earliest = shiftFitnessDate(today, -WEIGHT_HISTORY_DAYS);

  const closePanel = () => {
    if (!record.isPending) setPanel(null);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (record.isPending) return;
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
      setPanel(null);
      toast.success('Đã lưu cân nặng.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không lưu được.');
    }
  };

  return (
    <section aria-labelledby="weight-title" className="min-w-0 self-stretch rounded-3xl border border-border bg-card p-4 sm:p-5">
      <QuickEntry entry="weight" open={() => setPanel('entry')} />
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="weight-title" className="flex items-center gap-2 text-base font-bold text-foreground">
          <Weight aria-hidden="true" className="size-4 text-text-muted" /> Cân nặng
        </h2>
        <Button variant="secondary" size="sm" onClick={() => setPanel('entry')}>
          <Plus aria-hidden="true" className="size-4" /> Ghi cân
        </Button>
      </div>

      {latest ? (
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
          <div>
            <p className="text-sm text-text-secondary">
              <span className="text-[2.35rem] font-bold leading-none tracking-[-0.065em] tabular-nums text-foreground">{weightFormat.format(Number(latest.weight_kg))}</span> kg
            </p>
            <p className="mt-1.5 text-xs text-text-muted">
              <time dateTime={latest.metric_date}>{formatFitnessDate(latest.metric_date)}</time>
              {latest.measured_at && (
                <> · <time dateTime={latest.measured_at}>{formatFitnessTime(new Date(latest.measured_at))}</time></>
              )}
            </p>
          </div>
          {latestTrend !== undefined && points.length > 1 && (
            <div className="rounded-lg bg-secondary px-2.5 py-1.5 text-xs text-text-secondary">
              <span className="font-semibold tabular-nums text-foreground">{weightFormat.format(latestTrend)} kg</span> · TB 7 ngày
            </div>
          )}
        </div>
      ) : isLoading ? (
        <Skeleton className="h-20 w-full" />
      ) : !isError && (
        <p className="py-4 text-sm text-text-muted">Chưa có lần cân nào.</p>
      )}

      {points.length >= 2 && (
        <div className="mt-4"><WeightChart daily={points.slice(-45)} trend={trend.slice(-45)} /></div>
      )}
      {isError && (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-2 text-sm text-text-muted">
          Không tải được lịch sử cân.
          <Button variant="outline" size="sm" onClick={() => refetch()}>Thử lại</Button>
        </div>
      )}
      {latest && (
        <button
          type="button"
          onClick={() => setPanel('history')}
          className="mt-3 flex min-h-11 w-full cursor-pointer items-center gap-2 border-t border-border pt-2 text-left text-sm font-medium text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="flex-1">Lịch sử cân nặng</span>
          <span className="text-right text-xs font-normal text-text-muted">{days[0].entries.length} lần ngày {shortDate(latest.metric_date)}</span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-text-muted" />
        </button>
      )}

      {panel === 'entry' && (
        <Modal isOpen onClose={closePanel} title="Ghi cân nặng" maxWidth="sm">
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="weight-input" className="text-sm font-medium text-foreground">Cân nặng (kg)</label>
              <input
                id="weight-input"
                inputMode="decimal"
                value={input}
                onChange={(e) => setInput(e.target.value.replace(/[^\d.,]/g, ''))}
                placeholder="Ví dụ 70,5"
                disabled={record.isPending}
                className={INPUT_CLASS}
              />
            </div>
            {measuredAt !== null ? (
              <div className="space-y-1">
                <label htmlFor="weight-time" className="text-sm font-medium text-foreground">Ngày giờ cân (giờ Việt Nam)</label>
                <input
                  id="weight-time"
                  type="datetime-local"
                  value={measuredAt}
                  min={`${earliest}T00:00`}
                  required
                  disabled={record.isPending}
                  onChange={(e) => setMeasuredAt(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            ) : (
              <p className="text-xs text-text-muted">Tự ghi ngày giờ lúc lưu (giờ Việt Nam).</p>
            )}
            <button
              type="button"
              disabled={record.isPending}
              className="min-h-10 cursor-pointer text-sm font-medium text-primary underline underline-offset-4"
              onClick={() => {
                const current = new Date();
                setMeasuredAt(measuredAt === null ? `${fitnessDate(current)}T${formatFitnessTime(current)}` : null);
              }}
            >
              {measuredAt === null ? 'Chọn ngày giờ cân' : 'Dùng ngày giờ lúc lưu'}
            </button>
            <Button className="w-full" type="submit" disabled={!input || record.isPending}>
              {record.isPending ? 'Đang lưu…' : 'Lưu lần cân'}
            </Button>
          </form>
        </Modal>
      )}

      {panel === 'history' && (
        <Modal isOpen onClose={closePanel} title="Lịch sử cân nặng" maxWidth="sm">
          <ul className="divide-y divide-border">
            {days.map(({ date, entries }) => (
              <li key={date} className="py-3 first:pt-0">
                <time dateTime={date} className="text-sm font-semibold text-foreground">{formatFitnessDate(date)}</time>
                <ul className="mt-1.5 space-y-1">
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
        </Modal>
      )}
    </section>
  );
}
