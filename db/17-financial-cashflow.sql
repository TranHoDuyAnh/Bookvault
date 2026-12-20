begin;

create table if not exists public.money_cash_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  opening_on date not null check (opening_on between date '1900-01-01' and date '9999-12-31'),
  opening_amount bigint not null check (opening_amount between -999999999999 and 999999999999)
);

create table if not exists public.money_spending_limits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period text not null check (period in ('DAY','WEEK','MONTH')),
  category_id uuid,
  category_kind text generated always as ('EXPENSE'::text) stored,
  amount bigint not null check (amount between 1 and 999999999999),
  unique nulls not distinct (user_id, period, category_id),
  foreign key (user_id, category_id, category_kind) references public.money_categories (user_id, id, kind) deferrable initially deferred
);

create table if not exists public.money_schedule_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  kind text not null check (kind in ('INCOME','EXPENSE')),
  category_id uuid not null,
  amount bigint not null check (amount between 1 and 999999999999),
  cadence text not null check (cadence in ('WEEK','MONTH','YEAR')),
  start_on date not null check (start_on between date '1900-01-01' and date '9999-12-31'),
  end_on date check (end_on between start_on and date '9999-12-31'),
  unique (user_id, id),
  foreign key (user_id, category_id, kind) references public.money_categories (user_id, id, kind) deferrable initially deferred
);

create table if not exists public.money_schedule_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  rule_id uuid not null,
  due_on date not null,
  status text not null check (status in ('LINKED','SKIPPED')),
  entry_id uuid unique,
  primary key (user_id, rule_id, due_on),
  check ((status = 'LINKED') = (entry_id is not null)),
  foreign key (user_id, rule_id) references public.money_schedule_rules (user_id, id) on delete no action deferrable initially deferred,
  foreign key (user_id, entry_id) references public.money_entries (user_id, id) on delete cascade
);

do $$
declare relation text;
begin
  foreach relation in array array['money_cash_settings','money_spending_limits','money_schedule_rules','money_schedule_events']
  loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated', relation);
    execute format('grant select on public.%I to authenticated', relation);
    execute format('drop policy if exists money_cash_owner on public.%I', relation);
    execute format('create policy money_cash_owner on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', relation);
  end loop;
end;
$$;
grant insert, update on public.money_cash_settings to authenticated;
grant insert, update, delete on public.money_spending_limits, public.money_schedule_rules to authenticated;

create or replace function public.money_schedule_matches(p_start date, p_end date, p_cadence text, p_due date)
returns boolean language sql immutable set search_path = ''
as $$
  select coalesce(
    p_due >= p_start and (p_end is null or p_due <= p_end)
    and p_due between date '1900-01-01' and date '9999-12-31'
    and case p_cadence
      when 'WEEK' then (p_due - p_start) % 7 = 0
      when 'MONTH' then p_due = (p_start + make_interval(months => diff))::date
      when 'YEAR' then diff % 12 = 0 and p_due = (p_start + make_interval(months => diff))::date
      else false
    end, false)
  from (select ((extract(year from p_due) - extract(year from p_start)) * 12
    + extract(month from p_due) - extract(month from p_start))::integer as diff) delta;
$$;

create or replace function public.money_schedule_guard_rule()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if exists (
    select 1 from public.money_schedule_events e
    where e.user_id = old.user_id and e.rule_id = old.id
    and ((old.kind, old.start_on, old.cadence) is distinct from (new.kind, new.start_on, new.cadence)
      or (new.end_on is not null and new.end_on < e.due_on))
  ) then
    raise exception 'Lịch đã có kỳ được xử lý. Giữ nguyên ngày bắt đầu và tần suất, hoặc tạo lịch mới.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists money_schedule_guard_rule on public.money_schedule_rules;
create trigger money_schedule_guard_rule before update on public.money_schedule_rules
  for each row execute function public.money_schedule_guard_rule();

create or replace function public.money_schedule_guard_entry()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if (new.kind is distinct from old.kind or new.entry_date > (now() at time zone 'Asia/Ho_Chi_Minh')::date)
    and exists (select 1 from public.money_schedule_events e where e.user_id = old.user_id and e.entry_id = old.id)
  then
    raise exception 'Hãy bỏ liên kết giao dịch trong lịch định kỳ trước khi đổi loại hoặc chuyển ngày sang tương lai.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists money_schedule_guard_entry on public.money_entries;
