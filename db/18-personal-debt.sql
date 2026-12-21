begin;

create table if not exists public.personal_debts (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  base_amount bigint not null check (base_amount >= 0),
  due_on date check (due_on between date '1900-01-01' and date '9999-12-31'),
  unique (user_id, id)
);

create table if not exists public.personal_debt_events (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  debt_id uuid,
  kind text not null check (kind in ('FUND_IN', 'FUND_OUT', 'PAYMENT')),
  amount bigint not null check (amount between 1 and 999999999999),
  from_fund boolean not null default false,
  recorded_on date not null check (recorded_on between date '1900-01-01' and date '9999-12-31'),
  created_at timestamptz not null default now(),
  check ((kind = 'PAYMENT') = (debt_id is not null)),
  check (kind = 'PAYMENT' or not from_fund),
  foreign key (user_id, debt_id) references public.personal_debts (user_id, id) deferrable initially deferred
);
create index if not exists personal_debt_events_debt_idx on public.personal_debt_events (user_id, debt_id);
create index if not exists personal_debt_events_recent_idx on public.personal_debt_events (user_id, recorded_on desc, created_at desc, id desc);

alter table public.personal_debts enable row level security;
alter table public.personal_debt_events enable row level security;
revoke all on public.personal_debts, public.personal_debt_events from public, anon, authenticated;
grant select on public.personal_debts, public.personal_debt_events to authenticated;

drop policy if exists personal_debts_owner on public.personal_debts;
create policy personal_debts_owner on public.personal_debts for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists personal_debt_events_owner on public.personal_debt_events;
create policy personal_debt_events_owner on public.personal_debt_events for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.personal_debt_fund_amount(p_owner uuid)
returns numeric language sql stable security invoker set search_path = ''
as $$
  select coalesce(sum(case
    when kind = 'FUND_IN' then amount
    when kind = 'FUND_OUT' or from_fund then -amount
    else 0 end), 0)
  from public.personal_debt_events where user_id = p_owner;
$$;

create or replace function public.personal_debt_snapshot()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'fund_amount', public.personal_debt_fund_amount(auth.uid())::text,
    'debts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'name', d.name, 'due_on', d.due_on,
        'remaining_amount', (d.base_amount - p.paid)::text, 'paid_amount', p.paid::text
      ) order by (d.base_amount = p.paid), d.due_on nulls last, d.name, d.id)
      from public.personal_debts d
      cross join lateral (
        select coalesce(sum(e.amount), 0) as paid from public.personal_debt_events e
        where e.user_id = d.user_id and e.debt_id = d.id
      ) p
      where d.user_id = auth.uid()
    ), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(to_jsonb(recent) order by recent.recorded_on desc, recent.created_at desc, recent.id desc)
      from (
        select e.id, e.kind, e.amount, e.from_fund, e.recorded_on, e.created_at, d.name as debt_name
        from public.personal_debt_events e left join public.personal_debts d on d.user_id = e.user_id and d.id = e.debt_id
        where e.user_id = auth.uid()
        order by e.recorded_on desc, e.created_at desc, e.id desc limit 20
      ) recent
    ), '[]'::jsonb)
  );
$$;

create or replace function public.personal_debt_save(p_id uuid, p_name text, p_remaining bigint, p_due_on date, p_expected_remaining bigint)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  paid numeric;
  current_base bigint;
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  if p_id is null or p_name is null or char_length(btrim(p_name)) not between 1 and 80
    or p_remaining is null or p_remaining not between 0 and 999999999999 then
    raise exception 'Kiểm tra tên và dư nợ.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('personal-debt:' || owner_id::text, 0));
  if p_expected_remaining is null then
    insert into public.personal_debts (id, user_id, name, base_amount, due_on)
      values (p_id, owner_id, btrim(p_name), p_remaining, p_due_on) on conflict (id) do nothing;
    if not found and not exists (select from public.personal_debts where id = p_id and user_id = owner_id) then
      raise exception 'Không tìm thấy khoản nợ.' using errcode = '22023';
    end if;
    return;
  end if;

  select base_amount into current_base from public.personal_debts where user_id = owner_id and id = p_id;
  if not found then raise exception 'Không tìm thấy khoản nợ.' using errcode = '22023'; end if;
  select coalesce(sum(amount), 0) into paid from public.personal_debt_events where user_id = owner_id and debt_id = p_id;
  if p_remaining <> p_expected_remaining then
    if current_base - paid not in (p_expected_remaining, p_remaining) then
      raise exception 'Dư nợ vừa thay đổi. Hãy tải lại và kiểm tra số tiền mới.' using errcode = '23514';
    end if;
    current_base := p_remaining + paid;
  end if;
  update public.personal_debts set name = btrim(p_name), base_amount = current_base, due_on = p_due_on
    where id = p_id and user_id = owner_id;
