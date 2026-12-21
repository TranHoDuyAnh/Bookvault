begin;

create table if not exists public.personal_debt_timing (
  user_id uuid primary key references auth.users(id) on delete cascade,
  statement_day smallint not null default 20 check (statement_day between 1 and 31),
  card_due_day smallint not null default 5 check (card_due_day between 1 and 31),
  payday smallint not null default 5 check (payday between 1 and 31)
);

alter table public.personal_debt_timing enable row level security;
revoke all on public.personal_debt_timing from public, anon, authenticated;
grant select, insert, update on public.personal_debt_timing to authenticated;
drop policy if exists personal_debt_timing_owner on public.personal_debt_timing;
create policy personal_debt_timing_owner on public.personal_debt_timing for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
commit;
