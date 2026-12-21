begin;

create table if not exists public.budget_fund_defaults (
  id text primary key,
  name text not null,
  position integer not null,
  template_amount bigint not null check (template_amount between 0 and 999999999999)
);
insert into public.budget_fund_defaults (id, name, position, template_amount) values
  ('DEBT', 'Trả nợ', 1, 2258154),
  ('LIVING', 'Sinh hoạt', 2, 4400000),
  ('RESERVE', 'Dự phòng', 3, 500000),
  ('SAVINGS', 'Tiết kiệm', 4, 241846)
on conflict (id) do nothing;

create table if not exists public.personal_budget_funds (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null default gen_random_uuid()::text,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  position integer not null default 100,
  primary key (user_id, id)
);
create unique index if not exists personal_budget_funds_name_idx
  on public.personal_budget_funds (user_id, lower(btrim(name)));

alter table public.personal_budget_funds enable row level security;
revoke all on public.personal_budget_funds from public, anon, authenticated;
grant select on public.personal_budget_funds to authenticated;
drop policy if exists personal_budget_funds_owner on public.personal_budget_funds;
create policy personal_budget_funds_owner on public.personal_budget_funds for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.budget_fund_defaults from public, anon, authenticated;
grant select on public.budget_fund_defaults to authenticated;

insert into public.personal_budget_funds (user_id, id, name, position)
select u.id, f.id, f.name, f.position from auth.users u cross join public.budget_fund_defaults f
on conflict (user_id, id) do nothing;

alter table public.money_entries drop constraint if exists money_entries_budget_fund_check;
alter table public.money_entries add constraint money_entries_budget_fund_check
  check (budget_fund is null or kind = 'EXPENSE');
alter table public.money_entries drop constraint if exists money_entries_budget_fund_owner_fkey;
alter table public.money_entries add constraint money_entries_budget_fund_owner_fkey
  foreign key (user_id, budget_fund) references public.personal_budget_funds (user_id, id) deferrable initially deferred;

alter table public.personal_budgets add column if not exists allocations jsonb;
-- Move early installs' four columns into the same allocation map used by custom funds.
do $$
begin
  if exists (select from information_schema.columns
      where table_schema = 'public' and table_name = 'personal_budgets' and column_name = 'debt_amount') then
    update public.personal_budgets set allocations = jsonb_build_object(
      'DEBT', debt_amount, 'LIVING', living_amount, 'RESERVE', reserve_amount, 'SAVINGS', savings_amount
    ) where allocations is null;
  end if;
end;
$$;
alter table public.personal_budgets alter column allocations set default '{}'::jsonb;
alter table public.personal_budgets alter column allocations set not null;
alter table public.personal_budgets drop constraint if exists personal_budgets_checked_check;
alter table public.personal_budgets drop constraint if exists personal_budgets_allocations_check;
alter table public.personal_budgets add constraint personal_budgets_allocations_check check (jsonb_typeof(allocations) = 'object');

drop function if exists public.personal_budget_save(date,bigint,bigint,bigint,bigint,bigint,bigint);
alter table public.personal_budgets drop column if exists debt_amount, drop column if exists living_amount,
  drop column if exists reserve_amount, drop column if exists savings_amount;

create or replace function public.personal_budget_fund_catalog()
returns setof public.personal_budget_funds language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  insert into public.personal_budget_funds (user_id, id, name, position)
    select owner_id, d.id, d.name, d.position from public.budget_fund_defaults d
    on conflict (user_id, id) do nothing;
  return query select f.* from public.personal_budget_funds f where f.user_id = owner_id order by f.position, f.name, f.id;
end;
$$;

create or replace function public.personal_budget_add_fund(p_name text)
returns void language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  perform public.personal_budget_fund_catalog();
  insert into public.personal_budget_funds (user_id, name) values (owner_id, btrim(p_name));
end;
$$;

