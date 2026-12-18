import { Check, Pencil, Play, Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { MEDIA_STATUSES, MEDIA_TYPES, formatMediaDate } from '@/lib/entertainment';
import type { MediaEntry, MediaStatus } from '@/types/database';
import { MediaPoster } from './MediaCard';

export function MediaDetailsModal({
  item, busy, onClose, onChangeStatus, onEdit, onDelete,
}: {
  item: MediaEntry;
  busy: boolean;
  onClose: () => void;
  onChangeStatus: (status: MediaStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const canStart = item.status === 'WISHLIST' || item.status === 'DROPPED';
  const completed = item.status === 'COMPLETED';
  return (
    <Modal isOpen onClose={onClose} title={item.title} maxWidth="md">
      <div className="space-y-4">
        <div className="flex items-start gap-4">
          <MediaPoster item={item} className="w-20 sm:w-24" />
          <div className="min-w-0 space-y-1.5 text-sm text-text-secondary">
            <p className="font-semibold text-foreground">{MEDIA_STATUSES[item.status]}</p>
            <p>{[MEDIA_TYPES[item.media_type], item.release_year, item.genre].filter(Boolean).join(' · ')}</p>
            {item.platform && <p>{item.platform}</p>}
            {item.director_creator && <p>{item.director_creator}</p>}
            {completed && item.finished_at && (
              <p>Hoàn thành <time dateTime={item.finished_at}>{formatMediaDate(item.finished_at)}</time></p>
            )}
            {!completed && item.status === 'IN_PROGRESS' && item.started_at && (
              <p>Bắt đầu <time dateTime={item.started_at}>{formatMediaDate(item.started_at)}</time></p>
            )}
            {item.rating !== null && item.rating > 0 && (
              <p className="flex items-center gap-1 font-semibold text-foreground">
                <Star aria-hidden="true" className="size-4 fill-warning text-warning" /> {item.rating}/5
              </p>
            )}
          </div>
        </div>
        {item.review && (
          <section>
            <h4 className="text-sm font-semibold text-foreground">Nhận xét</h4>
            <p className="mt-1 whitespace-pre-wrap wrap-break-word text-sm text-text-secondary">{item.review}</p>
          </section>
        )}
        {item.notes && (
          <section>
            <h4 className="text-sm font-semibold text-foreground">Ghi chú</h4>
            <p className="mt-1 whitespace-pre-wrap wrap-break-word text-sm text-text-secondary">{item.notes}</p>
          </section>
        )}
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          {!completed && (
            <Button disabled={busy} onClick={() => onChangeStatus(canStart ? 'IN_PROGRESS' : 'COMPLETED')}>
              {canStart ? <Play aria-hidden="true" className="size-4" /> : <Check aria-hidden="true" className="size-4" />}
              {canStart ? item.status === 'DROPPED' ? 'Tiếp tục theo dõi' : 'Bắt đầu theo dõi' : 'Đánh dấu đã xong'}
            </Button>
          )}
          <Button variant={completed ? 'default' : 'outline'} disabled={busy} onClick={onEdit}>
            <Pencil aria-hidden="true" className="size-4" /> {completed ? 'Đánh giá / chỉnh sửa' : 'Chỉnh sửa'}
          </Button>
          <Button variant="ghost" className="ml-auto" aria-label={`Xoá ${item.title}`} disabled={busy} onClick={onDelete}>
            <Trash2 aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>
    </Modal>
  );
}
