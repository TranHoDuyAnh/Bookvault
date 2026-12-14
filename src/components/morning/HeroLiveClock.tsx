'use client';

import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

type ClockMode = 'chronograph' | 'flip' | 'minimal';

const CLOCK_MODES: { id: ClockMode; label: string }[] = [
  { id: 'chronograph', label: 'Chronograph' },
  { id: 'flip', label: 'Flip 3D' },
  { id: 'minimal', label: 'Tối giản' },
];

const STORAGE_KEY = 'homebase:clock-mode';

function getHcmcTimeNumbers(): { h: number; m: number; s: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());

  const h = parseInt(parts.find((p) => p.type === 'hour')?.value || '8', 10);
  const m = parseInt(parts.find((p) => p.type === 'minute')?.value || '0', 10);
  const s = parseInt(parts.find((p) => p.type === 'second')?.value || '0', 10);
  return { h: isNaN(h) ? 8 : h, m: isNaN(m) ? 0 : m, s: isNaN(s) ? 0 : s };
}

interface HeroLiveClockProps {
  fallbackTimeStr: string;
}

/**
 * Live Saigon clock widget with three switchable visual styles:
 * Chronograph (analog + digital + day progress), Flip 3D, and Minimal.
 */
export function HeroLiveClock({ fallbackTimeStr }: HeroLiveClockProps) {
  const [clock, setClock] = useState<{ h: number; m: number; s: number } | null>(null);
  const [mode, setMode] = useState<ClockMode>('chronograph');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as ClockMode | null;
      if (saved && CLOCK_MODES.some((m) => m.id === saved)) {
        setMode(saved);
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }

    const tick = () => setClock(getHcmcTimeNumbers());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  const cycleMode = () => {
    setMode((prev) => {
      const idx = CLOCK_MODES.findIndex((m) => m.id === prev);
      const next = CLOCK_MODES[(idx + 1) % CLOCK_MODES.length].id;
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const pad = (n: number) => String(n).padStart(2, '0');
  const hh = clock ? pad(clock.h) : fallbackTimeStr.slice(0, 2) || '08';
  const mm = clock ? pad(clock.m) : fallbackTimeStr.slice(3, 5) || '00';
  const ss = clock ? pad(clock.s) : '00';

  const sec = clock ? clock.s : 0;
  const secDeg = sec * 6;
  const minDeg = clock ? clock.m * 6 + sec * 0.1 : 0;
  const hourDeg = clock ? (clock.h % 12) * 30 + clock.m * 0.5 : 240;

  const daySeconds = clock ? clock.h * 3600 + clock.m * 60 + clock.s : 8 * 3600;
  const dayPercent = Math.min(100, Math.max(0, Math.round((daySeconds / 86400) * 100)));

  const ringRadius = 28.5;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - sec / 60);

  const activeModeLabel = CLOCK_MODES.find((m) => m.id === mode)?.label ?? 'Chronograph';

  return (
    <button
      type="button"
      onClick={cycleMode}
      title={`Kiểu đồng hồ: ${activeModeLabel} (chạm để đổi)`}
      aria-label={`Đồng hồ ${hh}:${mm}:${ss}, kiểu ${activeModeLabel}. Chạm để đổi kiểu`}
      className="group shrink-0 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70 rounded-2xl"
    >
      {mode === 'chronograph' && (
        <div className="flex items-center gap-4 rounded-2xl border border-white/25 bg-black/30 backdrop-blur-2xl px-4 py-3 shadow-[0_12px_36px_-8px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-200 group-hover:bg-black/40 group-hover:border-white/35">
          {/* 60-tick Swiss Chronograph Dial */}
          <div className="relative h-14 w-14 shrink-0">
            <svg viewBox="0 0 64 64" className="h-full w-full drop-shadow-sm">
              <defs>
                <radialGradient id="dialBg" cx="50%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.14)" />
                  <stop offset="100%" stopColor="rgba(0,0,0,0.28)" />
                </radialGradient>
              </defs>

              <circle
                cx="32"
                cy="32"
                r="29"
                fill="url(#dialBg)"
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="1.2"
              />

              {/* Subtle seconds progress ring */}
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="rgba(251,191,36,0.55)"
                strokeWidth="1.4"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
                transform="rotate(-90 32 32)"
              />

              {/* 60 ticks */}
              {Array.from({ length: 60 }).map((_, i) => {
                const angle = (i * 6 * Math.PI) / 180;
                const isQuarter = i % 15 === 0;
                const isHour = i % 5 === 0;
                const r1 = isQuarter ? 21.5 : isHour ? 23 : 24.8;
                const r2 = 26.5;
                return (
                  <line
                    key={i}
                    x1={32 + r1 * Math.sin(angle)}
                    y1={32 - r1 * Math.cos(angle)}
                    x2={32 + r2 * Math.sin(angle)}
                    y2={32 - r2 * Math.cos(angle)}
                    stroke={
                      isQuarter
                        ? 'rgba(255,255,255,0.92)'
                        : isHour
                        ? 'rgba(255,255,255,0.65)'
                        : 'rgba(255,255,255,0.22)'
                    }
                    strokeWidth={isQuarter ? '1.8' : isHour ? '1.3' : '0.7'}
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Hour hand */}
              <line
                x1="32"
                y1="34"
                x2="32"
                y2="17"
                stroke="#ffffff"
                strokeWidth="2.6"
                strokeLinecap="round"
                transform={`rotate(${hourDeg} 32 32)`}
              />
              {/* Minute hand */}
              <line
                x1="32"
                y1="34"
                x2="32"
                y2="11.5"
                stroke="rgba(255,255,255,0.92)"
                strokeWidth="1.8"
                strokeLinecap="round"
                transform={`rotate(${minDeg} 32 32)`}
              />
              {/* Second hand */}
              <line
                x1="32"
                y1="38"
                x2="32"
                y2="9.5"
                stroke="#fbbf24"
                strokeWidth="1.2"
                strokeLinecap="round"
                transform={`rotate(${secDeg} 32 32)`}
              />
              <circle cx="32" cy="32" r="2.5" fill="#fbbf24" />
              <circle cx="32" cy="32" r="1" fill="#18181b" />
            </svg>
          </div>

          {/* Digital Readout + Day Progress */}
          <div className="min-w-[148px] space-y-1.5">
            <div className="flex items-baseline gap-1.5 tabular-nums leading-none">
              <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-white drop-shadow-xs">
                {hh}
                <span className="animate-pulse text-amber-300 mx-0.5">:</span>
                {mm}
              </span>
              <span className="rounded-md border border-amber-300/30 bg-amber-400/15 px-1.5 py-0.5 text-xs font-semibold text-amber-200">
                {ss}
              </span>
            </div>

            {/* Day progress bar */}
            <div className="space-y-1">
              <div className="h-1 w-full overflow-hidden rounded-full bg-white/12">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-300/80 to-amber-400 transition-all duration-500"
                  style={{ width: `${dayPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-3 text-[10px] uppercase tracking-widest text-white/65">
                <span>SÀI GÒN • {dayPercent}% NGÀY</span>
                <ClockModeDots activeMode={mode} />
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === 'flip' && (
        <div className="rounded-2xl border border-white/25 bg-black/35 backdrop-blur-2xl px-3 py-2.5 shadow-[0_12px_36px_-8px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-200 group-hover:bg-black/45 group-hover:border-white/35 space-y-1.5">
          <div className="flex items-center gap-1.5">
            {[
              { val: hh, label: 'GIỜ', isSec: false },
              { val: mm, label: 'PHÚT', isSec: false },
              { val: ss, label: 'GIÂY', isSec: true },
            ].map((item, idx) => (
              <React.Fragment key={item.label}>
                <div className="relative flex h-13 w-12 sm:h-14 sm:w-14 items-center justify-center overflow-hidden rounded-xl border border-white/20 bg-zinc-950/60 shadow-inner">
                  {/* Top & bottom split-flap shading */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/14 to-white/4" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-b from-black/20 to-black/35" />

                  <span
                    key={`${idx}-${item.val}`}
                    className={cn(
                      'relative z-10 text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight animate-clock-flip',
                      item.isSec ? 'text-amber-300' : 'text-white'
                    )}
                  >
                    {item.val}
                  </span>

                  {/* Center split hinge & side pins */}
                  <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-px bg-black/55 shadow-[0_1px_0_rgba(255,255,255,0.12)]" />
                  <div className="pointer-events-none absolute left-0 top-1/2 z-20 h-2 w-0.5 -translate-y-1/2 rounded-r bg-white/30" />
                  <div className="pointer-events-none absolute right-0 top-1/2 z-20 h-2 w-0.5 -translate-y-1/2 rounded-l bg-white/30" />
                </div>
                {idx < 2 && (
                  <span className="text-lg font-bold text-white/45 animate-pulse">:</span>
                )}
              </React.Fragment>
            ))}
          </div>
          <div className="flex items-center justify-between px-1 text-[10px] uppercase tracking-widest text-white/65">
            <span>GMT+7 • FLIP</span>
            <ClockModeDots activeMode={mode} />
          </div>
        </div>
      )}

      {mode === 'minimal' && (
        <div className="flex items-center gap-3.5 rounded-2xl border border-white/20 bg-black/25 backdrop-blur-2xl px-4 py-3 shadow-[0_12px_36px_-8px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-200 group-hover:bg-black/35 group-hover:border-white/30">
          <div className="space-y-0.5">
            <div className="flex items-baseline tabular-nums leading-none">
              <span className="text-4xl sm:text-[42px] font-light tracking-tight text-white">
                {hh}
              </span>
              <span className="mx-0.5 text-3xl sm:text-4xl font-light text-amber-300/90 animate-pulse">
                :
              </span>
              <span className="text-4xl sm:text-[42px] font-semibold tracking-tight text-white">
                {mm}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 text-[10px] uppercase tracking-widest text-white/65">
              <span>SÀI GÒN • {dayPercent}%</span>
              <ClockModeDots activeMode={mode} />
            </div>
          </div>

          {/* Circular seconds ring */}
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
            <svg viewBox="0 0 40 40" className="h-full w-full -rotate-90">
              <circle
                cx="20"
                cy="20"
                r="17"
                fill="rgba(255,255,255,0.06)"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="2"
              />
              <circle
                cx="20"
                cy="20"
                r="17"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2"
                strokeDasharray={2 * Math.PI * 17}
                strokeDashoffset={2 * Math.PI * 17 * (1 - sec / 60)}
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute text-[11px] font-semibold tabular-nums text-amber-200">
              {ss}
            </span>
          </div>
        </div>
      )}
    </button>
  );
}

function ClockModeDots({ activeMode }: { activeMode: ClockMode }) {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {CLOCK_MODES.map((m) => (
        <span
          key={m.id}
          className={cn(
            'h-1 rounded-full transition-all',
            m.id === activeMode ? 'w-3 bg-amber-300' : 'w-1 bg-white/35 group-hover:bg-white/55'
          )}
        />
      ))}
    </span>
  );
}
