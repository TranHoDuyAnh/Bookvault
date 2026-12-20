begin;

-- Required by the composite foreign keys that keep links within one account.
create unique index if not exists money_entries_owner_id_idx on public.money_entries (user_id, id);

create table if not exists public.money_plan_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  target_on date not null default '2027-04-30' check (target_on between date '1900-01-01' and date '9999-12-31'),
  monthly_debt_budget bigint check (monthly_debt_budget between 0 and 999999999999)
);

create table if not exists public.money_funds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  unique (user_id, id)
);
create unique index if not exists money_funds_name_idx on public.money_funds (user_id, lower(btrim(name)));

create table if not exists public.money_fund_allocations (
  user_id uuid not null,
  entry_id uuid not null,
  fund_id uuid not null,
  amount bigint not null check (amount between 1 and 999999999999),
  primary key (user_id, entry_id, fund_id),
  foreign key (user_id, entry_id) references public.money_entries (user_id, id) on delete cascade,
  foreign key (user_id, fund_id) references public.money_funds (user_id, id) on delete no action
);

create table if not exists public.money_debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  opening_principal bigint not null check (opening_principal between 1 and 999999999999),
  balance_on date not null check (balance_on between date '1900-01-01' and date '9999-12-31'),
  first_due_on date not null check (first_due_on between balance_on and date '9999-12-31'),
  minimum_payment bigint not null check (minimum_payment between 1 and 999999999999),
  planned_payment bigint not null check (planned_payment between minimum_payment and 999999999999),
  estimated_charge bigint check (estimated_charge between 0 and 999999999999),
  unique (user_id, id)
);

create table if not exists public.money_debt_payments (
  user_id uuid not null,
  entry_id uuid primary key,
  debt_id uuid not null,
  due_on date not null,
  paid_on date not null,
  principal bigint not null check (principal between 0 and 999999999999),
  charge bigint not null check (charge between 0 and 999999999999),
  check (principal + charge between 1 and 999999999999),
  foreign key (user_id, entry_id) references public.money_entries (user_id, id) on delete cascade,
  foreign key (user_id, debt_id) references public.money_debts (user_id, id) on delete no action
);
create index if not exists money_debt_payments_owner_debt_idx on public.money_debt_payments (user_id, debt_id, due_on);

do $$
declare relation text;
begin
  foreach relation in array array['money_plan_settings','money_funds','money_fund_allocations','money_debts','money_debt_payments']
  loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated', relation);
    execute format('grant select on public.%I to authenticated', relation);
    execute format('drop policy if exists money_plan_owner on public.%I', relation);
    execute format('create policy money_plan_owner on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', relation);
  end loop;
end;
$$;
grant insert, update on public.money_plan_settings to authenticated;
grant insert, update on public.money_funds to authenticated;
grant insert, update, delete on public.money_debts to authenticated;

create or replace function public.money_plan_guard_debt()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if (new.opening_principal, new.balance_on, new.first_due_on) is distinct from
     (old.opening_principal, old.balance_on, old.first_due_on)
     and exists (select from public.money_debt_payments where user_id = old.user_id and debt_id = old.id) then
    raise exception 'Hãy hoàn tác lần trả đã ghi trước khi sửa dư gốc hoặc mốc bắt đầu.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists money_plan_guard_debt on public.money_debts;
create trigger money_plan_guard_debt before update on public.money_debts
  for each row execute function public.money_plan_guard_debt();

create or replace function public.money_plan_guard_entry()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if (new.kind, new.amount, new.entry_date) is distinct from (old.kind, old.amount, old.entry_date)
    and exists (select from public.money_debt_payments where user_id = old.user_id and entry_id = old.id) then
    raise exception 'Để sửa số tiền hoặc ngày của khoản trả nợ, hãy hoàn tác và ghi lại trong Kế hoạch.' using errcode = '23514';
  end if;
  if exists (select from public.money_fund_allocations where user_id = old.user_id and entry_id = old.id
    group by entry_id having sum(amount) > new.amount or new.kind <> 'INCOME' or new.entry_date > (now() at time zone 'Asia/Ho_Chi_Minh')::date) then
    raise exception 'Hãy điều chỉnh phân bổ lương trong Kế hoạch trước khi sửa giao dịch này.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists money_plan_guard_entry on public.money_entries;
create trigger money_plan_guard_entry before update of kind, amount, entry_date on public.money_entries
  for each row execute function public.money_plan_guard_entry();

