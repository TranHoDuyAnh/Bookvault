-- ============================================================
-- HOMEBASE
-- Supabase Database Schema
--
-- Features:
-- - Supabase Auth integration
-- - Profiles
-- - Books
-- - Personal library
-- - Book images
-- - RLS
-- - Private Storage
-- ============================================================


-- ============================================================
-- 1. EXTENSIONS
-- ============================================================

create extension if not exists "pgcrypto";


-- ============================================================
-- 2. ENUMS
-- ============================================================

do $$
begin

  if not exists (
    select 1
    from pg_type
    where typname = 'book_status'
  ) then

    create type public.book_status as enum (
      'WISHLIST',
      'OWNED',
      'READING',
      'READ',
      'DROPPED'
    );

  end if;


  if not exists (
    select 1
    from pg_type
    where typname = 'book_image_type'
  ) then

    create type public.book_image_type as enum (
      'COVER',
      'BACK_COVER',
      'SPINE',
      'ISBN',
      'OTHER'
    );

  end if;

end
$$;


-- ============================================================
-- 3. COMMON UPDATED_AT FUNCTION
-- ============================================================

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin

  new.updated_at = now();

  return new;

end;
$$;


-- ============================================================
-- 4. PROFILES
-- ============================================================

create table if not exists public.profiles (

  id uuid primary key
    references auth.users(id)
    on delete cascade,

  display_name text,

  avatar_url text,

  created_at timestamptz
    not null
    default now(),

  updated_at timestamptz
    not null
    default now()

);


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


-- ============================================================
-- 28. AUTH USER PROFILE SYNC
-- ============================================================
-- Optional helper function for updating profile from metadata.
-- ============================================================

create or replace function public.sync_profile_from_auth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin

  update public.profiles

  set

    display_name = coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      display_name
    ),

    avatar_url = coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      avatar_url
    ),

    updated_at = now()

  where id = new.id;

  return new;

end;
$$;


drop trigger if exists on_auth_user_updated
on auth.users;

create trigger on_auth_user_updated

after update
on auth.users

for each row

execute function public.sync_profile_from_auth();


-- ============================================================
-- 19. LIFE MAINTENANCE (BAO TRI CUOC SONG)
-- ============================================================

create table if not exists public.maintenance_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  category text not null default 'OTHER' check (
    category in (
      'PERSONAL_CARE',
      'LAUNDRY',
      'CLEANING',
      'VEHICLE',
      'TECH',
      'HEALTH',
      'SUBSCRIPTION',
      'OTHER'
    )
  ),
  recurrence_mode text not null default 'AFTER_COMPLETION' check (
    recurrence_mode in ('AFTER_COMPLETION', 'FIXED_CALENDAR', 'USAGE_BASED')
  ),
  interval_value integer not null default 30 check (interval_value > 0),
  interval_unit text not null default 'DAY' check (
    interval_unit in ('DAY', 'WEEK', 'MONTH', 'YEAR')
  ),
  remind_before_days integer not null default 3 check (remind_before_days >= 0),
  last_done_at date,
  next_due_at date not null,
  snoozed_until date,
  vehicle_name text,
  interval_km integer check (interval_km is null or interval_km > 0),
  last_odo integer check (last_odo is null or last_odo >= 0),
  current_odo integer check (current_odo is null or current_odo >= 0),
  estimated_cost numeric(12,0) check (estimated_cost is null or estimated_cost >= 0),
  provider_name text,
  provider_contact text,
  auto_renew boolean not null default false,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.maintenance_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.maintenance_items(id) on delete cascade,
  done_at date not null default current_date,
  cost numeric(12,0) check (cost is null or cost >= 0),
  odo_at_done integer check (odo_at_done is null or odo_at_done >= 0),
  provider_name text,
  rating integer check (rating is null or (rating >= 1 and rating <= 5)),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_maintenance_items_user_due
  on public.maintenance_items (user_id, is_active, next_due_at);

create index if not exists idx_maintenance_logs_item_done
  on public.maintenance_logs (item_id, done_at desc);

create index if not exists idx_maintenance_logs_user_done
  on public.maintenance_logs (user_id, done_at desc);

drop trigger if exists maintenance_items_updated_at on public.maintenance_items;
create trigger maintenance_items_updated_at
  before update on public.maintenance_items
  for each row
  execute function public.handle_updated_at();

alter table public.maintenance_items enable row level security;
alter table public.maintenance_logs enable row level security;

create policy "Users manage own maintenance_items"
  on public.maintenance_items for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own maintenance_logs"
  on public.maintenance_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================
-- 20. WEB PUSH SUBSCRIPTIONS (IPHONE / PWA NOTIFICATIONS)
-- ============================================================

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_user
  on public.push_subscriptions (user_id);

