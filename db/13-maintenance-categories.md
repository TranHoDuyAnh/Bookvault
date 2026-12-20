# Danh mục riêng cho việc định kỳ

Tạo bảng danh mục riêng và liên kết tùy chọn từ việc định kỳ.

**Yêu cầu trước khi chạy**

[06 — Việc định kỳ](./06-maintenance.md).

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
-- ============================================================
-- 26. DANH MỤC RIÊNG CHO VIỆC ĐỊNH KỲ
-- Existing installs can run this section alone in Supabase SQL Editor.
-- ============================================================

begin;

create table if not exists public.maintenance_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  unique (user_id, id)
);

create unique index if not exists maintenance_categories_unique_name
  on public.maintenance_categories (user_id, lower(btrim(name)));

alter table public.maintenance_items
  add column if not exists custom_category_id uuid;

alter table public.maintenance_items
  drop constraint if exists maintenance_items_custom_category_fkey,
  add constraint maintenance_items_custom_category_fkey
    foreign key (user_id, custom_category_id)
    references public.maintenance_categories (user_id, id)
    on delete set null (custom_category_id);

create index if not exists maintenance_items_custom_category_idx
  on public.maintenance_items (user_id, custom_category_id)
  where custom_category_id is not null;

alter table public.maintenance_categories enable row level security;

revoke all on public.maintenance_categories from anon, public, authenticated;
grant select, insert on public.maintenance_categories to authenticated;

drop policy if exists "Users manage own maintenance_categories" on public.maintenance_categories;
create policy "Users manage own maintenance_categories"
  on public.maintenance_categories for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

commit;

```