create trigger money_schedule_guard_entry before update of kind, entry_date on public.money_entries
  for each row execute function public.money_schedule_guard_entry();

create or replace function public.money_schedule_resolve(
  p_rule uuid, p_due date, p_action text, p_entry uuid default null,
  p_amount bigint default null, p_paid_on date default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  rule public.money_schedule_rules%rowtype;
  existing public.money_schedule_events%rowtype;
  actual public.money_entries%rowtype;
  today_vn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  select * into rule from public.money_schedule_rules where id = p_rule and user_id = owner_id for update;
  if not found or not public.money_schedule_matches(rule.start_on, rule.end_on, rule.cadence, p_due) then
    raise exception 'Kỳ này không thuộc lịch định kỳ.' using errcode = '22023';
  end if;
  select * into existing from public.money_schedule_events where user_id = owner_id and rule_id = p_rule and due_on = p_due;
  if p_action = 'UNDO' then
    if found and existing.entry_id is distinct from p_entry then
      raise exception 'Kỳ này vừa thay đổi. Hãy mở lại danh sách.' using errcode = '23505';
    end if;
    delete from public.money_schedule_events where user_id = owner_id and rule_id = p_rule and due_on = p_due;
    return null;
  end if;
  if found then
    if (p_action = 'SKIP' and existing.status = 'SKIPPED')
      or (p_action in ('CREATE','LINK') and existing.status = 'LINKED' and existing.entry_id = p_entry) then
      return existing.entry_id;
    end if;
    raise exception 'Kỳ này đã được xử lý. Hãy mở lại danh sách.' using errcode = '23505';
  end if;
  if p_action = 'SKIP' then
    insert into public.money_schedule_events (user_id,rule_id,due_on,status) values (owner_id,p_rule,p_due,'SKIPPED');
    return null;
  end if;
  if p_entry is null or p_action is null or p_action not in ('CREATE','LINK') then
    raise exception 'Chọn giao dịch để ghi nhận.' using errcode = '22023';
  end if;
  if p_action = 'CREATE' then
    if p_amount is null or p_amount not between 1 and 999999999999
      or p_paid_on is null or p_paid_on not between date '1900-01-01' and today_vn
    then raise exception 'Kiểm tra ngày và số tiền đã thu chi.' using errcode = '22023'; end if;
    if not exists (select 1 from public.money_categories c where c.user_id = owner_id
      and c.id = rule.category_id and c.kind = rule.kind and not c.is_archived)
    then raise exception 'Chọn lại danh mục còn hoạt động trong lịch định kỳ.' using errcode = '22023'; end if;
    insert into public.money_entries (id,user_id,category_id,kind,amount,entry_date,note)
    values (p_entry,owner_id,rule.category_id,rule.kind,p_amount,p_paid_on,rule.name);
  else
    select * into actual from public.money_entries where user_id = owner_id and id = p_entry for update;
    if not found or actual.kind <> rule.kind or actual.entry_date > today_vn
      or exists (select 1 from public.money_debt_payments where user_id = owner_id and entry_id = p_entry)
      or exists (select 1 from public.money_schedule_events where user_id = owner_id and entry_id = p_entry)
    then raise exception 'Chọn giao dịch cùng loại, đã phát sinh và chưa được liên kết.' using errcode = '22023'; end if;
  end if;
  insert into public.money_schedule_events (user_id,rule_id,due_on,status,entry_id)
  values (owner_id,p_rule,p_due,'LINKED',p_entry);
  return p_entry;
end;
$$;

create or replace function public.money_cash_snapshot(p_budget_on date, p_days integer)
returns jsonb language sql stable security invoker set search_path = ''
as $$
with vars as (
  select auth.uid() as uid, (now() at time zone 'Asia/Ho_Chi_Minh')::date as today,
    greatest(1,least(90,coalesce(p_days,30))) as days
), dates as (
  select v.*, coalesce(p_budget_on,today) as budget_day, today + days - 1 as forecast_end
  from vars v
), anchor as (
  select s.opening_on, s.opening_amount from public.money_cash_settings s, vars v where s.user_id = v.uid
), ledger_delta as (
  select coalesce(sum(case when e.kind = 'INCOME' then e.amount else -e.amount end),0) as amount
  from public.money_entries e cross join dates d cross join anchor a
  where e.user_id = d.uid and e.entry_date >= a.opening_on and e.entry_date < d.today
), daily as (
  select e.entry_date, coalesce(sum(e.amount) filter (where e.kind = 'INCOME'),0)::text as income,
    coalesce(sum(e.amount) filter (where e.kind = 'EXPENSE'),0)::text as expense
  from public.money_entries e cross join dates d
  where e.user_id = d.uid and e.entry_date between d.today and d.forecast_end
  group by e.entry_date
), budget as (
  select l.id, l.period, l.category_id, l.amount, boundaries.start_on, boundaries.end_on,
    coalesce(sum(e.amount),0)::text as spent
  from public.money_spending_limits l cross join dates d
  cross join lateral (
    select case l.period when 'DAY' then d.budget_day when 'WEEK' then date_trunc('week',d.budget_day)::date
      else date_trunc('month',d.budget_day)::date end as start_on,
      case l.period when 'DAY' then d.budget_day when 'WEEK' then date_trunc('week',d.budget_day)::date + 6
      else (date_trunc('month',d.budget_day) + interval '1 month - 1 day')::date end as end_on
  ) boundaries
  left join public.money_entries e on e.user_id = d.uid and e.kind = 'EXPENSE'
    and (l.category_id is null or e.category_id = l.category_id)
    and e.entry_date between boundaries.start_on and least(boundaries.end_on,d.today)
  where l.user_id = d.uid
  group by l.id, boundaries.start_on, boundaries.end_on
)
select jsonb_build_object(
  'today', (select today from dates),
  'settings', (select to_jsonb(a) from anchor a),
  'opening_today', (select (a.opening_amount + l.amount)::text from anchor a cross join ledger_delta l where a.opening_on <= (select today from dates)),
  'daily', coalesce((select jsonb_agg(to_jsonb(day) order by day.entry_date) from daily day),'[]'),
  'budgets', coalesce((select jsonb_agg(to_jsonb(b) order by b.period,b.category_id,b.id) from budget b),'[]'),
  'rules', coalesce((select jsonb_agg(to_jsonb(r) - 'user_id' order by r.name,r.id) from public.money_schedule_rules r, vars v where r.user_id = v.uid),'[]'),
  'events', coalesce((select jsonb_agg(jsonb_build_object('rule_id',s.rule_id,'due_on',s.due_on,'status',s.status,
    'entry_id',s.entry_id,'entry_date',e.entry_date,'amount',e.amount) order by s.due_on desc,s.rule_id)
    from public.money_schedule_events s left join public.money_entries e on e.user_id = s.user_id and e.id = s.entry_id
    where s.user_id = (select uid from vars)),'[]')
);
$$;

create or replace function public.money_schedule_linkable(p_day date, p_kind text)
returns table (id uuid, amount bigint, note text, entry_date date, category_id uuid)
language sql stable security invoker set search_path = ''
as $$
  select e.id,e.amount,e.note,e.entry_date,e.category_id from public.money_entries e
  where e.user_id = (select auth.uid()) and e.kind = p_kind and e.entry_date = p_day
    and p_day <= (now() at time zone 'Asia/Ho_Chi_Minh')::date
    and not exists (select 1 from public.money_schedule_events s where s.user_id = e.user_id and s.entry_id = e.id)
    and not exists (select 1 from public.money_debt_payments p where p.user_id = e.user_id and p.entry_id = e.id)
  order by e.created_at desc,e.id limit 200;
$$;

revoke execute on function public.money_schedule_resolve(uuid,date,text,uuid,bigint,date) from public, anon;
revoke execute on function public.money_cash_snapshot(date,integer) from public, anon;
revoke execute on function public.money_schedule_linkable(date,text) from public, anon;
grant execute on function public.money_schedule_resolve(uuid,date,text,uuid,bigint,date) to authenticated;
grant execute on function public.money_cash_snapshot(date,integer) to authenticated;
grant execute on function public.money_schedule_linkable(date,text) to authenticated;

commit;