drop trigger if exists push_subscriptions_updated_at on public.push_subscriptions;
create trigger push_subscriptions_updated_at
  before update on public.push_subscriptions
  for each row
  execute function public.handle_updated_at();

alter table public.push_subscriptions enable row level security;

create policy "Users manage own push_subscriptions"
  on public.push_subscriptions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================
-- 21. ANTI-BURNOUT RHYTHM TRACKER (NHIP SONG)
-- ============================================================

create table if not exists public.rhythm_habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  weekly_target integer not null default 5 check (weekly_target >= 1 and weekly_target <= 7),
  color text not null default 'emerald' check (
    color in ('emerald', 'blue', 'violet', 'amber', 'rose')
  ),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rhythm_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  habit_id uuid not null references public.rhythm_habits(id) on delete cascade,
  log_date date not null,
  status text not null default 'DONE' check (status in ('DONE', 'REST')),
  note text,
  created_at timestamptz not null default now(),
  unique (habit_id, log_date)
);

create index if not exists idx_rhythm_habits_user
  on public.rhythm_habits (user_id, is_active, sort_order);

create index if not exists idx_rhythm_logs_user_date
  on public.rhythm_logs (user_id, log_date desc);

create index if not exists idx_rhythm_logs_habit_date
  on public.rhythm_logs (habit_id, log_date desc);

drop trigger if exists rhythm_habits_updated_at on public.rhythm_habits;
create trigger rhythm_habits_updated_at
  before update on public.rhythm_habits
  for each row
  execute function public.handle_updated_at();

alter table public.rhythm_habits enable row level security;
alter table public.rhythm_logs enable row level security;

create policy "Users manage own rhythm_habits"
  on public.rhythm_habits for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own rhythm_logs"
  on public.rhythm_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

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

-- ============================================================
-- 23. MULTIPLE WEIGHT READINGS PER DAY
-- Existing installs can run this section alone in Supabase SQL Editor.
-- Legacy rows keep their original dates and have no known measurement time.
-- ============================================================

begin;

alter table public.body_metrics
  add column if not exists measured_at timestamptz;

alter table public.body_metrics
  drop constraint if exists body_metrics_user_id_metric_date_key;

commit;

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

-- ============================================================
-- 28. KHÔNG GIAN CÁ NHÂN
-- Existing installs can run this section alone in Supabase SQL Editor.
-- Requires public.handle_updated_at() from the base schema.
-- ============================================================

begin;

create table if not exists public.workspace_setup (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.workspace_spaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

create unique index if not exists workspace_space_name_idx
  on public.workspace_spaces (user_id, lower(btrim(name)));

create table if not exists public.workspace_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  space_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  foreign key (user_id, space_id) references public.workspace_spaces (user_id, id) on delete cascade,
  unique (user_id, space_id, id)
);

create unique index if not exists workspace_folder_name_idx
  on public.workspace_folders (user_id, space_id, lower(btrim(name)));

create or replace function public.workspace_fold(value text)
returns text language sql immutable strict set search_path = ''
as $$
  select translate(lower(normalize(value)), 'àáâãèéêìíîòóôõùúûýăĕĩĭŏũŭŷơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹđÀÁÂÃÈÉÊÌÍÎÒÓÔÕÙÚÛÝĂĔĨĬŎŨŬŶƠƯẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼẾỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸĐ', 'aaaaeeeiiioooouuuyaeiiouuyouaaaaaaaaaaaaeeeeeeeeiioooooooooooouuuuuuuyyyydaaaaeeeiiioooouuuyaeiiouuyouaaaaaaaaaaaaeeeeeeeeiioooooooooooouuuuuuuyyyyd');
$$;

create or replace function public.workspace_search_vector(title text, body text, tags text[])
returns tsvector language sql immutable strict set search_path = ''
as $$
  select to_tsvector('pg_catalog.simple', public.workspace_fold(title || ' ' || body || ' ' || array_to_string(tags, ' ')));
$$;

create table if not exists public.workspace_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  space_id uuid not null,
  folder_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null default '' check (char_length(body) <= 120000),
  kind text not null default 'NOTE' check (kind in ('NOTE', 'IDEA', 'WORK_LOG', 'MEETING', 'KNOWLEDGE', 'ACHIEVEMENT', 'PLAN')),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  is_pinned boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_document tsvector generated always as (public.workspace_search_vector(title, body, tags)) stored,
  foreign key (user_id, space_id) references public.workspace_spaces (user_id, id) on delete no action,
  foreign key (user_id, space_id, folder_id)
    references public.workspace_folders (user_id, space_id, id) on delete set null (folder_id)
);

create index if not exists workspace_notes_scope_idx
  on public.workspace_notes (user_id, space_id, folder_id, is_archived, updated_at desc);
