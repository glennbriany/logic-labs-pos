-- Generate completed weekly, monthly and annual periods every day.
-- Closing remains a separate Owner/Manager approval action.
create extension if not exists pg_cron with schema pg_catalog;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

select cron.schedule(
  'stagyon-finance-period-generation',
  '15 21 * * *',
  'select private.generate_financial_periods_for_all_shops((now() at time zone ''Africa/Kampala'')::date)'
);

select private.generate_financial_periods_for_all_shops((now() at time zone 'Africa/Kampala')::date);
