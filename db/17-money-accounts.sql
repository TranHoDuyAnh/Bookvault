begin;

create table if not exists public.money_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  kind text not null check (kind in ('DAILY', 'DEBT', 'SAVINGS')),
  opening_amount bigint not null default 0,
  is_default boolean not null default false,
  unique (user_id, id),
  unique (user_id, id, kind)
);

create unique index if not exists money_accounts_default_idx on public.money_accounts (user_id) where is_default;

create table if not exists public.money_transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  from_account_id uuid not null,
  to_account_id uuid not null,
  amount bigint not null check (amount between 1 and 999999999999),
  entry_date date not null check (entry_date between date '1900-01-01' and date '9999-12-31'),
  note text check (char_length(note) <= 250),
  check (from_account_id <> to_account_id),
  foreign key (user_id, from_account_id) references public.money_accounts (user_id, id) deferrable initially deferred,
  foreign key (user_id, to_account_id) references public.money_accounts (user_id, id) deferrable initially deferred
);

create index if not exists money_transfers_month on public.money_transfers (user_id, entry_date desc, id desc);
create index if not exists money_transfers_from_idx on public.money_transfers (user_id, from_account_id, entry_date);
create index if not exists money_transfers_to_idx on public.money_transfers (user_id, to_account_id, entry_date);

alter table public.money_accounts enable row level security;
alter table public.money_transfers enable row level security;
revoke all on public.money_accounts, public.money_transfers from public, anon, authenticated;
grant select on public.money_accounts to authenticated;
grant insert (user_id, name, kind, opening_amount), update (name, kind, opening_amount) on public.money_accounts to authenticated;
grant select, insert, update, delete on public.money_transfers to authenticated;
drop policy if exists money_account_owner on public.money_accounts;
create policy money_account_owner on public.money_accounts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists money_transfer_owner on public.money_transfers;
create policy money_transfer_owner on public.money_transfers for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table public.money_entries add column if not exists account_id uuid;
alter table public.money_debts add column if not exists auto_account_id uuid;
alter table public.money_debts add column if not exists next_auto_due_on date;
alter table public.money_debts add column if not exists auto_account_kind text generated always as ('DEBT'::text) stored;
alter table public.money_debt_payments add column if not exists automatic boolean not null default false;

drop trigger if exists money_schedule_guard_entry on public.money_entries;
drop trigger if exists money_plan_guard_entry on public.money_entries;

-- The old running-cash balance was measured at the start of opening_on.
-- Back out the signed history preceding that day so it is only counted once.
do $$
begin
  if to_regclass('public.money_cash_settings') is not null then
    insert into public.money_accounts (user_id, name, kind, is_default, opening_amount)
    select c.user_id, 'Thu chi hằng ngày', 'DAILY', true, c.opening_amount - coalesce((
      select sum(case when e.kind = 'INCOME' then e.amount else -e.amount end)
      from public.money_entries e where e.user_id = c.user_id and e.entry_date < c.opening_on
    ), 0)
    from public.money_cash_settings c
    on conflict (user_id) where is_default do nothing;
  end if;

  insert into public.money_accounts (user_id, name, kind, is_default)
  select distinct user_id, 'Thu chi hằng ngày', 'DAILY', true from public.money_entries
  on conflict (user_id) where is_default do nothing;

  update public.money_entries e set account_id = a.id
  from public.money_accounts a where e.user_id = a.user_id and a.is_default and e.account_id is null;

  if to_regclass('public.money_funds') is not null then
    insert into public.money_accounts (id, user_id, name, kind)
    select id, user_id, name, case when lower(btrim(name)) in ('trả nợ', 'quỹ trả nợ', 'quỹ nợ', 'nợ') then 'DEBT' else 'SAVINGS' end
    from public.money_funds;

    insert into public.money_transfers (user_id, from_account_id, to_account_id, amount, entry_date, note)
    select f.user_id, e.account_id, f.fund_id, f.amount, e.entry_date, 'Phân bổ lương trước đây'
    from public.money_fund_allocations f join public.money_entries e on e.user_id = f.user_id and e.id = f.entry_id;
  end if;
end;
$$;

alter table public.money_entries alter column account_id set not null;
alter table public.money_entries drop constraint if exists money_entries_account_fk;
alter table public.money_entries add constraint money_entries_account_fk
  foreign key (user_id, account_id) references public.money_accounts (user_id, id) deferrable initially deferred;
create index if not exists money_entries_account_idx on public.money_entries (user_id, account_id, entry_date);

alter table public.money_debts drop constraint if exists money_debts_auto_account_fk;
alter table public.money_debts add constraint money_debts_auto_account_fk foreign key (user_id, auto_account_id, auto_account_kind)
  references public.money_accounts (user_id, id, kind) deferrable initially deferred;
