'use client';

import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface BookCoverProps {
  src?: string | null;
  title: string;
  author?: string | null;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'fill';
  aspectRatio?: 'book' | 'square';
}

const COLOR_PALETTES = ['bg-[#395248]', 'bg-[#865139]', 'bg-[#424e69]', 'bg-[#674259]', 'bg-[#726139]', 'bg-[#3b5a60]'];

export function BookCover({
  src,
  title,
  author,
  className,
  size = 'md',
  aspectRatio = 'book',
}: BookCoverProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const paletteIndex = title
    ? Math.abs(
        title.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
      ) % COLOR_PALETTES.length
    : 0;
  const palette = COLOR_PALETTES[paletteIndex];

  const sizeClasses = {
    sm: 'w-14 h-20 text-xs',
    md: 'w-24 h-36 sm:w-28 sm:h-40 text-xs',
    lg: 'w-36 h-52 sm:w-44 sm:h-64 text-sm',
    xl: 'w-48 h-72 sm:w-60 sm:h-88 text-base',
    fill: 'w-full h-full text-sm',
  };

  const aspectClass = aspectRatio === 'book' ? 'aspect-[2/3]' : 'aspect-square';

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-md transition-transform duration-150 select-none book-shadow shrink-0',
        size !== 'fill' && sizeClasses[size],
        aspectClass,
        className
      )}
    >
      {/* Subtle book spine edge */}
      <div className="absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/30 via-black/10 to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-y-0 left-0 w-[1px] bg-white/20 z-10 pointer-events-none" />

      {src && src !== failedSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={title}
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover object-center"
          loading="lazy"
        />
      ) : (
        <div
          className={cn(
            'flex h-full w-full flex-col justify-between border border-white/15 bg-[radial-gradient(ellipse_at_top_right,#ffffff20,transparent_65%)] p-[12%] text-left text-[#fff4e1]',
            palette
          )}
        >
          <div className="flex items-center justify-between border-b border-white/15 pb-1.5 opacity-80">
            <span className="text-[9px] font-medium tracking-wide line-clamp-1">
              {author}
            </span>
            <BookOpen className="h-3 w-3 opacity-70 shrink-0" />
          </div>

          <div className="my-auto py-1">
            <p className="text-[clamp(0.72rem,2.2vw,1.1rem)] font-semibold leading-tight line-clamp-3 [font-family:Georgia,serif]">
              {title}
            </p>
          </div>

          <div className="h-px bg-white/25" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
