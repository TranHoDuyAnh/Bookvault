import { ArrowDown, ArrowRight, Bookmark, Play, Plus } from 'lucide-react';
import { MEDIA_TYPES } from '@/lib/entertainment';
import { Button, buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { MediaEntry } from '@/types/database';
import { MediaPoster } from './MediaCard';

const actionClass = 'h-11 w-fit rounded-xl bg-[#f6cf94] font-bold text-[#311b17] hover:bg-[#ffe0ae] focus-visible:outline-[#f6cf94]';

export function MediaSpotlight({
  featured, empty, loading, onOpen, onAdd,
}: {
  featured?: MediaEntry;
  empty: boolean;
  loading: boolean;
  onOpen: () => void;
  onAdd: () => void;
}) {
  const ongoing = featured?.status === 'IN_PROGRESS';
  const Icon = ongoing ? Play : Bookmark;
  return (
    <section aria-labelledby="media-spotlight-title" className="relative isolate flex min-h-[15rem] items-center overflow-hidden rounded-[1.75rem] bg-[#210e13] text-white sm:min-h-[17rem]">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[url('/entertainment/cinema.webp')] bg-cover bg-[position:64%_45%] sm:bg-[position:center_46%]" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#210e13f7_0%,#210e13d9_35%,#210e1340_100%)]" />
      <div className="flex w-full min-w-0 items-center gap-4 px-5 py-6 sm:gap-6 sm:px-8">
        {featured?.poster_url && <MediaPoster item={featured} className="hidden w-29 rotate-[-3deg] rounded-xl border border-white/25 shadow-xl sm:grid" />}
        <div className="min-w-0">
          {featured && (
            <p className="mb-2 flex items-center gap-2 text-xs font-bold text-[#f6cf94]">
              <Icon aria-hidden="true" className="size-4" /> {ongoing ? 'Đang theo dõi' : 'Từ danh sách để dành'}
            </p>
          )}
          <h2 id="media-spotlight-title" className="max-w-[24ch] break-words text-[clamp(1.85rem,5vw,3.2rem)] font-bold [font-family:Georgia,serif] leading-[1.07] tracking-[-0.035em]">
            {featured?.title ?? (loading ? 'Thư viện của bạn' : 'Hôm nay xem, nghe hay chơi gì?')}
          </h2>
          {featured && (
            <p className="mt-2 text-sm text-white/80">{[MEDIA_TYPES[featured.media_type], featured.release_year, featured.platform].filter(Boolean).join(' · ')}</p>
          )}
          {!loading && (
            <div className="mt-5">
              {featured ? (
                <Button onClick={onOpen} className={actionClass}>
                  Xem chi tiết <ArrowRight aria-hidden="true" className="size-4" />
                </Button>
              ) : empty ? (
                <Button onClick={onAdd} className={actionClass}>
                  <Plus aria-hidden="true" className="size-4" /> Thêm mục đầu tiên
                </Button>
              ) : (
                <a href="#media-library" className={cn(buttonVariants(), actionClass)}>
                  Mở thư viện <ArrowDown aria-hidden="true" className="size-4" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
