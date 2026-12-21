# Thu chi

Tạo danh mục và lưu giao dịch thu chi theo người dùng.

**Yêu cầu trước khi chạy**

Dự án Supabase có sẵn schema `auth`.

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
-- ============================================================
-- 25. TIỀN CÁ NHÂN
-- Existing installs can run this section alone in Supabase SQL Editor.
-- ============================================================

begin;

create table if not exists public.money_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  kind text not null check (kind in ('INCOME', 'EXPENSE')),
  color text not null check (color ~ '^#[[:xdigit:]]{6}$'),
  icon text not null check (icon ~ '^[a-z][a-z0-9-]{0,31}$'),
  template_key text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, template_key),
  unique (user_id, id, kind)
);

create unique index if not exists money_categories_unique_name
  on public.money_categories (user_id, kind, lower(btrim(name))) where not is_archived;

create table if not exists public.money_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null,
  kind text not null check (kind in ('INCOME', 'EXPENSE')),
  amount bigint not null check (amount between 1 and 999999999999),
  entry_date date not null check (entry_date between date '1900-01-01' and date '9999-12-31'),
  note text check (char_length(note) <= 250),
  created_at timestamptz not null default now(),
  foreign key (user_id, category_id, kind)
    references public.money_categories (user_id, id, kind) on delete cascade
);

create index if not exists money_entries_month
  on public.money_entries (user_id, entry_date desc, created_at desc, id desc);
create index if not exists money_entries_category
  on public.money_entries (user_id, category_id, kind);

alter table public.money_categories enable row level security;
alter table public.money_entries enable row level security;

revoke all on public.money_categories, public.money_entries from anon, public, authenticated;
grant select, insert, update on public.money_categories to authenticated;
grant select, insert, update, delete on public.money_entries to authenticated;

drop policy if exists "Users manage own money_categories" on public.money_categories;
create policy "Users manage own money_categories"
  on public.money_categories for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own money_entries" on public.money_entries;
create policy "Users manage own money_entries"
  on public.money_entries for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

commit;

```