end;
$$;

create or replace function public.personal_debt_remove(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('personal-debt:' || owner_id::text, 0));
  if exists (select from public.personal_debt_events where user_id = owner_id and debt_id = p_id) then
    raise exception 'Khoản nợ đã có lịch sử trả.' using errcode = '23514';
  end if;
  delete from public.personal_debts where id = p_id and user_id = owner_id;
end;
$$;

create or replace function public.personal_debt_record(
  p_id uuid, p_kind text, p_amount bigint, p_recorded_on date, p_debt_id uuid, p_from_fund boolean
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  previous public.personal_debt_events%rowtype;
  remaining numeric;
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  if p_id is null or p_kind is null or p_kind not in ('FUND_IN', 'FUND_OUT', 'PAYMENT')
    or p_amount is null or p_amount not between 1 and 999999999999
    or p_recorded_on is null or p_recorded_on not between date '1900-01-01' and (now() at time zone 'Asia/Ho_Chi_Minh')::date
    or p_from_fund is null or ((p_kind = 'PAYMENT') <> (p_debt_id is not null))
    or (p_kind <> 'PAYMENT' and p_from_fund) then
    raise exception 'Kiểm tra số tiền và ngày ghi.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('personal-debt:' || owner_id::text, 0));

  select * into previous from public.personal_debt_events where user_id = owner_id and id = p_id;
  if found then
    if (previous.kind, previous.amount, previous.recorded_on, previous.debt_id, previous.from_fund)
      is distinct from (p_kind, p_amount, p_recorded_on, p_debt_id, p_from_fund) then
      raise exception 'Lần ghi này đã được lưu với dữ liệu khác.' using errcode = '23505';
    end if;
    return;
  end if;

  if p_kind = 'PAYMENT' then
    select d.base_amount - coalesce((
      select sum(e.amount) from public.personal_debt_events e where e.user_id = owner_id and e.debt_id = d.id
    ), 0) into remaining
    from public.personal_debts d where d.user_id = owner_id and d.id = p_debt_id;
    if not found then raise exception 'Không tìm thấy khoản nợ.' using errcode = '22023'; end if;
    if p_amount > remaining then raise exception 'Số tiền trả vượt dư nợ còn lại.' using errcode = '23514'; end if;
  end if;

  if (p_from_fund or p_kind = 'FUND_OUT') and p_amount > public.personal_debt_fund_amount(owner_id) then
    raise exception 'Quỹ trả nợ không đủ số dư.' using errcode = '23514';
  end if;

  insert into public.personal_debt_events (id, user_id, debt_id, kind, amount, from_fund, recorded_on)
  values (p_id, owner_id, p_debt_id, p_kind, p_amount, p_from_fund, p_recorded_on);
end;
$$;

revoke execute on function public.personal_debt_fund_amount(uuid), public.personal_debt_snapshot(),
  public.personal_debt_save(uuid,text,bigint,date,bigint), public.personal_debt_remove(uuid),
  public.personal_debt_record(uuid,text,bigint,date,uuid,boolean) from public, anon;
grant execute on function public.personal_debt_fund_amount(uuid), public.personal_debt_snapshot(),
  public.personal_debt_save(uuid,text,bigint,date,bigint), public.personal_debt_remove(uuid),
  public.personal_debt_record(uuid,text,bigint,date,uuid,boolean) to authenticated;

notify pgrst, 'reload schema';
commit;
