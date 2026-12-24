begin;

create table if not exists public.meal_recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  ingredients jsonb not null check (
    jsonb_typeof(ingredients) = 'array'
    and jsonb_array_length(ingredients) between 1 and 40
  ),
  unique (user_id, id)
);

create table if not exists public.meal_plan_entries (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  meal_date date not null,
  recipe_id uuid not null,
  created_at timestamptz not null default now(),
  foreign key (user_id, recipe_id) references public.meal_recipes (user_id, id) on delete cascade
);

create index if not exists meal_plan_entries_user_date_idx on public.meal_plan_entries (user_id, meal_date);
create index if not exists meal_plan_entries_recipe_idx on public.meal_plan_entries (user_id, recipe_id);

create table if not exists public.meal_grocery_checks (
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  item_key text not null check (char_length(item_key) between 1 and 512),
  amount_tag text not null check (char_length(amount_tag) between 1 and 40),
  primary key (user_id, week_start, item_key)
);

alter table public.meal_recipes enable row level security;
alter table public.meal_plan_entries enable row level security;
alter table public.meal_grocery_checks enable row level security;

revoke all on public.meal_recipes, public.meal_plan_entries, public.meal_grocery_checks from public, anon, authenticated;
grant select, insert on public.meal_recipes to authenticated;
grant update (title, ingredients) on public.meal_recipes to authenticated;
grant select, insert, delete on public.meal_plan_entries to authenticated;
grant select, insert, update, delete on public.meal_grocery_checks to authenticated;

drop policy if exists "Users own meal recipes" on public.meal_recipes;
create policy "Users own meal recipes" on public.meal_recipes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users own meal plan entries" on public.meal_plan_entries;
create policy "Users own meal plan entries" on public.meal_plan_entries for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users own meal grocery checks" on public.meal_grocery_checks;
create policy "Users own meal grocery checks" on public.meal_grocery_checks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

commit;
