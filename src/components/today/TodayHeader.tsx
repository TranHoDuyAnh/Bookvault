'use client';

import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CloudSun } from 'lucide-react';
import type { MorningBriefResponse } from '@/app/api/morning/route';
import { getLunarDateInfo } from '@/lib/lunar';

function formatTodayVi(now: Date): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(now);
}

function greeting(now: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: 'numeric',
      hour12: false,
    }).format(now)
  );
  if (hour < 11) return 'Chào buổi sáng';
  if (hour < 14) return 'Chào buổi trưa';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export function TodayHeader({ displayName }: { displayName: string }) {
  const { dateLabel, lunarLabel, hello } = useMemo(() => {
    const now = new Date();
    return {
      dateLabel: formatTodayVi(now),
      lunarLabel: getLunarDateInfo(now).formatted,
      hello: greeting(now),
    };
  }, []);

  const { data } = useQuery<MorningBriefResponse>({
    queryKey: ['weather'],
    queryFn: async () => {
      const res = await fetch('/api/morning');
      if (!res.ok) throw new Error('Không tải được thời tiết.');
      return res.json();
    },
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });

  const weather = data?.weather;

  return (
    <header className="space-y-1">
      <p className="text-[13px] text-text-muted capitalize">
        {dateLabel} · {lunarLabel}
      </p>
      <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight leading-tight text-foreground">
        {hello}, {displayName}
      </h1>
      {weather && (
        <p className="flex items-start gap-1.5 text-[13px] text-text-secondary">
          <CloudSun className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
          <span>
            <span className="tabular-nums font-medium">{Math.round(weather.temperature)}°</span>{' '}
            · {weather.weatherLabel}. {weather.advice}
          </span>
        </p>
      )}
    </header>
  );
}