alter table public.money_debts drop constraint if exists money_debts_auto_charge_check;
alter table public.money_debts add constraint money_debts_auto_charge_check
  check (auto_account_id is null or (estimated_charge is not null and estimated_charge < planned_payment));
create index if not exists money_debts_auto_idx on public.money_debts (next_auto_due_on, user_id) where auto_account_id is not null;
create unique index if not exists money_debts_automatic_period_idx
  on public.money_debt_payments (user_id, debt_id, due_on) where automatic;

-- Retire the old Supabase features. Keep all entries created or linked by them.
drop function if exists public.money_cash_snapshot(date, integer);
drop function if exists public.money_schedule_linkable(date, text);
drop function if exists public.money_schedule_resolve(uuid, date, text, uuid, bigint, date);
do $$
begin
  if to_regclass('public.money_schedule_rules') is not null then
    drop trigger if exists money_schedule_guard_rule on public.money_schedule_rules;
  end if;
end;
$$;
drop function if exists public.money_schedule_guard_rule();
drop function if exists public.money_schedule_guard_entry();
drop function if exists public.money_schedule_matches(date, date, text, date);
drop table if exists public.money_schedule_events, public.money_schedule_rules, public.money_spending_limits, public.money_cash_settings;

drop function if exists public.money_plan_allocate_salary(uuid, jsonb, uuid, bigint, date);
drop function if exists public.money_plan_snapshot(date);
drop function if exists public.money_plan_record_payment(uuid, uuid, uuid, date, date, bigint, bigint);
drop table if exists public.money_fund_allocations, public.money_funds;
alter table public.money_plan_settings drop column if exists monthly_debt_budget;

create or replace function public.money_today()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date $$;

-- Entry changes and both payment paths share one lock per owner. This prevents an
-- automatic run from applying the same available balance twice across accounts.
create or replace function public.money_lock_owner()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended('money:' || auth.uid()::text, 0));
  end if;
  return null;
end;
$$;

do $$
declare relation text;
begin
  foreach relation in array array['money_accounts', 'money_entries', 'money_transfers', 'money_debts'] loop
    execute format('drop trigger if exists money_lock_owner on public.%I', relation);
    execute format('create trigger money_lock_owner before insert or update or delete on public.%I
      for each statement execute function public.money_lock_owner()', relation);
  end loop;
end;
$$;

create or replace function public.money_set_auto_due()
returns trigger language plpgsql set search_path = ''
as $$
declare
  today date := public.money_today();
  months integer;
begin
  if new.auto_account_id is null then
    new.next_auto_due_on := null;
  elsif tg_op = 'INSERT' or old.auto_account_id is null or new.first_due_on is distinct from old.first_due_on then
    months := greatest(0, (extract(year from today)::integer - extract(year from new.first_due_on)::integer) * 12
      + extract(month from today)::integer - extract(month from new.first_due_on)::integer);
    new.next_auto_due_on := (new.first_due_on + make_interval(months => months))::date;
    if new.next_auto_due_on < today then
      new.next_auto_due_on := (new.first_due_on + make_interval(months => months + 1))::date;
    end if;
    if new.next_auto_due_on > date '9999-12-31' then new.next_auto_due_on := null; end if;
  end if;
  return new;
end;
$$;

revoke update on public.money_debts from authenticated;
grant update (name, opening_principal, balance_on, first_due_on, minimum_payment, planned_payment, estimated_charge, auto_account_id)
  on public.money_debts to authenticated;
drop trigger if exists money_set_auto_due on public.money_debts;
create trigger money_set_auto_due before insert or update on public.money_debts
  for each row execute function public.money_set_auto_due();

create or replace function public.money_account_amount(p_owner uuid, p_account uuid, p_today date)
returns numeric language sql stable security invoker set search_path = ''
as $$
  select a.opening_amount
    + coalesce((select sum(case when e.kind = 'INCOME' then e.amount else -e.amount end)
      from public.money_entries e where e.user_id = p_owner and e.account_id = a.id and e.entry_date <= p_today), 0)
    + coalesce((select sum(t.amount) from public.money_transfers t
      where t.user_id = p_owner and t.to_account_id = a.id and t.entry_date <= p_today), 0)
    - coalesce((select sum(t.amount) from public.money_transfers t
      where t.user_id = p_owner and t.from_account_id = a.id and t.entry_date <= p_today), 0)
  from public.money_accounts a where a.user_id = p_owner and a.id = p_account;
$$;

create or replace function public.money_plan_guard_entry()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if exists (select from public.money_debt_payments p join public.money_debts d on d.user_id = p.user_id and d.id = p.debt_id
      where p.user_id = old.user_id and p.entry_id = old.id and d.auto_account_id is not null) then
      raise exception 'Hãy tắt tự ghi trả nợ trước khi hoàn tác giao dịch.' using errcode = '23514';
    end if;
    return old;
  end if;

  if (new.kind, new.amount, new.entry_date, new.account_id) is distinct from (old.kind, old.amount, old.entry_date, old.account_id)
    and exists (select from public.money_debt_payments where user_id = old.user_id and entry_id = old.id) then
    raise exception 'Để sửa lần trả nợ, hãy hoàn tác và ghi lại trong Kế hoạch.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger money_plan_guard_entry before update or delete on public.money_entries
  for each row when (pg_trigger_depth() = 0) execute function public.money_plan_guard_entry();

create or replace function public.money_plan_snapshot()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'settings', (select jsonb_build_object('target_on', s.target_on) from public.money_plan_settings s where s.user_id = auth.uid()),
    'debts', coalesce((select jsonb_agg(to_jsonb(d) - 'user_id' - 'auto_account_kind' order by d.first_due_on, d.name, d.id)
      from public.money_debts d where d.user_id = auth.uid()), '[]'),
    'payments', coalesce((select jsonb_agg(to_jsonb(p) - 'user_id' order by p.paid_on desc, p.entry_id)
      from public.money_debt_payments p where p.user_id = auth.uid()), '[]')
  );
