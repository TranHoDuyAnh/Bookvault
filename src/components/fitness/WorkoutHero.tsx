import Link from 'next/link';
import { ArrowDown, ArrowRight, Check, Play } from 'lucide-react';
import { formatFitnessDate, formatFitnessTime } from '@/lib/fitness';
import { Button } from '@/components/ui/Button';
import type { WorkoutSession, WorkoutTemplate } from '@/types/database';
import { SLOT_LABEL } from './WorkoutWeek';

const ACTION_CLASS = 'inline-flex min-h-11 w-fit items-center justify-center gap-2 rounded-xl bg-lime-200 px-4 text-sm font-bold text-[#172110] transition-colors hover:bg-lime-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime-200';

export function WorkoutHero({
  today,
  open,
  upcoming,
  completed,
  loading,
  scheduleError,
  starting,
  onStart,
}: {
  today: string;
  open?: WorkoutSession | null;
  upcoming?: WorkoutTemplate;
  completed?: WorkoutSession;
  loading: boolean;
  scheduleError: boolean;
  starting: boolean;
  onStart: (template: WorkoutTemplate) => void;
}) {
  const session = open ?? completed;
  const fallbackTitle = loading ? 'Lịch tập hôm nay' : scheduleError ? 'Chưa tải được lịch tập' : 'Hôm nay chưa có lịch tập';
  const title = open?.name ?? upcoming?.name ?? completed?.name ?? fallbackTitle;
  const status = open ? 'Buổi tập đang dở' : upcoming ? 'Buổi tập hôm nay' : completed ? 'Đã tập hôm nay' : '';

  return (
    <section aria-labelledby="fitness-focus-title" className="relative isolate flex min-h-[16.5rem] items-center overflow-hidden rounded-[1.75rem] bg-[#101d16] text-white sm:min-h-[18rem]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[url('/fitness/training.webp')] bg-cover bg-[position:65%_36%] sm:bg-[position:center_10%]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(90deg,#101b15_0%,#101b15ed_30%,#101b158a_65%,#101b151a_100%)] sm:bg-[linear-gradient(90deg,#101b15_0%,#101b15e0_25%,#101b1533_72%)]" />
      <div className="w-full min-w-0 px-5 py-7 sm:px-8 sm:py-9">
        <time dateTime={today} className="text-xs font-semibold text-lime-200 sm:text-sm">{formatFitnessDate(today)}</time>
        {status && <p className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-white/80">{completed && !open && !upcoming && <Check className="size-3.5" />}{status}</p>}
        <h2 id="fitness-focus-title" className="mt-1 max-w-[22ch] break-words text-[clamp(1.8rem,5.1vw,3.15rem)] font-bold leading-[1.1] tracking-[-0.045em] text-white">
          {title}
        </h2>
        {open ? (
          <p className="mt-2 text-sm text-white/80">
            {formatFitnessDate(open.session_date)} · {formatFitnessTime(new Date(open.started_at))}
          </p>
        ) : upcoming && (
          <p className="mt-2 text-sm text-white/80">
            {[SLOT_LABEL[upcoming.slot], `${upcoming.items.length} bài`, upcoming.kind === 'CIRCUIT' ? `${upcoming.rounds} vòng` : 'Tập tạ', upcoming.calories && `~${upcoming.calories} kcal`].filter(Boolean).join(' · ')}
          </p>
        )}
        <div className="mt-5">
          {upcoming && !open ? (
            <Button onClick={() => onStart(upcoming)} disabled={starting} className={ACTION_CLASS}>
              <Play aria-hidden="true" className="size-4 fill-current" /> {starting ? 'Đang mở…' : 'Bắt đầu tập'}
            </Button>
          ) : session ? (
            <Link href={`/app/fitness/session/${session.id}`} className={ACTION_CLASS}>
              {open ? 'Tiếp tục tập' : 'Xem buổi đã tập'} <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          ) : (
            <Link href="#workout-library" className={ACTION_CLASS}>
              Chọn buổi tập <ArrowDown aria-hidden="true" className="size-4" />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
