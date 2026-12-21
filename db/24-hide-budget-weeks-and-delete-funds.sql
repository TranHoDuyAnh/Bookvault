begin;

alter table public.personal_budget_funds add column if not exists archived_at timestamptz;

create or replace function public.personal_budget_fund_archive(p_fund text, p_archived boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  if p_archived is null then raise exception 'Trạng thái quỹ không hợp lệ.' using errcode = '22023'; end if;

  update public.personal_budget_funds
  set archived_at = case when p_archived then coalesce(archived_at, now()) else null end
  where user_id = owner_id and id = p_fund;
  if not found then raise exception 'Không tìm thấy quỹ.' using errcode = '22023'; end if;
end;
$$;

create or replace function public.personal_budget_template(p_start date)
returns setof public.personal_budgets language sql stable security invoker set search_path = ''
as $$
  select auth.uid(), p_start,
    (select coalesce(sum(template_amount), 0)::bigint from public.budget_fund_defaults), null::bigint,
    array[]::text[], 0::bigint, (
      select coalesce(jsonb_object_agg(d.id, d.template_amount), '{}'::jsonb)
      from public.budget_fund_defaults d
      left join public.personal_budget_funds f on f.user_id = auth.uid() and f.id = d.id
      where f.archived_at is null or p_start + interval '1 month' <= (f.archived_at at time zone 'Asia/Ho_Chi_Minh')::date
    )
  where p_start in (date '2027-01-05', date '2027-02-05', date '2027-03-05');
$$;

create or replace function public.money_entries_require_active_budget_fund()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.budget_fund is null then return new; end if;
  if tg_op = 'UPDATE' then
    if old.user_id = new.user_id and old.budget_fund = new.budget_fund then return new; end if;
  end if;

  perform 1 from public.personal_budget_funds
  where user_id = new.user_id and id = new.budget_fund and archived_at is null
  for share;
  if not found then
    raise exception 'Quỹ này không có hoặc đã bị xóa. Hãy chọn quỹ khác hoặc bỏ nhãn quỹ.' using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists money_entries_require_active_budget_fund on public.money_entries;
create trigger money_entries_require_active_budget_fund
before insert or update of user_id, budget_fund on public.money_entries
for each row execute function public.money_entries_require_active_budget_fund();

create table if not exists public.personal_budget_hidden_weeks (
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  primary key (user_id, week_start)
);
alter table public.personal_budget_hidden_weeks enable row level security;
revoke all on public.personal_budget_hidden_weeks from public, anon, authenticated;

create or replace function public.personal_budget_week_hide(p_start date, p_hidden boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  if p_hidden is null or p_start is null or extract(isodow from p_start) <> 1 then
    raise exception 'Chọn tuần ngân sách hợp lệ.' using errcode = '22023';
  end if;
  if p_hidden then
    insert into public.personal_budget_hidden_weeks (user_id, week_start)
    values (owner_id, p_start) on conflict do nothing;
  else
    delete from public.personal_budget_hidden_weeks where user_id = owner_id and week_start = p_start;
  end if;
end;
$$;

create or replace function public.personal_budget_week_view(p_start date)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select case when exists (
    select from public.personal_budget_hidden_weeks where user_id = auth.uid() and week_start = p_start
  ) then jsonb_build_object('hidden', true)
  else public.personal_budget_week_snapshot(p_start) || jsonb_build_object('hidden', false) end;
$$;

revoke execute on function public.money_entries_require_active_budget_fund(),
  public.personal_budget_fund_archive(text,boolean), public.personal_budget_week_hide(date,boolean),
  public.personal_budget_week_view(date) from public, anon;
grant execute on function public.personal_budget_fund_archive(text,boolean),
  public.personal_budget_week_hide(date,boolean), public.personal_budget_week_view(date) to authenticated;

notify pgrst, 'reload schema';
commit;