$$;

create or replace function public.money_plan_record_payment(
  p_entry uuid, p_debt uuid, p_category uuid, p_account uuid, p_due_on date, p_paid_on date, p_principal bigint, p_charge bigint
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  debt public.money_debts%rowtype;
  existing public.money_debt_payments%rowtype;
  month_count integer;
  remaining bigint;
begin
  if owner_id is null or p_entry is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('money:' || owner_id::text, 0));
  select * into debt from public.money_debts where id = p_debt and user_id = owner_id for update;
  if not found then raise exception 'Không tìm thấy khoản nợ.' using errcode = '22023'; end if;
  select * into existing from public.money_debt_payments where entry_id = p_entry and user_id = owner_id;
  if found then
    if (existing.debt_id, existing.due_on, existing.paid_on, existing.principal, existing.charge) is distinct from
       (p_debt, p_due_on, p_paid_on, p_principal, p_charge)
       or not exists (select from public.money_entries where id = p_entry and user_id = owner_id
         and account_id = p_account and category_id = p_category) then
      raise exception 'Lần trả này đã được lưu với dữ liệu khác.' using errcode = '23505';
    end if;
    return p_entry;
  end if;
  if p_due_on is null or p_due_on < debt.first_due_on or p_due_on > date '9999-12-31'
     or p_paid_on is null or p_paid_on < debt.balance_on or p_paid_on > public.money_today()
     or p_principal is null or p_charge is null or p_principal not between 0 and 999999999999
     or p_charge not between 0 and 999999999999 or p_principal + p_charge not between 1 and 999999999999 then
    raise exception 'Kiểm tra ngày trả, tiền gốc và lãi/phí.' using errcode = '22023';
  end if;
  month_count := (extract(year from p_due_on)::integer - extract(year from debt.first_due_on)::integer) * 12
      + extract(month from p_due_on)::integer - extract(month from debt.first_due_on)::integer;
  if p_due_on <> (debt.first_due_on + make_interval(months => month_count))::date then
    raise exception 'Ngày đến hạn phải đúng kỳ trả hằng tháng.' using errcode = '22023';
  end if;
  select debt.opening_principal - coalesce(sum(principal), 0) into remaining
    from public.money_debt_payments where user_id = owner_id and debt_id = p_debt;
  if p_principal > remaining then raise exception 'Tiền gốc vượt dư gốc còn lại.' using errcode = '23514'; end if;
  if not exists (select from public.money_categories where user_id = owner_id and id = p_category and kind = 'EXPENSE' and not is_archived) then
    raise exception 'Chọn danh mục chi còn hoạt động.' using errcode = '22023';
  end if;
  if not exists (select from public.money_accounts where user_id = owner_id and id = p_account) then
    raise exception 'Chọn tài khoản để ghi lần trả.' using errcode = '22023';
  end if;
  insert into public.money_entries (id, user_id, category_id, account_id, kind, amount, entry_date, note)
    values (p_entry, owner_id, p_category, p_account, 'EXPENSE', p_principal + p_charge, p_paid_on, left('Trả nợ · ' || debt.name, 250));
  insert into public.money_debt_payments (user_id, entry_id, debt_id, due_on, paid_on, principal, charge)
    values (owner_id, p_entry, p_debt, p_due_on, p_paid_on, p_principal, p_charge);
  return p_entry;
