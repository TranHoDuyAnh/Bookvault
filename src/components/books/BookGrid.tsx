import type { MyLibraryItem } from '@/types/database';
import { BookCard } from './BookCard';
import { Skeleton } from '@/components/ui/Skeleton';

export function BookGrid({ books, isLoading }: { books: MyLibraryItem[]; isLoading: boolean }) {
  const grid = 'grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5';
  if (isLoading) {
    return (
      <div aria-label="Đang tải sách" className={grid}>
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="aspect-[4/4.6] rounded-xl" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <ul className={grid}>
      {books.map((book) => <li key={book.id} className="min-w-0"><BookCard book={book} /></li>)}
    </ul>
  );
}
