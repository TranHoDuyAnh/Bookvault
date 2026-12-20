# Tủ sách — bảng và chỉ mục

Tạo dữ liệu sách, mã định danh, ảnh bìa, tủ sách cá nhân và các chỉ mục.

**Yêu cầu trước khi chạy**

[01 — Nền tảng và hồ sơ](./01-foundation.md).

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
-- ============================================================
-- 5. BOOKS
-- ============================================================
-- Global book metadata.
--
-- Example:
--
-- Clean Code
-- Atomic Habits
-- The Pragmatic Programmer
--
-- Users can read and add books.
-- Only trusted backend/admin logic should update
-- global metadata.
-- ============================================================

create table if not exists public.books (

  id uuid primary key
    default gen_random_uuid(),

  title text not null,

  subtitle text,

  author text,

  publisher text,

  isbn_10 text,

  isbn_13 text,

  language text,

  release_year integer,

  description text,

  page_count integer,

  google_books_id text,

  open_library_id text,

  created_at timestamptz
    not null
    default now(),

  updated_at timestamptz
    not null
    default now(),

  constraint books_release_year_check
    check (
      release_year is null
      or release_year between 1000 and 3000
    ),

  constraint books_page_count_check
    check (
      page_count is null
      or page_count > 0
    )

);


-- ============================================================
-- 6. UNIQUE BOOK IDENTIFIERS
-- ============================================================

create unique index if not exists idx_books_isbn_10_unique
on public.books(isbn_10)
where isbn_10 is not null
and isbn_10 <> '';


create unique index if not exists idx_books_isbn_13_unique
on public.books(isbn_13)
where isbn_13 is not null
and isbn_13 <> '';


create unique index if not exists idx_books_google_books_unique
on public.books(google_books_id)
where google_books_id is not null
and google_books_id <> '';


create unique index if not exists idx_books_open_library_unique
on public.books(open_library_id)
where open_library_id is not null
and open_library_id <> '';


-- ============================================================
-- 7. BOOK IMAGES
-- ============================================================

create table if not exists public.book_images (

  id uuid primary key
    default gen_random_uuid(),

  book_id uuid not null
    references public.books(id)
    on delete cascade,

  image_url text not null,

  storage_path text,

  image_type public.book_image_type
    not null
    default 'OTHER',

  is_primary boolean
    not null
    default false,

  sort_order integer
    not null
    default 0,

  created_at timestamptz
    not null
    default now()

);


-- ============================================================
-- 8. USER BOOKS
-- ============================================================
-- Personal relationship between user and book.
--
-- One user cannot add the same book twice.
-- ============================================================

create table if not exists public.user_books (

  id uuid primary key
    default gen_random_uuid(),

  user_id uuid not null
    references public.profiles(id)
    on delete cascade,

  book_id uuid not null
    references public.books(id)
    on delete cascade,

  status public.book_status
    not null
    default 'OWNED',

  rating numeric(2,1),

  purchase_price numeric(12,0),

  purchase_date date,

  purchase_store text,

  started_reading_at date,

  finished_reading_at date,

  current_page integer
    not null
    default 0,

  notes text,

  created_at timestamptz
    not null
    default now(),

  updated_at timestamptz
    not null
    default now(),

  constraint user_books_rating_check
    check (
      rating is null
      or rating between 0 and 5
    ),

  constraint user_books_purchase_price_check
    check (
      purchase_price is null
      or purchase_price >= 0
    ),

  constraint user_books_current_page_check
    check (
      current_page >= 0
    ),

  constraint user_books_unique_user_book
    unique (user_id, book_id)

);


-- ============================================================
-- 13. INDEXES
-- ============================================================

create index if not exists idx_books_title
on public.books(title);

create index if not exists idx_books_author
on public.books(author);

create index if not exists idx_books_isbn_10
on public.books(isbn_10);

create index if not exists idx_books_isbn_13
on public.books(isbn_13);

create index if not exists idx_books_google_books_id
on public.books(google_books_id);

create index if not exists idx_books_open_library_id
on public.books(open_library_id);


create index if not exists idx_user_books_user_id
on public.user_books(user_id);

create index if not exists idx_user_books_book_id
on public.user_books(book_id);

create index if not exists idx_user_books_status
on public.user_books(user_id, status);

create index if not exists idx_user_books_created_at
on public.user_books(
  user_id,
  created_at desc
);


create index if not exists idx_book_images_book_id
on public.book_images(book_id);


```
