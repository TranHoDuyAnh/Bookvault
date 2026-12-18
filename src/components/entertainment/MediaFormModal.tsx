'use client';

import { useState, type FormEvent } from 'react';
import { ChevronDown, Star } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { MEDIA_STATUSES, MEDIA_TYPES, mediaDateKey, mediaStatusUpdate } from '@/lib/entertainment';
import { cn } from '@/lib/utils';
import type { MediaEntry, MediaStatus, MediaType } from '@/types/database';

const CREATOR_LABEL: Record<MediaType, string> = {
  MOVIE: 'Đạo diễn', DOCUMENTARY: 'Đạo diễn', GAME: 'Nhà phát triển',
  SERIES: 'Nhà sản xuất', ANIME: 'Nhà sản xuất', PODCAST: 'Người dẫn / Nhà sản xuất',
};
const nullable = (value: FormDataEntryValue | null) => typeof value === 'string' ? value.trim() || null : null;

export function MediaFormModal({
  item, busy, initialType, initialStatus, onClose, onSave,
}: {
  item?: MediaEntry;
  busy: boolean;
  initialType?: MediaType;
  initialStatus?: MediaStatus;
  onClose: () => void;
  onSave: (entry: Partial<MediaEntry>) => Promise<void>;
}) {
  const [type, setType] = useState<MediaType>(item?.media_type ?? initialType ?? 'MOVIE');
  const [status, setStatus] = useState<MediaStatus>(item?.status ?? initialStatus ?? 'WISHLIST');
  const [rating, setRating] = useState(item?.rating ?? 0);
  const savedDate = item?.finished_at ? mediaDateKey(item.finished_at) : '';
  const [finishedAt, setFinishedAt] = useState(savedDate || (!item && status === 'COMPLETED' ? mediaDateKey(new Date()) : ''));
  const [personalOpen, setPersonalOpen] = useState(status === 'COMPLETED');

  const changeStatus = (next: MediaStatus) => {
    setStatus(next);
    if (next === 'COMPLETED') {
      setPersonalOpen(true);
      setFinishedAt(finishedAt || mediaDateKey(new Date()));
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const title = nullable(form.get('title'));
    if (!title) {
      toast.error('Vui lòng nhập tên.');
      return;
    }
    const year = nullable(form.get('year'));
    await onSave({
      ...mediaStatusUpdate(item, status),
      title,
      media_type: type,
      ...(status === 'COMPLETED' && { finished_at: finishedAt === savedDate ? item?.finished_at ?? null : finishedAt || null }),
      release_year: year ? Number(year) : null,
      genre: nullable(form.get('genre')),
      platform: nullable(form.get('platform')),
      director_creator: nullable(form.get('creator')),
      poster_url: nullable(form.get('poster')),
      rating: rating || null,
      review: nullable(form.get('review')),
      notes: nullable(form.get('notes')),
    });
  };

  return (
    <Modal isOpen onClose={onClose} title={item ? 'Chỉnh sửa mục' : 'Thêm vào thư viện'} maxWidth="lg">
      <form onSubmit={submit} className="space-y-3">
        <Input label="Tên" name="title" defaultValue={item?.title} placeholder="Tên phim, game, podcast…" required />
        <div className="grid grid-cols-2 gap-2.5">
          <Select label="Loại" value={type} onChange={(event) => setType(event.target.value as MediaType)}>
            {Object.entries(MEDIA_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Select label="Trạng thái" value={status} onChange={(event) => changeStatus(event.target.value as MediaStatus)}>
            {Object.entries(MEDIA_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </div>

        <details className="rounded-xl border border-border px-3 py-1.5">
          <summary className="group flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 font-medium text-foreground [&::-webkit-details-marker]:hidden">
            Thông tin phát hành <ChevronDown aria-hidden="true" className="size-4 text-text-muted group-open:rotate-180" />
          </summary>
          <div className="grid gap-3 pb-3 sm:grid-cols-2">
            <Input label="Thể loại" name="genre" defaultValue={item?.genre ?? ''} />
            <Input label="Nền tảng" name="platform" defaultValue={item?.platform ?? ''} placeholder="Netflix, Steam…" />
            <Input label="Năm phát hành" name="year" type="number" defaultValue={item?.release_year ?? ''} />
            <Input label={CREATOR_LABEL[type]} name="creator" defaultValue={item?.director_creator ?? ''} />
            <div className="sm:col-span-2">
              <Input label="Link ảnh bìa" name="poster" defaultValue={item?.poster_url ?? ''} placeholder="https://…" />
            </div>
          </div>
        </details>

        <details open={personalOpen} onToggle={(event) => setPersonalOpen(event.currentTarget.open)} className="rounded-xl border border-border px-3 py-1.5">
          <summary className="group flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 font-medium text-foreground [&::-webkit-details-marker]:hidden">
            Ghi chú & đánh giá <ChevronDown aria-hidden="true" className="size-4 text-text-muted group-open:rotate-180" />
          </summary>
          <div className="space-y-3 pb-3">
            {status === 'COMPLETED' && (
              <Input label="Ngày hoàn thành" type="date" value={finishedAt} onChange={(event) => setFinishedAt(event.target.value)} />
            )}
            <fieldset>
              <legend className="text-[13px] font-medium text-text-secondary">Chấm sao</legend>
              <div className="flex flex-wrap items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button key={star} type="button" aria-label={`${star} sao`} aria-pressed={star === rating} onClick={() => setRating(star)} className="grid size-10 cursor-pointer place-items-center rounded-md hover:bg-accent">
                    <Star aria-hidden="true" className={cn('size-5 text-text-muted', star <= rating && 'fill-warning text-warning')} />
                  </button>
                ))}
                {rating > 0 && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => setRating(0)}>Bỏ điểm</Button>
                )}
              </div>
            </fieldset>
            <Textarea label="Nhận xét" rows={3} name="review" defaultValue={item?.review ?? ''} />
            <Textarea label="Ghi chú" rows={2} name="notes" defaultValue={item?.notes ?? ''} />
          </div>
        </details>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Huỷ</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : item ? 'Lưu thay đổi' : 'Thêm vào thư viện'}</Button>
        </div>
      </form>
    </Modal>
  );
}
