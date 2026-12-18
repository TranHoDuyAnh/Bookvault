'use client';

import { useState } from 'react';
import { Clapperboard, Film, Gamepad2, Headphones, Star, Tv, Video } from 'lucide-react';
import { MEDIA_STATUSES, MEDIA_TYPES, formatMediaDate } from '@/lib/entertainment';
import { cn } from '@/lib/utils';
import type { MediaEntry, MediaType } from '@/types/database';

const POSTER_STYLES = {
  MOVIE: { Icon: Clapperboard, color: 'from-[#722c3d] to-[#21101b]' },
  SERIES: { Icon: Tv, color: 'from-[#384c78] to-[#191b3c]' },
  ANIME: { Icon: Film, color: 'from-[#72405f] to-[#291f45]' },
  GAME: { Icon: Gamepad2, color: 'from-[#1b675d] to-[#102b31]' },
  PODCAST: { Icon: Headphones, color: 'from-[#986039] to-[#41233a]' },
  DOCUMENTARY: { Icon: Video, color: 'from-[#73602f] to-[#41301f]' },
} satisfies Record<MediaType, { Icon: typeof Film; color: string }>;

export function MediaPoster({ item, className }: { item: MediaEntry; className?: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const { Icon, color } = POSTER_STYLES[item.media_type];
  const coverUrl = item.poster_url === failedUrl ? null : item.poster_url;
  return (
    <div className={cn('relative isolate grid aspect-[3/4] shrink-0 place-items-center overflow-hidden rounded-2xl bg-linear-to-br text-white', color, className)}>
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_28%_5%,#ffffff30,transparent_60%)]" />
      <div aria-hidden="true" className="absolute inset-[11%] rounded-[38%] border border-white/15" />
      <div aria-hidden="true" className="absolute inset-[21%] rounded-[38%] border border-white/20" />
      <Icon aria-hidden="true" className="size-[28%] stroke-[1.25] text-white/80" />
      {coverUrl && (
        // Users can enter arbitrary poster hosts. Load the existing URL directly.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={coverUrl} alt="" loading="lazy" onError={() => setFailedUrl(coverUrl)} className="absolute inset-0 size-full object-cover" />
      )}
    </div>
  );
}

export function MediaCard({ item, onOpen }: { item: MediaEntry; onOpen: () => void }) {
  const label = MEDIA_STATUSES[item.status];
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${item.title} · ${label}`}
        className="group block w-full cursor-pointer rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <div className="relative overflow-hidden rounded-2xl">
          <MediaPoster item={item} className="transition-transform duration-300 motion-safe:group-hover:scale-[1.045]" />
          <span className="absolute inset-x-2 bottom-2 flex items-end justify-between gap-1">
            <span className="min-w-0 rounded-md bg-black/80 px-2 py-1 text-[10px] font-semibold leading-tight text-white">{label}</span>
            {item.rating !== null && item.rating > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-black/80 px-1.5 py-1 text-[11px] font-semibold tabular-nums text-amber-200">
                <Star aria-label="Sao" className="size-3 fill-current" /> {item.rating}
              </span>
            )}
          </span>
        </div>
        <span className="mt-2 block line-clamp-2 text-sm font-bold leading-snug text-foreground">{item.title}</span>
        <span className="mt-0.5 block text-xs text-text-muted">{[MEDIA_TYPES[item.media_type], item.release_year].filter(Boolean).join(' · ')}</span>
        {item.status === 'COMPLETED' && item.finished_at && (
          <time dateTime={item.finished_at} className="mt-0.5 block text-xs tabular-nums text-text-muted">{formatMediaDate(item.finished_at)}</time>
        )}
      </button>
    </li>
  );
}
