import { fold } from './search.ts';
import type { MediaEntry, MediaStatus, MediaType } from '../types/database.ts';

export const MEDIA_TYPES: Record<MediaType, string> = {
  MOVIE: 'Phim', SERIES: 'Series', ANIME: 'Anime', GAME: 'Game', PODCAST: 'Podcast', DOCUMENTARY: 'Tài liệu',
};

export const MEDIA_STATUSES: Record<MediaStatus, string> = {
  IN_PROGRESS: 'Đang theo dõi', WISHLIST: 'Để dành', COMPLETED: 'Đã xong', DROPPED: 'Bỏ dở',
};

const dateKeyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
});
const dateLabelFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function mediaDateKey(date: string | Date): string {
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  return dateKeyFormat.format(new Date(date));
}

export function formatMediaDate(date: string): string {
  return dateLabelFormat.format(new Date(mediaDateKey(date)));
}

export function mediaStatusUpdate(entry: MediaEntry | undefined, status: MediaStatus, today = mediaDateKey(new Date())) {
  if (entry?.status === status) return { status };
  if (status === 'IN_PROGRESS') {
    return { status, started_at: entry?.started_at ?? today, finished_at: null };
  }
  if (status === 'COMPLETED') return { status, finished_at: today };
  return { status };
}

export function matchesMediaSearch(entry: MediaEntry, search: string): boolean {
  const text = fold([
    entry.title, entry.director_creator, entry.genre, entry.platform, entry.notes, entry.review,
  ].filter(Boolean).join(' '));
  return fold(search).trim().split(/\s+/).every((term) => text.includes(term));
}
