# Thể hình

Tạo mẫu buổi tập, phiên tập, các set và số đo cơ thể.

**Yêu cầu trước khi chạy**

[01 — Nền tảng và hồ sơ](./01-foundation.md). Cài mới hoặc bổ sung tính năng cân nhiều lần mỗi ngày thì chạy tiếp [10 — Nhiều lần cân trong ngày](./10-fitness-weight-readings.md).

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
-- ============================================================
-- 22. WORKOUT LOG (SO TAP) + BODY METRICS
-- Run in Supabase SQL Editor. Safe to re-run.
-- Requires: public.profiles and public.handle_updated_at() from the base schema.
-- ============================================================

-- Workout templates (kiểu buổi tập). Bài tập nằm trong cột jsonb `items`:
-- [{ "name": "Dumbbell Squat", "sets": 3, "repMin": 12, "repMax": 15,
--    "seconds": null, "weightKg": 8.5, "restSeconds": 120, "notes": "" }]
create table if not exists public.workout_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  kind text not null default 'STRENGTH' check (kind in ('STRENGTH', 'CIRCUIT')),
  rounds integer not null default 1 check (rounds between 1 and 20),
  slot text not null default 'ANY' check (slot in ('MORNING', 'EVENING', 'ANY')),
  -- ISO weekdays: 1 = Monday ... 7 = Sunday
  weekdays smallint[] not null default '{}'
    check (weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  notes text,
  items jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per training session. `plan` is a snapshot of the template at start time,
-- so editing a template later never rewrites history.
create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  template_id uuid references public.workout_templates(id) on delete set null,
  name text not null,
  session_date date not null default (timezone('Asia/Ho_Chi_Minh', now()))::date,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  plan jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per completed set (or per round of a circuit exercise).
create table if not exists public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid not null references public.workout_sessions(id) on delete cascade,
  item_name text not null,
  set_index integer not null check (set_index >= 1),
  reps integer check (reps is null or reps >= 0),
  seconds integer check (seconds is null or seconds >= 0),
  weight_kg numeric(6, 2) check (weight_kg is null or weight_kg >= 0),
  created_at timestamptz not null default now(),
  unique (session_id, item_name, set_index)
);

-- Body measurements. Older rows have a date only.
create table if not exists public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  metric_date date not null,
  weight_kg numeric(5, 2) check (weight_kg is null or (weight_kg >= 20 and weight_kg <= 400)),
  waist_cm numeric(5, 1) check (waist_cm is null or (waist_cm >= 30 and waist_cm <= 250)),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workout_templates_user
  on public.workout_templates (user_id, is_active, sort_order);

create index if not exists idx_workout_sessions_user_date
  on public.workout_sessions (user_id, session_date desc, started_at desc);

create index if not exists idx_workout_sessions_open
  on public.workout_sessions (user_id) where finished_at is null;

create index if not exists idx_workout_sets_session
  on public.workout_sets (session_id);

create index if not exists idx_workout_sets_user_item
  on public.workout_sets (user_id, item_name, created_at desc);

create index if not exists idx_body_metrics_user_date
  on public.body_metrics (user_id, metric_date desc);

drop trigger if exists workout_templates_updated_at on public.workout_templates;
create trigger workout_templates_updated_at
  before update on public.workout_templates
  for each row
  execute function public.handle_updated_at();

drop trigger if exists workout_sessions_updated_at on public.workout_sessions;
create trigger workout_sessions_updated_at
  before update on public.workout_sessions
  for each row
  execute function public.handle_updated_at();

drop trigger if exists body_metrics_updated_at on public.body_metrics;
create trigger body_metrics_updated_at
  before update on public.body_metrics
  for each row
  execute function public.handle_updated_at();

alter table public.workout_templates enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_sets enable row level security;
alter table public.body_metrics enable row level security;

drop policy if exists "Users manage own workout_templates" on public.workout_templates;
create policy "Users manage own workout_templates"
  on public.workout_templates for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own workout_sessions" on public.workout_sessions;
create policy "Users manage own workout_sessions"
  on public.workout_sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own workout_sets" on public.workout_sets;
create policy "Users manage own workout_sets"
  on public.workout_sets for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own body_metrics" on public.body_metrics;
create policy "Users manage own body_metrics"
  on public.body_metrics for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

```
