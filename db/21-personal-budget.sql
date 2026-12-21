begin;

alter table public.money_entries add column if not exists budget_fund text;
alter table public.money_entries drop constraint if exists money_entries_budget_fund_check;
alter table public.money_entries add constraint money_entries_budget_fund_check
  check (budget_fund is null or (kind = 'EXPENSE' and budget_fund in ('DEBT', 'LIVING', 'RESERVE', 'SAVINGS')));
create index if not exists money_entries_budget_date_idx on public.money_entries (user_id, entry_date) where budget_fund is not null;

create table if not exists public.personal_budgets (
  user_id uuid not null references auth.users(id) on delete cascade,
  period_start date not null check (period_start between date '1900-01-05' and date '9999-12-05' and extract(day from period_start) = 5),
  expected_salary bigint not null check (expected_salary between 0 and 999999999999),
  actual_salary bigint check (actual_salary between 0 and 999999999999),
  debt_amount bigint not null check (debt_amount between 0 and 999999999999),
  living_amount bigint not null check (living_amount between 0 and 999999999999),
  reserve_amount bigint not null check (reserve_amount between 0 and 999999999999),
  savings_amount bigint not null check (savings_amount between 0 and 999999999999),
  checked text[] not null default '{}' check (checked <@ array['SALARY', 'DEBT', 'LIVING', 'RESERVE', 'SAVINGS']),
  savings_transfer bigint not null default 0 check (savings_transfer between 0 and 999999999999),
  primary key (user_id, period_start)
);

alter table public.personal_budgets enable row level security;
revoke all on public.personal_budgets from public, anon, authenticated;
grant select on public.personal_budgets to authenticated;
drop policy if exists personal_budget_owner on public.personal_budgets;
create policy personal_budget_owner on public.personal_budgets for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.personal_budget_template(p_start date)
returns setof public.personal_budgets language sql stable security invoker set search_path = ''
as $$
  select auth.uid(), p_start, 7400000::bigint, null::bigint, 2258154::bigint, 4400000::bigint,
    500000::bigint, 241846::bigint, array[]::text[], 0::bigint
  where p_start in (date '2027-01-05', date '2027-02-05', date '2027-03-05');
$$;

create or replace function public.personal_budget_snapshot(p_start date)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with tagged as (
    select budget_fund as fund, amount, (entry_date - p_start) / 7 as week_number
    from public.money_entries
    where user_id = auth.uid() and budget_fund is not null
      and entry_date >= p_start and entry_date < (p_start + interval '1 month')::date
  ), totals as (
    select fund, sum(amount)::text as amount from tagged group by fund
  ), weeks as (
    select week_number, sum(amount)::text as amount from tagged where fund = 'LIVING' group by week_number
  )
  select jsonb_build_object(
    'plan', coalesce(
      (select to_jsonb(b) - 'user_id' - 'period_start' from public.personal_budgets b
        where b.user_id = auth.uid() and b.period_start = p_start),
      (select to_jsonb(b) - 'user_id' - 'period_start' from public.personal_budget_template(p_start) b)
    ),
    'spent', coalesce((select jsonb_object_agg(fund, amount) from totals), '{}'::jsonb),
    'living_weeks', (select jsonb_agg(coalesce(weeks.amount, '0') order by week_number)
      from generate_series(0, 4) as indexes(week_number) left join weeks using (week_number))
  );
$$;

create or replace function public.personal_budget_save(
  p_start date, p_expected bigint, p_actual bigint, p_debt bigint, p_living bigint, p_reserve bigint, p_savings bigint
)
returns void language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  insert into public.personal_budgets (user_id, period_start, expected_salary, actual_salary, debt_amount, living_amount, reserve_amount, savings_amount)
    values (owner_id, p_start, p_expected, p_actual, p_debt, p_living, p_reserve, p_savings)
  on conflict (user_id, period_start) do update
    set expected_salary = excluded.expected_salary, actual_salary = excluded.actual_salary, debt_amount = excluded.debt_amount,
      living_amount = excluded.living_amount, reserve_amount = excluded.reserve_amount, savings_amount = excluded.savings_amount,
      checked = array(
        select item from unnest(personal_budgets.checked) as previous(item)
        where case item
          when 'SALARY' then personal_budgets.actual_salary is not distinct from excluded.actual_salary
          when 'DEBT' then personal_budgets.debt_amount = excluded.debt_amount
          when 'LIVING' then personal_budgets.living_amount = excluded.living_amount
          when 'RESERVE' then personal_budgets.reserve_amount = excluded.reserve_amount
          when 'SAVINGS' then personal_budgets.savings_amount = excluded.savings_amount
          else false
        end
      );
end;
$$;

create or replace function public.personal_budget_mark(p_start date, p_item text, p_checked boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  if p_item is null or p_item not in ('SALARY', 'DEBT', 'LIVING', 'RESERVE', 'SAVINGS') or p_checked is null then
    raise exception 'Mục checklist không hợp lệ.' using errcode = '22023';
  end if;
  insert into public.personal_budgets select * from public.personal_budget_template(p_start)
    on conflict (user_id, period_start) do nothing;
  update public.personal_budgets
    set checked = case when p_checked then array_append(array_remove(checked, p_item), p_item)
      else array_remove(checked, p_item) end
    where user_id = owner_id and period_start = p_start;
  if not found then raise exception 'Hãy lập ngân sách cho kỳ lương này trước.' using errcode = '22023'; end if;
end;
$$;

create or replace function public.personal_budget_move_surplus(p_start date, p_move boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  next_start date := (p_start + interval '1 month')::date;
  plan public.personal_budgets%rowtype;
  surplus numeric;
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  if p_start is null or p_move is null or (now() at time zone 'Asia/Ho_Chi_Minh')::date < next_start then
    raise exception 'Chốt phần sinh hoạt còn dư sau khi kỳ lương kết thúc.' using errcode = '22023';
  end if;
  insert into public.personal_budgets select * from public.personal_budget_template(p_start)
    on conflict (user_id, period_start) do nothing;
  select * into plan from public.personal_budgets where user_id = owner_id and period_start = p_start for update;
  if not found then raise exception 'Hãy lập ngân sách cho kỳ lương này trước.' using errcode = '22023'; end if;
  if p_move and plan.savings_transfer > 0 then return; end if;

  surplus := 0;
  if p_move then
    select plan.living_amount - coalesce(sum(amount), 0) into surplus
    from public.money_entries
    where user_id = owner_id and budget_fund = 'LIVING' and entry_date >= p_start and entry_date < next_start;
    if surplus <= 0 then raise exception 'Quỹ Sinh hoạt không còn dư để chuyển.' using errcode = '22023'; end if;
  end if;
  update public.personal_budgets set savings_transfer = surplus where user_id = owner_id and period_start = p_start;
end;
$$;

revoke execute on function public.personal_budget_template(date), public.personal_budget_snapshot(date),
  public.personal_budget_save(date,bigint,bigint,bigint,bigint,bigint,bigint),
  public.personal_budget_mark(date,text,boolean), public.personal_budget_move_surplus(date,boolean) from public, anon;
grant execute on function public.personal_budget_template(date), public.personal_budget_snapshot(date),
  public.personal_budget_save(date,bigint,bigint,bigint,bigint,bigint,bigint),
  public.personal_budget_mark(date,text,boolean), public.personal_budget_move_surplus(date,boolean) to authenticated;

notify pgrst, 'reload schema';
commit;
