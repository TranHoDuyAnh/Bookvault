begin;

create or replace function public.money_balance(p_as_of date)
returns text
language sql stable security invoker set search_path = ''
as $$
  select coalesce(sum(case when kind = 'INCOME' then amount else -amount end), 0)::text
  from public.money_entries
  where user_id = (select auth.uid()) and entry_date <= p_as_of;
$$;

revoke execute on function public.money_balance(date) from public, anon;
grant execute on function public.money_balance(date) to authenticated;

notify pgrst, 'reload schema';
commit;
