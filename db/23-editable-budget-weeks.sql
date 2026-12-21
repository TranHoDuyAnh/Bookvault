begin;

create table if not exists public.personal_budget_weeks (
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  limits jsonb not null check (jsonb_typeof(limits) = 'object'),
  reserve_limit bigint check (reserve_limit between 1 and 999999999999),
  revision uuid not null default gen_random_uuid(),
  primary key (user_id, week_start)
);
alter table public.personal_budget_weeks enable row level security;
revoke all on public.personal_budget_weeks from public, anon, authenticated;

create or replace function public.personal_budget_week_save(
  p_start date, p_limits jsonb, p_reserve bigint, p_revision uuid
)
returns void language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  if p_start is null or extract(isodow from p_start) <> 1 then
    raise exception 'Tuần ngân sách bắt đầu vào thứ Hai.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_limits) is distinct from 'object' or p_reserve not between 1 and 999999999999 then
    raise exception 'Hạn mức tuần không hợp lệ.' using errcode = '22023';
  end if;
  if exists (
    select from jsonb_each(p_limits) as item(category_id, amount)
    left join public.money_categories c
      on c.user_id = owner_id and c.id::text = item.category_id
        and c.kind = 'EXPENSE' and not c.is_archived
    where c.id is null
  ) then
    raise exception 'Danh mục chi không có hoặc đã lưu trữ trong Thu chi. Hãy tạo hoặc khôi phục danh mục ở Thu chi rồi chọn lại.'
      using errcode = '22023';
  end if;
  if exists (
    select from jsonb_each(p_limits) as item(category_id, amount)
    where jsonb_typeof(item.amount) <> 'number' or item.amount::text !~ '^[1-9][0-9]{0,11}$'
  ) then
    raise exception 'Hạn mức phải là số tiền nguyên dương bằng đồng.' using errcode = '22023';
  end if;

  if p_revision is null then
    insert into public.personal_budget_weeks (user_id, week_start, limits, reserve_limit)
    values (owner_id, p_start, p_limits, p_reserve)
    on conflict (user_id, week_start) do nothing;
  else
    update public.personal_budget_weeks
    set limits = p_limits, reserve_limit = p_reserve, revision = gen_random_uuid()
    where user_id = owner_id and week_start = p_start and revision = p_revision;
  end if;
  if not found then
    raise exception 'Tuần này vừa được thay đổi. Hãy đóng bản chỉnh sửa và mở lại để lấy dữ liệu mới.'
      using errcode = '40001';
  end if;
end;
$$;

create or replace function public.personal_budget_week_snapshot(p_start date)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  plan public.personal_budget_weeks%rowtype;
  reserve_cap bigint;
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  if p_start is null or extract(isodow from p_start) <> 1 then
    raise exception 'Tuần ngân sách bắt đầu vào thứ Hai.' using errcode = '22023';
  end if;
  select * into plan from public.personal_budget_weeks where user_id = owner_id and week_start = p_start;
  reserve_cap := plan.reserve_limit;
  if plan.revision is null then
    select weekly_limit into reserve_cap from public.budget_week_defaults where id = 'RESERVE';
  end if;

  return (
    with categories as (
      select id, name, template_key, is_archived from public.money_categories
      where user_id = owner_id and kind = 'EXPENSE'
    ), limits as (
      select item.category_id as id, coalesce(c.name, 'Danh mục đã bị xóa') as name, item.category_id as category_id,
        c.id is not null and not c.is_archived as available, item.amount::bigint as amount, 0 as position,
        coalesce(c.template_key = 'meals' or lower(btrim(c.name)) = 'ăn uống', false) as is_meals
      from jsonb_each_text(plan.limits) as item(category_id, amount)
      left join categories c on c.id::text = item.category_id
      union all
      select d.id, coalesce(matched.name, d.name), matched.id::text, matched.id is not null, d.weekly_limit, d.position, d.id = 'MEALS'
      from public.budget_week_defaults d
      left join lateral (
        select c.id, c.name from categories c
        where not c.is_archived and (c.template_key = d.category_key or (
          lower(btrim(c.name)) = lower(d.name) and not exists (
            select from public.budget_week_defaults base where base.category_key = c.template_key
          )
        ))
        order by (c.template_key = d.category_key) desc nulls last, c.id limit 1
      ) matched on true
      where plan.revision is null and d.category_key is not null
    ), tagged as (
      select e.amount, e.category_id, e.budget_fund,
        (date_trunc('month', e.entry_date - 4)::date + 4) as cycle_start
      from public.money_entries e
      where e.user_id = owner_id and e.budget_fund is not null
        and e.entry_date >= p_start and e.entry_date < p_start + 7
    ), living_usage as (
      select category_id, sum(amount) as spent from tagged where budget_fund = 'LIVING' group by category_id
    ), by_cycle as (
      select cycle_start, coalesce(sum(amount) filter (where budget_fund = 'LIVING'), 0)::text as living,
        coalesce(sum(amount) filter (where budget_fund = 'RESERVE'), 0)::text as reserve
      from tagged where budget_fund in ('LIVING', 'RESERVE') group by cycle_start
    ), other_funds as (
      select f.id, f.name, sum(t.amount)::text as spent
      from tagged t join public.personal_budget_funds f on f.user_id = owner_id and f.id = t.budget_fund
      where t.budget_fund not in ('LIVING', 'RESERVE') group by f.id, f.name
    )
    select jsonb_build_object(
      'revision', plan.revision,
      'categories', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name, id)
        from categories where not is_archived), '[]'::jsonb),
      'items', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'category_id', l.category_id,
        'available', l.available, 'is_meals', l.is_meals, 'limit', l.amount, 'spent', coalesce(u.spent, 0)::text) order by l.position, l.name, l.id)
        from limits l left join living_usage u on u.category_id::text = l.category_id), '[]'::jsonb),
      'reserve_limit', reserve_cap,
      'reserve_spent', (select coalesce(sum(amount), 0)::text from tagged where budget_fund = 'RESERVE'),
      'unassigned', (select coalesce(sum(u.spent), 0)::text from living_usage u
        where not exists (select from limits l where l.category_id = u.category_id::text)),
      'cycles', coalesce((select jsonb_object_agg(cycle_start, jsonb_build_object('living', living, 'reserve', reserve)) from by_cycle), '{}'::jsonb),
      'other_funds', coalesce((select jsonb_agg(to_jsonb(o) order by o.name, o.id) from other_funds o), '[]'::jsonb)
    )
  );
end;
$$;

-- Keep existing clients working during rollout and remove the previous category auto-creation.
create or replace function public.personal_budget_week(p_start date)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select data || jsonb_build_object('categories_changed', false, 'items', (data->'items') ||
    jsonb_build_array(jsonb_build_object('id', 'RESERVE', 'name', 'Dự phòng',
      'limit', coalesce(data->>'reserve_limit', '0')::bigint, 'spent', data->>'reserve_spent')))
  from (select public.personal_budget_week_snapshot(p_start) as data) snapshot;
$$;

revoke execute on function public.personal_budget_week_save(date,jsonb,bigint,uuid),
  public.personal_budget_week_snapshot(date) from public, anon;
grant execute on function public.personal_budget_week_save(date,jsonb,bigint,uuid),
  public.personal_budget_week_snapshot(date) to authenticated;

notify pgrst, 'reload schema';
commit;