end;
$$;

create or replace function public.money_process_debts(p_owner uuid, p_today date)
returns void language plpgsql security invoker set search_path = ''
as $$
declare
  debt public.money_debts%rowtype;
  due date;
  months integer;
  remaining bigint;
  already_paid bigint;
  already_charged bigint;
  already_automatic boolean;
  payment_amount bigint;
  charge bigint;
  principal bigint;
  available numeric;
  expense_category uuid;
  payment_entry uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('money:' || p_owner::text, 0));

  for debt in select * from public.money_debts
    where user_id = p_owner and auto_account_id is not null and next_auto_due_on <= p_today
    order by next_auto_due_on, id for update
  loop
    due := debt.next_auto_due_on;
    select debt.opening_principal - coalesce(sum(p.principal), 0) into remaining
      from public.money_debt_payments p where p.user_id = p_owner and p.debt_id = debt.id;

    available := public.money_account_amount(p_owner, debt.auto_account_id, p_today);
    while due <= p_today and remaining > 0 loop
      select coalesce(sum(p.principal + p.charge), 0), coalesce(sum(p.charge), 0), coalesce(bool_or(p.automatic), false)
        into already_paid, already_charged, already_automatic
        from public.money_debt_payments p where p.user_id = p_owner and p.debt_id = debt.id and p.due_on = due;
      payment_amount := greatest(0, debt.planned_payment - already_paid);
      charge := least(payment_amount, greatest(0, debt.estimated_charge - already_charged));
      principal := least(remaining, payment_amount - charge);
      payment_amount := case when already_automatic then 0 else principal + charge end;
      if payment_amount > available then exit; end if;

      if payment_amount > 0 then
        if expense_category is null then
          insert into public.money_categories (user_id, name, kind, color, icon, template_key)
          values (p_owner, 'Trả nợ', 'EXPENSE', '#5688e9', 'repeat', 'automatic-debt')
          on conflict do nothing;
          select id into expense_category from public.money_categories
            where user_id = p_owner and kind = 'EXPENSE'
              and (template_key = 'automatic-debt' or (not is_archived and lower(btrim(name)) = 'trả nợ'))
            order by is_archived, id limit 1;
        end if;

        insert into public.money_entries (user_id, account_id, category_id, kind, amount, entry_date, note)
        values (p_owner, debt.auto_account_id, expense_category, 'EXPENSE', payment_amount, p_today,
          left('Trả nợ tự động · ' || debt.name, 250))
        returning id into payment_entry;
        insert into public.money_debt_payments (user_id, entry_id, debt_id, due_on, paid_on, principal, charge, automatic)
        values (p_owner, payment_entry, debt.id, due, p_today, principal, charge, true);

        available := available - payment_amount;
        remaining := remaining - principal;
      end if;

      months := (extract(year from due)::integer - extract(year from debt.first_due_on)::integer) * 12
        + extract(month from due)::integer - extract(month from debt.first_due_on)::integer + 1;
      due := (debt.first_due_on + make_interval(months => months))::date;
    end loop;

    update public.money_debts set next_auto_due_on = case when remaining > 0 and due <= date '9999-12-31' then due end
      where user_id = p_owner and id = debt.id and next_auto_due_on is distinct from
        case when remaining > 0 and due <= date '9999-12-31' then due end;
  end loop;
end;
$$;

create or replace function public.money_account_overview()
returns table (id uuid, name text, kind text, opening_amount text, is_default boolean, balance text)
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  today date := public.money_today();
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;

  perform pg_advisory_xact_lock(hashtextextended('money:' || owner_id::text, 0));
  insert into public.money_accounts (user_id, name, kind, is_default)
  values (owner_id, 'Thu chi hằng ngày', 'DAILY', true)
  on conflict (user_id) where money_accounts.is_default do nothing;

  perform public.money_process_debts(owner_id, today);
  return query select a.id, a.name, a.kind, a.opening_amount::text, a.is_default,
    public.money_account_amount(owner_id, a.id, today)::text
    from public.money_accounts a where a.user_id = owner_id
    order by a.is_default desc, a.kind, a.name, a.id;
end;
$$;

revoke execute on function public.money_account_amount(uuid, uuid, date), public.money_process_debts(uuid, date) from public, anon, authenticated;
revoke execute on function public.money_account_overview(), public.money_plan_snapshot(),
  public.money_plan_record_payment(uuid, uuid, uuid, uuid, date, date, bigint, bigint) from public, anon;
grant execute on function public.money_account_overview(), public.money_plan_snapshot(),
  public.money_plan_record_payment(uuid, uuid, uuid, uuid, date, date, bigint, bigint) to authenticated;

commit;
