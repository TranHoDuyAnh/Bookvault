'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { CalendarHeart } from 'lucide-react';
import { useUpcomingDates } from '@/hooks/useImportantDates';
import { daysUntilOccurrence, formatDaysLabel } from '@/lib/dates';

export function TodayUpcoming() {
  const { data: upcoming = [] } = useUpcomingDates(14);

  const items = useMemo(
    () =>
      upcoming
        .map((d) => ({ d, days: daysUntilOccurrence(d.event_date, d.is_recurring) }))
        .filter((x): x is { d: (typeof upcoming)[number]; days: number } => x.days !== null && x.days >= 0)
        .sort((a, b) => a.days - b.days)
        .slice(0, 4),
    [upcoming]
  );

  if (items.length === 0) return null;

  return (
    <section aria-labelledby="today-dates-title" className="rounded-xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="today-dates-title" className="text-base font-semibold text-foreground">
          Ngày sắp tới
        </h2>
        <Link href="/app/dates" className="text-xs font-medium text-text-muted hover:text-foreground">
          Lịch
        </Link>
      </div>
      <ul className="divide-y divide-border">
        {items.map(({ d, days }) => (
          <li key={d.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
            <CalendarHeart className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-sm text-foreground">{d.title}</span>
            <span
              className={
                days <= 1
                  ? 'text-xs font-medium text-warning'
                  : 'text-xs text-text-muted'
              }
            >
              {formatDaysLabel(days)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
