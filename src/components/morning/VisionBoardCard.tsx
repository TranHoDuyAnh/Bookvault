'use client';

import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Maximize2, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const VISION_BOARD_SRC = encodeURI('/A Cinematic 2027 Vision Board.png');

export function VisionBoardCard() {
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    if (!isLightboxOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLightboxOpen(false);
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isLightboxOpen]);

  return (
    <>
      <section
        aria-label="Tầm nhìn 2027"
        className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur-xl shadow-[var(--glass-shadow)]"
      >
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5 border-b border-border/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Compass className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-foreground truncate">
                  Tầm nhìn 2027
                </h2>
                <span className="hidden sm:inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Vision Board
                </span>
              </div>
              <p className="text-xs text-text-muted truncate">
                Build a life you don&apos;t need to escape from.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isCollapsed && (
              <button
                type="button"
                onClick={() => setIsLightboxOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary/50 hover:bg-accent/70 px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:text-foreground transition-colors cursor-pointer"
                title="Xem toàn màn hình"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Phóng to</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsCollapsed((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/50 hover:bg-accent/70 px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:text-foreground transition-colors cursor-pointer"
              aria-expanded={!isCollapsed}
              title={isCollapsed ? 'Mở rộng bảng tầm nhìn' : 'Thu gọn tạm thời'}
            >
              {isCollapsed ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>Hiện</span>
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Thu gọn</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Full Vision Board Image (uncropped 16:9) */}
        {!isCollapsed && (
          <div className="p-2 sm:p-3 bg-zinc-950/5 dark:bg-black/25">
            <button
              type="button"
              onClick={() => setIsLightboxOpen(true)}
              className="group relative block w-full overflow-hidden rounded-xl border border-border/60 bg-zinc-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-zoom-in"
              aria-label="Phóng to bảng tầm nhìn 2027"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={VISION_BOARD_SRC}
                alt="A Cinematic 2027 Vision Board - Build a life you don't need to escape from"
                loading="eager"
                decoding="async"
                className="block w-full h-auto transition-transform duration-500 ease-out group-hover:scale-[1.008]"
              />
              <span
                className={cn(
                  'pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full',
                  'bg-black/65 backdrop-blur-md border border-white/15 px-3 py-1 text-[11px] font-medium text-white/95',
                  'opacity-0 group-hover:opacity-100 transition-opacity duration-200 shadow-lg'
                )}
              >
                <Maximize2 className="h-3 w-3" />
                Chạm để xem toàn màn hình
              </span>
            </button>
          </div>
        )}
      </section>

      {/* Fullscreen Lightbox */}
      {isLightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xem toàn màn hình Tầm nhìn 2027"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center p-3 sm:p-6"
        >
          <div
            className="fixed inset-0 bg-black/85 backdrop-blur-md"
            onClick={() => setIsLightboxOpen(false)}
            aria-hidden="true"
          />

          <div className="relative z-10 flex w-full max-w-[96vw] flex-col items-center gap-3">
            <div className="flex w-full items-center justify-between gap-4 px-1 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="text-sm font-semibold truncate">
                  Tầm nhìn 2027
                </span>
                <span className="hidden sm:inline text-xs text-white/60">
                  • Build a life you don&apos;t need to escape from.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1.5 text-xs font-medium text-white transition-colors cursor-pointer shrink-0"
                aria-label="Đóng"
              >
                <X className="h-4 w-4" />
                <span className="hidden sm:inline">Đóng (Esc)</span>
              </button>
            </div>

            <div className="overflow-hidden rounded-xl border border-white/15 bg-zinc-950 shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={VISION_BOARD_SRC}
                alt="A Cinematic 2027 Vision Board - Build a life you don't need to escape from"
                className="block max-h-[85vh] max-w-[94vw] w-auto h-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
