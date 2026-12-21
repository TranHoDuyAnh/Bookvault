begin;

create or replace function public.personal_budget_hidden_week_list()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(week_start order by week_start desc), '[]'::jsonb)
    from public.personal_budget_hidden_weeks
    where user_id = owner_id
  );
end;
$$;

revoke execute on function public.personal_budget_hidden_week_list() from public, anon;
grant execute on function public.personal_budget_hidden_week_list() to authenticated;

notify pgrst, 'reload schema';
commit;
