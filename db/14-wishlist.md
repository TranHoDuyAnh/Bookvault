# Muốn mua

Tạo bảng lưu món muốn mua, giá mục tiêu, tiền để dành và mốc cân nhắc.

**Yêu cầu trước khi chạy**

[01 — Nền tảng và hồ sơ](./01-foundation.md).

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
-- ============================================================
-- 27. MUỐN MUA
-- Existing installs can run this section alone in Supabase SQL Editor.
-- Requires public.handle_updated_at() from the base schema.
-- ============================================================

begin;

create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  priority text not null default 'USEFUL' check (priority in ('NEED_SOON', 'USEFUL', 'NICE_TO_HAVE')),
  status text not null default 'WATCHING' check (status in ('WATCHING', 'PURCHASED', 'DISMISSED')),
  target_price bigint check (target_price between 1 and 999999999999),
  savings_goal bigint check (savings_goal between 1 and 999999999999),
  saved_amount bigint not null default 0 check (saved_amount between 0 and 999999999999),
  purchase_date date check (purchase_date between date '1900-01-01' and date '9999-12-31'),
  review_on date check (review_on between date '1900-01-01' and date '9999-12-31'),
  image_url text check (char_length(image_url) <= 2048 and image_url ~* '^https://[^[:space:]]+$'),
  product_url text check (char_length(product_url) <= 2048 and product_url ~* '^https://[^[:space:]]+$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists wishlist_items_user_created_idx
  on public.wishlist_items (user_id, created_at desc, id);

drop trigger if exists wishlist_items_updated_at on public.wishlist_items;
create trigger wishlist_items_updated_at
  before update on public.wishlist_items
  for each row execute function public.handle_updated_at();

alter table public.wishlist_items enable row level security;
revoke all on public.wishlist_items from anon, public, authenticated;
grant select, insert on public.wishlist_items to authenticated;
grant update (title, priority, status, target_price, savings_goal, saved_amount, purchase_date, review_on, image_url, product_url)
  on public.wishlist_items to authenticated;

drop policy if exists "Users manage own wishlist_items" on public.wishlist_items;
create policy "Users manage own wishlist_items"
  on public.wishlist_items for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

commit;

```
