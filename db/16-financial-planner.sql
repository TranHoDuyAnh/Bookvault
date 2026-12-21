begin;

-- Required by the composite foreign keys that keep links within one owner.
create unique index if not exists money_entries_owner_id_idx on public.money_entries (user_id, id);

create table if not exists public.money_plan_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  target_on date not null default '2027-04-30' check (target_on between date '1900-01-01' and date '9999-12-31')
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
  foreach relation in array array['money_plan_settings','money_debts','money_debt_payments']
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
grant insert, delete on public.money_debts to authenticated;
grant update (name, opening_principal, balance_on, first_due_on, minimum_payment, planned_payment, estimated_charge)
  on public.money_debts to authenticated;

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

commit;
