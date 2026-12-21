-- Run as postgres in Supabase SQL Editor after 17-money-accounts.sql.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'bookvault-money-debt-payments',
  '5 * * * *',
  $job$
    do $$
    declare
      today date := public.money_today();
      owner_id uuid;
    begin
      for owner_id in select distinct user_id from public.money_debts
        where auto_account_id is not null and next_auto_due_on <= today
      loop
        perform public.money_process_debts(owner_id, today);
        commit;
      end loop;
    end;
    $$;
  $job$
);
