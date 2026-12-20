# Tủ sách — trigger và RLS

Tạo trigger cập nhật thời gian, trigger tạo hồ sơ khi đăng ký và các chính sách RLS cho hồ sơ và Tủ sách.

**Yêu cầu trước khi chạy**

[01 — Nền tảng và hồ sơ](./01-foundation.md) và [02 — Tủ sách](./02-library-tables.md).

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
-- ============================================================
-- 14. UPDATED_AT TRIGGERS
-- ============================================================

drop trigger if exists books_updated_at
on public.books;

create trigger books_updated_at

before update
on public.books

for each row

execute function public.handle_updated_at();


drop trigger if exists profiles_updated_at
on public.profiles;

create trigger profiles_updated_at

before update
on public.profiles

for each row

execute function public.handle_updated_at();


drop trigger if exists user_books_updated_at
on public.user_books;

create trigger user_books_updated_at

before update
on public.user_books

for each row

execute function public.handle_updated_at();


-- ============================================================
-- 15. AUTO CREATE PROFILE
-- ============================================================
-- When a user registers through Supabase Auth:
--
-- auth.users
--      ↓
-- handle_new_user()
--      ↓
-- profiles
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin

  insert into public.profiles (
    id,
    display_name,
    avatar_url
  )

  values (
    new.id,

    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name'
    ),

    new.raw_user_meta_data ->> 'avatar_url'
  )

  on conflict (id)
  do nothing;

  return new;

end;
$$;


drop trigger if exists on_auth_user_created
on auth.users;

create trigger on_auth_user_created

after insert
on auth.users

for each row

execute function public.handle_new_user();


-- ============================================================
-- 16. ENABLE RLS
-- ============================================================

alter table public.profiles
enable row level security;

alter table public.books
enable row level security;

alter table public.book_images
enable row level security;

alter table public.user_books
enable row level security;


-- ============================================================
-- 17. PROFILES RLS
-- ============================================================

drop policy if exists "Users can view own profile"
on public.profiles;

create policy "Users can view own profile"

on public.profiles

for select

to authenticated

using (
  id = auth.uid()
);


drop policy if exists "Users can update own profile"
on public.profiles;

create policy "Users can update own profile"

on public.profiles

for update

to authenticated

using (
  id = auth.uid()
)

with check (
  id = auth.uid()
);


-- ============================================================
-- 18. BOOKS RLS
-- ============================================================
-- Books are global metadata.
--
-- Authenticated users:
-- SELECT
-- INSERT
--
-- UPDATE / DELETE:
-- handled by trusted backend/service role.
-- ============================================================

drop policy if exists "Authenticated users can view books"
on public.books;

create policy "Authenticated users can view books"

on public.books

for select

to authenticated

using (true);


drop policy if exists "Authenticated users can create books"
on public.books;

create policy "Authenticated users can create books"

on public.books

for insert

to authenticated

with check (true);


-- ============================================================
-- 19. BOOK IMAGES RLS
-- ============================================================
-- User can only access images belonging to a book
-- that exists in their own library.
-- ============================================================

drop policy if exists "Users can view own book images"
on public.book_images;

create policy "Users can view own book images"

on public.book_images

for select

to authenticated

using (
  exists (
    select 1
    from public.user_books ub
    where ub.book_id = book_images.book_id
      and ub.user_id = auth.uid()
  )
);


drop policy if exists "Users can create own book images"
on public.book_images;

create policy "Users can create own book images"

on public.book_images

for insert

to authenticated

with check (
  exists (
    select 1
    from public.user_books ub
    where ub.book_id = book_images.book_id
      and ub.user_id = auth.uid()
  )
);


drop policy if exists "Users can delete own book images"
on public.book_images;

create policy "Users can delete own book images"

on public.book_images

for delete

to authenticated

using (
  exists (
    select 1
    from public.user_books ub
    where ub.book_id = book_images.book_id
      and ub.user_id = auth.uid()
  )
);


-- ============================================================
-- 20. USER BOOKS RLS
-- ============================================================

drop policy if exists "Users can view own books"
on public.user_books;

create policy "Users can view own books"

on public.user_books

for select

to authenticated

using (
  user_id = auth.uid()
);


drop policy if exists "Users can add books to own library"
on public.user_books;

create policy "Users can add books to own library"

on public.user_books

for insert

to authenticated

with check (
  user_id = auth.uid()
);


drop policy if exists "Users can update own books"
on public.user_books;

create policy "Users can update own books"

on public.user_books

for update

to authenticated

using (
  user_id = auth.uid()
)

with check (
  user_id = auth.uid()
);


drop policy if exists "Users can delete own books"
on public.user_books;

create policy "Users can delete own books"

on public.user_books

for delete

to authenticated

using (
  user_id = auth.uid()
);


```
