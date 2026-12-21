-- Existing installs only. Keep money_entries and money_categories, including
-- income and expenses posted by an old schedule or debt plan.
begin;

do $$
declare job_id bigint;
begin
  if to_regclass('cron.job') is not null then
    for job_id in select jobid from cron.job where jobname = 'bookvault-money-debt-payments'
    loop
      perform cron.unschedule(job_id);
    end loop;
  end if;
end;
$$;

drop trigger if exists money_plan_guard_entry on public.money_entries;
drop trigger if exists money_schedule_guard_entry on public.money_entries;
drop trigger if exists money_lock_owner on public.money_entries;

drop function if exists public.money_account_overview();
drop function if exists public.money_process_debts(uuid, date);
drop function if exists public.money_account_amount(uuid, uuid, date);
drop function if exists public.money_plan_snapshot();
drop function if exists public.money_plan_snapshot(date);
drop function if exists public.money_plan_allocate_salary(uuid, jsonb, uuid, bigint, date);
drop function if exists public.money_plan_record_payment(uuid, uuid, uuid, date, date, bigint, bigint);
drop function if exists public.money_plan_record_payment(uuid, uuid, uuid, uuid, date, date, bigint, bigint);
drop function if exists public.money_cash_snapshot(date, integer);
drop function if exists public.money_schedule_linkable(date, text);
drop function if exists public.money_schedule_resolve(uuid, date, text, uuid, bigint, date);

alter table public.money_entries drop column if exists account_id;

drop table if exists public.money_schedule_events, public.money_schedule_rules, public.money_spending_limits, public.money_cash_settings;
drop table if exists public.money_fund_allocations, public.money_funds;
drop table if exists public.money_debt_payments, public.money_debts, public.money_plan_settings;
drop table if exists public.money_transfers, public.money_accounts;

drop function if exists public.money_plan_guard_entry();
drop function if exists public.money_plan_guard_debt();
drop function if exists public.money_schedule_guard_entry();
drop function if exists public.money_schedule_guard_rule();
drop function if exists public.money_schedule_matches(date, date, text, date);
drop function if exists public.money_set_auto_due();
drop function if exists public.money_lock_owner();
drop function if exists public.money_today();
drop index if exists public.money_entries_owner_id_idx;

notify pgrst, 'reload schema';
commit;