create or replace function public.money_plan_allocate_salary(
  p_entry uuid, p_lines jsonb, p_category uuid default null, p_amount bigint default null, p_date date default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  actual public.money_entries%rowtype;
  today_vn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if owner_id is null or p_entry is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) > 100 then
    raise exception 'Phân bổ không hợp lệ.' using errcode = '22023';
  end if;
  if p_category is not null then
    if p_date is null or p_date > today_vn or p_amount is null or p_amount not between 1 and 999999999999 then
      raise exception 'Nhập khoản lương thực nhận hợp lệ.' using errcode = '22023';
    end if;
    if not exists (select from public.money_categories where user_id = owner_id and id = p_category and kind = 'INCOME' and not is_archived) then
      raise exception 'Chọn danh mục thu còn hoạt động.' using errcode = '22023';
    end if;
    insert into public.money_entries (id, user_id, category_id, kind, amount, entry_date, note)
    values (p_entry, owner_id, p_category, 'INCOME', p_amount, p_date, 'Lương thực nhận')
    on conflict (id) do nothing;
  end if;
  select * into actual from public.money_entries where id = p_entry and user_id = owner_id for update;
  if not found or actual.kind <> 'INCOME' or actual.entry_date > today_vn
    or (p_category is not null and (actual.category_id, actual.amount, actual.entry_date) is distinct from (p_category, p_amount, p_date)) then
    raise exception 'Khoản thu này không còn phù hợp. Hãy chọn lại giao dịch.' using errcode = '22023';
  end if;
  if exists (
    select from jsonb_to_recordset(p_lines) as line(fund_id uuid, amount bigint)
    left join public.money_funds f on f.user_id = owner_id and f.id = line.fund_id
    where f.id is null or line.amount is null or line.amount not between 1 and 999999999999
  ) or (select coalesce(sum(amount), 0) from jsonb_to_recordset(p_lines) as line(fund_id uuid, amount bigint)) > actual.amount then
    raise exception 'Tổng phân bổ phải nằm trong khoản lương thực nhận và dùng quỹ của bạn.' using errcode = '23514';
  end if;
  delete from public.money_fund_allocations where user_id = owner_id and entry_id = p_entry;
  insert into public.money_fund_allocations (user_id, entry_id, fund_id, amount)
  select owner_id, p_entry, fund_id, amount from jsonb_to_recordset(p_lines) as line(fund_id uuid, amount bigint);
  return p_entry;
end;
$$;

create or replace function public.money_plan_record_payment(
  p_entry uuid, p_debt uuid, p_category uuid, p_due_on date, p_paid_on date, p_principal bigint, p_charge bigint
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
  select * into debt from public.money_debts where id = p_debt and user_id = owner_id for update;
  if not found then raise exception 'Không tìm thấy khoản nợ.' using errcode = '22023'; end if;
  select * into existing from public.money_debt_payments where entry_id = p_entry and user_id = owner_id;
  if found then
    if (existing.debt_id, existing.due_on, existing.paid_on, existing.principal, existing.charge) is distinct from
       (p_debt, p_due_on, p_paid_on, p_principal, p_charge) then
      raise exception 'Lần trả này đã được lưu với dữ liệu khác.' using errcode = '23505';
    end if;
    return p_entry;
  end if;
  if p_due_on is null or p_due_on < debt.first_due_on or p_due_on > date '9999-12-31'
     or p_paid_on is null or p_paid_on < debt.balance_on or p_paid_on > (now() at time zone 'Asia/Ho_Chi_Minh')::date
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
  insert into public.money_entries (id, user_id, category_id, kind, amount, entry_date, note)
    values (p_entry, owner_id, p_category, 'EXPENSE', p_principal + p_charge, p_paid_on, left('Trả nợ · ' || debt.name, 250));
  insert into public.money_debt_payments (user_id, entry_id, debt_id, due_on, paid_on, principal, charge)
    values (owner_id, p_entry, p_debt, p_due_on, p_paid_on, p_principal, p_charge);
  return p_entry;
end;
$$;

create or replace function public.money_plan_snapshot(p_month date)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'settings', (select to_jsonb(s) - 'user_id' from public.money_plan_settings s where s.user_id = auth.uid()),
    'funds', coalesce((select jsonb_agg(to_jsonb(f) - 'user_id' order by f.name, f.id) from public.money_funds f where f.user_id = auth.uid()), '[]'),
    'allocations', coalesce((select jsonb_agg(to_jsonb(a) - 'user_id')
      from public.money_fund_allocations a join public.money_entries e on e.user_id = a.user_id and e.id = a.entry_id
      where a.user_id = auth.uid() and e.entry_date >= p_month and e.entry_date < p_month + interval '1 month'), '[]'),
    'debts', coalesce((select jsonb_agg(to_jsonb(d) - 'user_id' order by d.first_due_on, d.name, d.id) from public.money_debts d where d.user_id = auth.uid()), '[]'),
    'payments', coalesce((select jsonb_agg(to_jsonb(p) - 'user_id' order by p.paid_on desc, p.entry_id) from public.money_debt_payments p where p.user_id = auth.uid()), '[]')
  );
$$;

revoke execute on function public.money_plan_allocate_salary(uuid,jsonb,uuid,bigint,date) from public, anon;
revoke execute on function public.money_plan_record_payment(uuid,uuid,uuid,date,date,bigint,bigint) from public, anon;
revoke execute on function public.money_plan_snapshot(date) from public, anon;
grant execute on function public.money_plan_allocate_salary(uuid,jsonb,uuid,bigint,date) to authenticated;
grant execute on function public.money_plan_record_payment(uuid,uuid,uuid,date,date,bigint,bigint) to authenticated;
grant execute on function public.money_plan_snapshot(date) to authenticated;

commit;