create index if not exists workspace_notes_search_idx on public.workspace_notes using gin (search_document);

create table if not exists public.workspace_career (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('JOB', 'SKILL', 'ACHIEVEMENT', 'SALARY', 'REVIEW')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  organization text check (char_length(organization) <= 160),
  start_on date check (start_on between date '1900-01-01' and date '9999-12-31'),
  end_on date check (end_on between date '1900-01-01' and date '9999-12-31'),
  amount bigint check (amount between 1 and 999999999999),
  score integer check (score between 1 and 5),
  details text not null default '' check (char_length(details) <= 12000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_on is null or (start_on is not null and end_on >= start_on)),
  check (kind <> 'SALARY' or (amount is not null and start_on is not null)),
  check (kind = 'SALARY' or amount is null),
  check (kind in ('SKILL', 'REVIEW') or score is null)
);

create index if not exists workspace_career_scope_idx
  on public.workspace_career (user_id, kind, start_on desc, created_at desc);

drop trigger if exists workspace_notes_updated_at on public.workspace_notes;
create trigger workspace_notes_updated_at before update on public.workspace_notes for each row execute function public.handle_updated_at();
drop trigger if exists workspace_career_updated_at on public.workspace_career;
create trigger workspace_career_updated_at before update on public.workspace_career for each row execute function public.handle_updated_at();

do $$
declare
  table_name text;
begin
  foreach table_name in array array['workspace_setup', 'workspace_spaces', 'workspace_folders', 'workspace_notes', 'workspace_career']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select, insert on public.%I to authenticated', table_name);
    if table_name <> 'workspace_setup' then
      execute format('grant update, delete on public.%I to authenticated', table_name);
    end if;
    execute format('drop policy if exists workspace_owner on public.%I', table_name);
    execute format('create policy workspace_owner on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', table_name);
  end loop;
end;
$$;

create or replace function public.workspace_seed_spaces()
returns void language plpgsql security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null then return; end if;
  insert into public.workspace_setup (user_id) values (owner_id) on conflict do nothing;
  if found then
    insert into public.workspace_spaces (user_id, name)
    select owner_id, name from (values ('Cá nhân'), ('Công việc'), ('Sự nghiệp'), ('Dự án')) as seeds(name)
    on conflict do nothing;
  end if;
end;
$$;

create or replace function public.workspace_find_notes(
  p_query text default '', p_space uuid default null, p_folder uuid default null,
  p_kind text default null, p_tag text default null, p_archived boolean default false,
  p_sort text default 'updated', p_offset integer default 0, p_limit integer default 31
)
returns table (
  id uuid, space_id uuid, folder_id uuid, title text, kind text, tags text[],
  is_pinned boolean, is_archived boolean, updated_at timestamptz, snippet text
)
language sql stable security invoker set search_path = ''
as $$
  select n.id, n.space_id, n.folder_id, n.title, n.kind, n.tags,
         n.is_pinned, n.is_archived, n.updated_at, left(n.body, 180)
  from public.workspace_notes n
  where n.user_id = (select auth.uid())
    and n.is_archived = p_archived
    and (p_space is null or n.space_id = p_space)
    and (p_folder is null or n.folder_id = p_folder)
    and (p_kind is null or n.kind = p_kind)
    and (p_tag is null or exists (select 1 from unnest(n.tags) as t(value) where public.workspace_fold(t.value) = public.workspace_fold(p_tag)))
    and (btrim(p_query) = '' or n.search_document @@ plainto_tsquery('pg_catalog.simple', public.workspace_fold(p_query)))
  order by n.is_pinned desc,
           case when p_sort = 'title' then public.workspace_fold(n.title) end,
           case when p_sort = 'created' then n.created_at end desc,
           n.updated_at desc, n.id
  offset greatest(0, p_offset)
  limit least(101, greatest(1, p_limit));
$$;

revoke execute on function public.workspace_seed_spaces() from public, anon;
revoke execute on function public.workspace_find_notes(text, uuid, uuid, text, text, boolean, text, integer, integer) from public, anon;
grant execute on function public.workspace_seed_spaces() to authenticated;
grant execute on function public.workspace_find_notes(text, uuid, uuid, text, text, boolean, text, integer, integer) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('workspace-images', 'workspace-images', false, 8388608, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update
set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists workspace_images_read on storage.objects;
create policy workspace_images_read on storage.objects for select to authenticated
  using (bucket_id = 'workspace-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists workspace_images_upload on storage.objects;
create policy workspace_images_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'workspace-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists workspace_images_remove on storage.objects;
create policy workspace_images_remove on storage.objects for delete to authenticated
  using (bucket_id = 'workspace-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;

-- ============================================================
-- END
