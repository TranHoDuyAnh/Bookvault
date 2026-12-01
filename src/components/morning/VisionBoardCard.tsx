'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Maximize2,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const VISION_BOARD_SRC = encodeURI('/A Cinematic 2027 Vision Board.png');
const MIN_SCALE = 1;
const MAX_SCALE = 4;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getTouchDistance(t1: React.Touch, t2: React.Touch) {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

export function VisionBoardCard() {
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [rotated, setRotated] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Gesture tracking refs
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    posX: number;
    posY: number;
  } | null>(null);
  const isMouseDraggingRef = useRef(false);
  const touchMovedRef = useRef(false);
  const wasPinchingRef = useRef(false);
  const lastTapTimeRef = useRef(0);

  const clampPosition = useCallback(
    (x: number, y: number, targetScale: number, targetRotated: boolean) => {
      if (targetScale <= 1) return { x: 0, y: 0 };
      const stage = stageRef.current;
      const img = imgRef.current;
      if (!stage || !img) return { x, y };

      const stageW = stage.clientWidth;
      const stageH = stage.clientHeight;
      const baseW = img.offsetWidth;
      const baseH = img.offsetHeight;

      const visualW = (targetRotated ? baseH : baseW) * targetScale;
      const visualH = (targetRotated ? baseW : baseH) * targetScale;

      const maxX = Math.max(0, (visualW - stageW) / 2 + 24);
      const maxY = Math.max(0, (visualH - stageH) / 2 + 24);

      return {
        x: clamp(x, -maxX, maxX),
        y: clamp(y, -maxY, maxY),
      };
    },
    []
  );

  const resetView = useCallback(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
    setRotated(false);
  }, []);

  const openLightbox = useCallback(() => {
    resetView();
    setIsLightboxOpen(true);
  }, [resetView]);

  const closeLightbox = useCallback(() => {
    setIsLightboxOpen(false);
    resetView();
  }, [resetView]);

  const applyScale = useCallback(
    (nextScale: number) => {
      const clamped = clamp(Number(nextScale.toFixed(2)), MIN_SCALE, MAX_SCALE);
      setScale(clamped);
      setPosition((prev) =>
        clamped <= 1 ? { x: 0, y: 0 } : clampPosition(prev.x, prev.y, clamped, rotated)
      );
    },
    [clampPosition, rotated]
  );

  const handleToggleRotate = useCallback(() => {
    setRotated((prev) => {
      const next = !prev;
      setPosition({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const handleDoubleZoom = useCallback(() => {
    if (scale > 1.1) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
    } else {
      setScale(2.5);
      setPosition({ x: 0, y: 0 });
    }
  }, [scale]);

  useEffect(() => {
    if (!isLightboxOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === '+' || e.key === '=') {
        applyScale(scale + 0.5);
      } else if (e.key === '-') {
        applyScale(scale - 0.5);
      } else if (e.key === '0') {
        resetView();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isLightboxOpen, closeLightbox, applyScale, resetView, scale]);

  // Touch handlers (Pinch-to-zoom + 1-finger pan + Double-tap zoom)
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      wasPinchingRef.current = true;
      dragStartRef.current = null;
      pinchStartDistRef.current = getTouchDistance(e.touches[0], e.touches[1]);
      pinchStartScaleRef.current = scale;
    } else if (e.touches.length === 1) {
      touchMovedRef.current = false;
      pinchStartDistRef.current = null;
      if (scale > 1) {
        dragStartRef.current = {
          clientX: e.touches[0].clientX,
          clientY: e.touches[0].clientY,
          posX: position.x,
          posY: position.y,
        };
      } else {
        dragStartRef.current = null;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const ratio = dist / pinchStartDistRef.current;
      const nextScale = clamp(pinchStartScaleRef.current * ratio, MIN_SCALE, MAX_SCALE);
      setScale(nextScale);
      setPosition((prev) =>
        nextScale <= 1
          ? { x: 0, y: 0 }
          : clampPosition(prev.x, prev.y, nextScale, rotated)
      );
      return;
    }

    if (e.touches.length === 1 && dragStartRef.current && scale > 1) {
      const dx = e.touches[0].clientX - dragStartRef.current.clientX;
      const dy = e.touches[0].clientY - dragStartRef.current.clientY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        touchMovedRef.current = true;
      }
      setPosition(
        clampPosition(
          dragStartRef.current.posX + dx,
          dragStartRef.current.posY + dy,
          scale,
          rotated
        )
      );
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 0) {
      if (!wasPinchingRef.current && !touchMovedRef.current) {
        const now = Date.now();
        if (now - lastTapTimeRef.current < 300) {
          handleDoubleZoom();
          lastTapTimeRef.current = 0;
        } else {
          lastTapTimeRef.current = now;
        }
      }
      pinchStartDistRef.current = null;
      dragStartRef.current = null;
      wasPinchingRef.current = false;
      touchMovedRef.current = false;
    } else if (e.touches.length === 1) {
      pinchStartDistRef.current = null;
      if (scale > 1) {
        dragStartRef.current = {
          clientX: e.touches[0].clientX,
          clientY: e.touches[0].clientY,
          posX: position.x,
          posY: position.y,
        };
      }
    }
  };

  // Mouse handlers for desktop pan & wheel zoom
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    applyScale(scale + delta);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (scale <= 1) return;
    e.preventDefault();
    isMouseDraggingRef.current = true;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      posX: position.x,
      posY: position.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isMouseDraggingRef.current || !dragStartRef.current || scale <= 1) return;
    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;
    setPosition(
      clampPosition(
        dragStartRef.current.posX + dx,
        dragStartRef.current.posY + dy,
        scale,
        rotated
      )
    );
  };

  const handleMouseUp = () => {
    isMouseDraggingRef.current = false;
    dragStartRef.current = null;
  };

  const lightboxNode =
    isLightboxOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Xem toàn màn hình Tầm nhìn 2027"
            className="fixed inset-0 z-[100] flex flex-col bg-black/95 backdrop-blur-md select-none"
          >
            {/* Top Bar */}
            <div className="relative z-20 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-3 border-b border-white/10 bg-black/60">
              <div className="flex items-center gap-2 min-w-0 text-white">
                <Compass className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="text-sm font-semibold truncate">
                  Tầm nhìn 2027
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => applyScale(scale - 0.5)}
                  disabled={scale <= MIN_SCALE}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors disabled:opacity-40 cursor-pointer"
                  aria-label="Thu nhỏ"
                  title="Thu nhỏ"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={resetView}
                  className="inline-flex h-8 min-w-[52px] items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-2 text-xs font-medium tabular-nums text-white transition-colors cursor-pointer"
                  title="Đặt lại tỷ lệ 100%"
                >
                  {Math.round(scale * 100)}%
                </button>

                <button
                  type="button"
                  onClick={() => applyScale(scale + 0.5)}
                  disabled={scale >= MAX_SCALE}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors disabled:opacity-40 cursor-pointer"
                  aria-label="Phóng to"
                  title="Phóng to"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={handleToggleRotate}
                  className={cn(
                    'inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer',
                    rotated
                      ? 'bg-amber-500/25 border-amber-400/50 text-amber-200'
                      : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                  )}
                  aria-label="Xoay ngang"
                  title="Xoay ngang 90° (rất tiện trên điện thoại)"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Xoay</span>
                </button>

                <button
                  type="button"
                  onClick={closeLightbox}
                  className="inline-flex h-8 w-8 sm:w-auto sm:px-3 items-center justify-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-medium text-white transition-colors cursor-pointer"
                  aria-label="Đóng"
                >
                  <X className="h-4 w-4" />
                  <span className="hidden sm:inline">Đóng</span>
                </button>
              </div>
            </div>

            {/* Interactive Zoom & Pan Stage */}
            <div
              ref={stageRef}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onWheel={handleWheel}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onDoubleClick={handleDoubleZoom}
              className={cn(
                'relative flex-1 overflow-hidden flex items-center justify-center touch-none',
                scale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={VISION_BOARD_SRC}
                alt="A Cinematic 2027 Vision Board - Build a life you don't need to escape from"
                draggable={false}
                style={{
                  transform: `translate3d(${position.x}px, ${position.y}px, 0) scale(${scale}) rotate(${rotated ? 90 : 0}deg)`,
                }}
                className={cn(
                  'block object-contain will-change-transform select-none rounded-lg shadow-2xl',
                  rotated
                    ? 'max-w-[82vh] max-h-[94vw] w-auto h-auto'
                    : 'max-w-[96vw] max-h-[82vh] w-auto h-auto'
                )}
              />
            </div>

            {/* Bottom Helper Hint */}
            <div className="relative z-20 px-4 py-2 text-center text-[11px] text-white/60 border-t border-white/10 bg-black/60">
              Chụm 2 ngón hoặc chạm đúp để phóng to • Kéo để di chuyển • Bấm nút Xoay để xem ngang toàn màn hình
            </div>
          </div>,
          document.body
        )
      : null;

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
                onClick={openLightbox}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary/50 hover:bg-accent/70 px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:text-foreground transition-colors cursor-pointer"
                title="Xem toàn màn hình"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Phóng to</span>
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
              onClick={openLightbox}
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
                  'pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full',
                  'bg-black/65 backdrop-blur-md border border-white/15 px-2.5 py-1 text-[11px] font-medium text-white/95',
                  'sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 shadow-lg'
                )}
              >
                <Maximize2 className="h-3 w-3" />
                Chạm để phóng to
              </span>
            </button>
          </div>
        )}
      </section>

      {lightboxNode}
    </>
  );
}
