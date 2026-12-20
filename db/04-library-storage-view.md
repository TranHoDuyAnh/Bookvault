# Tủ sách — Storage và view

Tạo bucket ảnh sách riêng tư, chính sách truy cập Storage và view `my_library`.

**Yêu cầu trước khi chạy**

[03 — Trigger và RLS](./03-library-triggers-rls.md) và Storage của Supabase.

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
-- ============================================================
-- 25. STORAGE BUCKET
-- ============================================================

insert into storage.buckets (
  id,
  name,
  public
)

values (
  'book-images',
  'book-images',
  false
)

on conflict (id)
do nothing;


-- ============================================================
-- 26. STORAGE RLS
-- ============================================================
--
-- Recommended path:
--
-- book-images/
--   USER_ID/
--     BOOK_ID/
--       cover.jpg
--       back.jpg
--       isbn.jpg
--
-- ============================================================


drop policy if exists "Users can upload book images"
on storage.objects;

create policy "Users can upload book images"

on storage.objects

for insert

to authenticated

with check (

  bucket_id = 'book-images'

  and

  (storage.foldername(name))[1]
    = auth.uid()::text

);


drop policy if exists "Users can view own book images"
on storage.objects;

create policy "Users can view own book images"

on storage.objects

for select

to authenticated

using (

  bucket_id = 'book-images'

  and

  (storage.foldername(name))[1]
    = auth.uid()::text

);


drop policy if exists "Users can update own book images"
on storage.objects;

create policy "Users can update own book images"

on storage.objects

for update

to authenticated

using (

  bucket_id = 'book-images'

  and

  (storage.foldername(name))[1]
    = auth.uid()::text

)

with check (

  bucket_id = 'book-images'

  and

  (storage.foldername(name))[1]
    = auth.uid()::text

);


drop policy if exists "Users can delete own book images"
on storage.objects;

create policy "Users can delete own book images"

on storage.objects

for delete

to authenticated

using (

  bucket_id = 'book-images'

  and

  (storage.foldername(name))[1]
    = auth.uid()::text

);


-- ============================================================
-- 27. LIBRARY VIEW
-- ============================================================

create or replace view public.my_library
with (security_invoker = true)
as

select

  ub.id,

  ub.user_id,

  b.id as book_id,

  b.title,

  b.subtitle,

  b.author,

  b.publisher,

  b.isbn_10,

  b.isbn_13,

  b.language,

  b.release_year,

  b.description,

  b.page_count,

  ub.status,

  ub.rating,

  ub.purchase_price,

  ub.purchase_date,

  ub.purchase_store,

  ub.started_reading_at,

  ub.finished_reading_at,

  ub.current_page,

  b.page_count as total_pages,

  case

    when b.page_count is null
      or b.page_count = 0

    then 0

    else round(
      (
        ub.current_page::numeric
        /
        b.page_count::numeric
      ) * 100,
      1
    )

  end as reading_progress,

  ub.notes,

  ub.created_at,

  ub.updated_at

from public.user_books ub

inner join public.books b
  on b.id = ub.book_id;


```
