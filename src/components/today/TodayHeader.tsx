'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, CalendarDays, CloudSun, SlidersHorizontal } from 'lucide-react';
import type { MorningBriefResponse } from '@/app/api/morning/route';
import { getLunarDateInfo } from '@/lib/lunar';
import type { TodayFocus } from '@/lib/today';

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
});

function greeting(hour: number) {
  if (hour < 11) return 'Chào buổi sáng';
  if (hour < 14) return 'Chào buổi trưa';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export function TodayHeader({
  displayName, now, hour, date, focus, loading, taskError,
}: {
  displayName: string;
  now: Date | null;
  hour: number;
  date: string;
  focus?: TodayFocus;
  loading: boolean;
  taskError: boolean;
}) {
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
  const headline = now ? `${greeting(hour)}, ${displayName}` : 'Hôm nay';

  return (
    <header className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#0b2038] text-white">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[url('/today/city-morning.webp')] bg-cover bg-[position:69%_50%] sm:bg-center" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,#0b2038fb_1%,#0b2038da_44%,#0b203884_100%)]" />
      <Link href="/app/settings#today-layout" aria-label="Tùy chỉnh Hôm nay" title="Tùy chỉnh Hôm nay"
        className="absolute right-2 top-2 grid size-11 place-items-center rounded-xl text-white/90 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white sm:right-3 sm:top-3">
        <SlidersHorizontal aria-hidden="true" className="size-4" />
      </Link>
      <div className="grid items-center gap-4 py-3.5 pl-4 pr-14 sm:gap-5 sm:py-5 sm:pl-6 sm:pr-16 lg:min-h-40 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)]">
        <div className="min-w-0 space-y-2">
          {now && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#d2e4f7]">
              <CalendarDays aria-hidden="true" className="size-4" />
              <time dateTime={date}>{dateFormatter.format(now)}</time>
              <span className="text-white/70">{getLunarDateInfo(now).formatted}</span>
            </p>
          )}
          <h1 className="wrap-break-word text-[clamp(1.35rem,4.6vw,2.65rem)] font-bold leading-[1.08] tracking-[-0.04em]">{headline}</h1>
          {weather && (
            <p title={weather.advice} className="flex items-start gap-1.5 text-xs text-[#dceafa]">
              <CloudSun aria-hidden="true" className="size-4 shrink-0 text-[#f8d69c]" />
              <span>TP.HCM · <strong className="tabular-nums">{Math.round(weather.temperature)}°C</strong> · {weather.weatherLabel}</span>
            </p>
          )}
        </div>
        <div className="hidden min-w-0 empty:hidden lg:block">
          {focus ? (
            <div className="min-w-0 rounded-2xl border border-white/20 bg-[#081c32]/75 p-3.5 sm:p-4">
              <p className="text-xs font-semibold text-[#f8d69c]">{focus.label}</p>
              <p className="mt-1 line-clamp-2 text-base font-bold sm:text-lg">{focus.title}</p>
              <Link href={focus.href} className="mt-1 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md text-sm font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-white">
                {focus.action}<ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          ) : loading ? (
            <p className="rounded-2xl border border-white/20 bg-[#081c32]/75 p-4 text-sm text-white/80">Đang tải lịch hôm nay…</p>
          ) : !taskError && (
            <p className="rounded-2xl border border-white/20 bg-[#081c32]/75 p-4 text-sm font-semibold">Không còn việc nào đến hạn hôm nay.</p>
          )}
        </div>
      </div>
    </header>
  );
}
