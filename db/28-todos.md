# Việc hôm nay

Bảng cho danh sách việc làm một lần trên trang Hôm nay.

**Yêu cầu trước khi chạy**

Supabase Auth.

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
begin;

create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists todos_user_open_idx on public.todos (user_id, done_at, created_at);

alter table public.todos enable row level security;
revoke all on public.todos from anon, public, authenticated;
grant select, insert, delete on public.todos to authenticated;
grant update (done_at) on public.todos to authenticated;

drop policy if exists "Users manage own todos" on public.todos;
create policy "Users manage own todos"
  on public.todos for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

commit;
```