create or replace function public.personal_budget_template(p_start date)
returns setof public.personal_budgets language sql stable security invoker set search_path = ''
as $$
  select auth.uid(), p_start,
    (select coalesce(sum(template_amount), 0)::bigint from public.budget_fund_defaults), null::bigint,
    array[]::text[], 0::bigint, (select coalesce(jsonb_object_agg(id, template_amount), '{}'::jsonb) from public.budget_fund_defaults)
  where p_start in (date '2027-01-05', date '2027-02-05', date '2027-03-05');
$$;

create or replace function public.personal_budget_snapshot(p_start date)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'plan', coalesce(
      (select to_jsonb(b) - 'user_id' - 'period_start' from public.personal_budgets b
        where b.user_id = auth.uid() and b.period_start = p_start),
      (select to_jsonb(b) - 'user_id' - 'period_start' from public.personal_budget_template(p_start) b)
    ),
    'spent', coalesce((select jsonb_object_agg(fund, amount) from (
      select budget_fund as fund, sum(amount)::text as amount
      from public.money_entries
      where user_id = auth.uid() and budget_fund is not null
        and entry_date >= p_start and entry_date < (p_start + interval '1 month')::date
      group by budget_fund
    ) totals), '{}'::jsonb)
  );
$$;

create or replace function public.personal_budget_save(
  p_start date, p_expected bigint, p_actual bigint, p_allocations jsonb
)
returns void language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  if jsonb_typeof(p_allocations) is distinct from 'object' then
    raise exception 'Phân bổ quỹ không hợp lệ.' using errcode = '22023';
  end if;
  perform public.personal_budget_fund_catalog();
  if exists (
    select from jsonb_each(p_allocations) as v(fund, amount)
    left join public.personal_budget_funds f on f.user_id = owner_id and f.id = v.fund
    where f.id is null or jsonb_typeof(v.amount) <> 'number' or v.amount::text !~ '^[0-9]{1,12}$'
  ) then
    raise exception 'Kiểm tra tên quỹ và số tiền phân bổ.' using errcode = '22023';
  end if;

  insert into public.personal_budgets (user_id, period_start, expected_salary, actual_salary, allocations)
    values (owner_id, p_start, p_expected, p_actual, p_allocations)
  on conflict (user_id, period_start) do update
    set expected_salary = excluded.expected_salary, actual_salary = excluded.actual_salary, allocations = excluded.allocations,
      checked = array(
        select item from unnest(personal_budgets.checked) as previous(item)
        where case when item = 'SALARY' then personal_budgets.actual_salary is not distinct from excluded.actual_salary
          else coalesce(personal_budgets.allocations->>item, '0') = coalesce(excluded.allocations->>item, '0') end
      );
end;
$$;

