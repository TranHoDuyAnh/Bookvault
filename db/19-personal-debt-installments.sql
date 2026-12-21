begin;

alter table public.personal_debts add column if not exists installment_count smallint not null default 1;
alter table public.personal_debts drop constraint if exists personal_debts_installment_schedule;
alter table public.personal_debts add constraint personal_debts_installment_schedule check (
  installment_count between 1 and 60
  and (installment_count = 1 or (
    due_on is not null
    and (base_amount = 0 or base_amount >= installment_count)
    and (due_on + make_interval(months => installment_count - 1))::date <= date '9999-12-31'
  ))
);

create or replace function public.personal_debt_snapshot()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'fund_amount', public.personal_debt_fund_amount(auth.uid())::text,
    'debts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'name', d.name, 'due_on', d.due_on, 'installment_count', d.installment_count,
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

create or replace function public.personal_debt_save(p_id uuid, p_name text, p_remaining bigint, p_due_on date, p_expected_remaining bigint, p_installment_count integer)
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
  if p_installment_count is null or p_installment_count not between 1 and 60 then
    raise exception 'Số kỳ trả phải từ 1 đến 60.' using errcode = '22023';
  end if;
  if p_installment_count > 1 and (p_due_on is null or p_due_on not between date '1900-01-01' and date '9999-12-31'
    or (p_due_on + make_interval(months => p_installment_count - 1))::date > date '9999-12-31') then
    raise exception 'Chọn ngày đến hạn kỳ đầu hợp lệ.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('personal-debt:' || owner_id::text, 0));
  if p_expected_remaining is null then
    insert into public.personal_debts (id, user_id, name, base_amount, due_on, installment_count)
      values (p_id, owner_id, btrim(p_name), p_remaining, p_due_on, p_installment_count) on conflict (id) do nothing;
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
  update public.personal_debts
    set name = btrim(p_name), base_amount = current_base, due_on = p_due_on, installment_count = p_installment_count
    where id = p_id and user_id = owner_id;
end;
$$;

revoke execute on function public.personal_debt_save(uuid,text,bigint,date,bigint,integer) from public, anon;
grant execute on function public.personal_debt_save(uuid,text,bigint,date,bigint,integer) to authenticated;

notify pgrst, 'reload schema';
commit;
