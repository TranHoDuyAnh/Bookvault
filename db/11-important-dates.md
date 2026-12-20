# Ngày quan trọng

Tạo bảng ngày quan trọng và thêm lựa chọn lịch âm cùng cấu hình nhắc.

**Yêu cầu trước khi chạy**

[01 — Nền tảng và hồ sơ](./01-foundation.md).

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
-- ============================================================
-- 24. IMPORTANT DATES: VIETNAMESE LUNAR RECURRENCE AND REMINDER SETTINGS
-- Existing installs can run this section alone in Supabase SQL Editor.
-- event_date is the Gregorian date of the original event in both calendars.
-- ============================================================

begin;

create table if not exists public.important_dates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  event_date date not null,
  is_recurring boolean not null default true,
  category text not null default 'BIRTHDAY'
    check (category in ('BIRTHDAY', 'ANNIVERSARY', 'REMINDER', 'HOLIDAY', 'OTHER')),
  person_name text,
  notes text,
  reminder_days_before integer not null default 7 check (reminder_days_before >= 0),
  created_at timestamptz not null default now()
);

alter table public.important_dates
  add column if not exists calendar_system text not null default 'SOLAR'
    check (calendar_system in ('SOLAR', 'LUNAR')),
  add column if not exists reminder_enabled boolean not null default true;

create index if not exists idx_important_dates_user_date
  on public.important_dates (user_id, event_date);

alter table public.important_dates enable row level security;

drop policy if exists "Users manage own important_dates" on public.important_dates;
create policy "Users manage own important_dates"
  on public.important_dates for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

commit;

```