create or replace function public.personal_budget_mark(p_start date, p_item text, p_checked boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  if p_item is null or p_checked is null or (p_item <> 'SALARY' and not exists (
    select from public.personal_budget_funds where user_id = owner_id and id = p_item
  )) then raise exception 'Mục checklist không hợp lệ.' using errcode = '22023'; end if;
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
    select coalesce((plan.allocations->>'LIVING')::bigint, 0) - coalesce(sum(amount), 0) into surplus
    from public.money_entries
    where user_id = owner_id and budget_fund = 'LIVING' and entry_date >= p_start and entry_date < next_start;
    if surplus <= 0 then raise exception 'Quỹ Sinh hoạt không còn dư để chuyển.' using errcode = '22023'; end if;
  end if;
  update public.personal_budgets set savings_transfer = surplus where user_id = owner_id and period_start = p_start;
end;
$$;

create table if not exists public.budget_week_defaults (
  id text primary key,
  name text not null,
  weekly_limit bigint not null check (weekly_limit between 1 and 999999999999),
  position integer not null,
  category_key text unique,
  color text,
  icon text
);
insert into public.budget_week_defaults (id, name, weekly_limit, position, category_key, color, icon) values
  ('MEALS', 'Ăn uống', 450000, 1, 'meals', '#e79b46', 'utensils'),
  ('FUEL', 'Xăng xe', 120000, 2, 'budget-week-fuel', '#5688e9', 'car'),
  ('DRINKS', 'Cà phê, nước uống', 80000, 3, 'budget-week-drinks', '#b58565', 'coffee'),
  ('CARE', 'Chăm sóc cá nhân', 80000, 4, 'budget-week-care', '#db71aa', 'sparkles'),
  ('LEISURE', 'Giải trí, hẹn hò', 100000, 5, 'budget-week-leisure', '#9a82dc', 'heart'),
  ('MISC', 'Chi phí linh tinh', 50000, 6, 'budget-week-misc', '#8796aa', 'tag'),
  ('RESERVE', 'Dự phòng', 100000, 7, null, null, null)
on conflict (id) do nothing;
revoke all on public.budget_week_defaults from public, anon, authenticated;

create or replace function public.personal_budget_week(p_start date)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid := auth.uid();
declare categories_changed boolean;
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  if p_start is null or extract(isodow from p_start) <> 1 then
    raise exception 'Tuần ngân sách bắt đầu vào thứ Hai.' using errcode = '22023';
  end if;

  -- The app initializes the normal ledger categories before loading a budget week.
  insert into public.money_categories (user_id, template_key, kind, name, color, icon)
    select owner_id, d.category_key, 'EXPENSE', d.name, d.color, d.icon from public.budget_week_defaults d
    where d.category_key is not null
      and exists (select from public.money_categories where user_id = owner_id)
      and not exists (
      select from public.money_categories c where c.user_id = owner_id and c.kind = 'EXPENSE'
        and (c.template_key = d.category_key or (not c.is_archived and lower(btrim(c.name)) = lower(d.name)))
    ) on conflict do nothing;
  categories_changed := found;

  return (
    with tagged as (
      select e.amount, e.budget_fund, e.entry_date, c.name as category_name, c.template_key,
        (date_trunc('month', e.entry_date - 4)::date + 4) as cycle_start
      from public.money_entries e join public.money_categories c on c.user_id = e.user_id and c.id = e.category_id
      where e.user_id = owner_id and e.budget_fund is not null
        and e.entry_date >= p_start and e.entry_date < p_start + 7
    ), assigned as (
      select t.*, case when budget_fund = 'RESERVE' then 'RESERVE' else (
        select d.id from public.budget_week_defaults d where d.category_key is not null
          and (d.category_key = t.template_key or lower(d.name) = lower(btrim(t.category_name)))
        order by (d.category_key = t.template_key) desc nulls last, d.position limit 1
      ) end as item
      from tagged t where budget_fund in ('LIVING', 'RESERVE')
    ), usage as (
      select item, sum(amount)::text as spent from assigned group by item
    ), by_cycle as (
      select cycle_start, coalesce(sum(amount) filter (where budget_fund = 'LIVING'), 0)::text as living,
        coalesce(sum(amount) filter (where budget_fund = 'RESERVE'), 0)::text as reserve
      from assigned group by cycle_start
    ), other_funds as (
      select f.id, f.name, sum(t.amount)::text as spent
      from tagged t join public.personal_budget_funds f on f.user_id = owner_id and f.id = t.budget_fund
      where t.budget_fund not in ('LIVING', 'RESERVE')
      group by f.id, f.name
    )
    select jsonb_build_object(
      'items', (select jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'limit', d.weekly_limit,
        'spent', coalesce(u.spent, '0')) order by d.position) from public.budget_week_defaults d left join usage u on u.item = d.id),
      'unassigned', coalesce((select spent from usage where item is null), '0'),
      'cycles', coalesce((select jsonb_object_agg(cycle_start, jsonb_build_object('living', living, 'reserve', reserve)) from by_cycle), '{}'::jsonb),
      'other_funds', coalesce((select jsonb_agg(to_jsonb(o) order by o.name, o.id) from other_funds o), '[]'::jsonb),
      'categories_changed', categories_changed
    )
  );
end;
$$;

revoke execute on function public.personal_budget_fund_catalog(), public.personal_budget_add_fund(text),
  public.personal_budget_save(date,bigint,bigint,jsonb), public.personal_budget_week(date) from public, anon;
grant execute on function public.personal_budget_fund_catalog(), public.personal_budget_add_fund(text),
  public.personal_budget_save(date,bigint,bigint,jsonb), public.personal_budget_week(date) to authenticated;

notify pgrst, 'reload schema';
commit;
