-- Generate completed weekly, monthly and annual periods every day.
-- Closing remains a separate Owner/Manager approval action.
create extension if not exists pg_cron;

do $function$
declare
  v_job_id bigint;
begin
  if to_regclass('cron.job') is not null then
    select jobid into v_job_id
    from cron.job
    where jobname = 'stagyon-finance-period-generation'
    limit 1;

    if v_job_id is not null then
      perform cron.unschedule(v_job_id);
    end if;

    perform cron.schedule(
      'stagyon-finance-period-generation',
      '15 21 * * *',
      $command$select private.generate_financial_periods_for_all_shops((now() at time zone 'Africa/Kampala')::date);$command$
    );
  end if;
end;
$function$;

select private.generate_financial_periods_for_all_shops((now() at time zone 'Africa/Kampala')::date);
