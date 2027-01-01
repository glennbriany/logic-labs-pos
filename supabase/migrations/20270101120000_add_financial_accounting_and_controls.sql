
-- Stagyon Finance Centre accounting foundation.
create table if not exists public.shop_finance_settings (
  shop_id uuid primary key references public.shops(id) on delete cascade,
  financial_year_start_month integer not null default 1 check (financial_year_start_month between 1 and 12),
  financial_year_start_day integer not null default 1 check (financial_year_start_day between 1 and 31),
  week_starts_on integer not null default 1 check (week_starts_on between 0 and 6),
  correction_window_hours integer not null default 24 check (correction_window_hours between 0 and 720),
  major_change_threshold_ugx bigint not null default 500000 check (major_change_threshold_ugx >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.financial_accounts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  code text not null,
  name text not null,
  account_type text not null check (account_type in ('asset','liability','equity','revenue','expense')),
  account_subtype text not null default 'general',
  normal_balance text not null check (normal_balance in ('debit','credit')),
  is_current boolean not null default false,
  is_cash_account boolean not null default false,
  is_system boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, code),
  unique (id, shop_id)
);

create table if not exists public.financial_periods (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  period_type text not null check (period_type in ('weekly','monthly','annual')),
  period_name text not null,
  start_date date not null,
  end_date date not null,
  status text not null default 'draft' check (status in ('draft','under_review','closed')),
  statement_snapshot jsonb not null default '{}'::jsonb,
  generated_at timestamptz,
  closed_at timestamptz,
  closed_by uuid references auth.users(id),
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  unique (shop_id, period_type, start_date, end_date)
);

create table if not exists public.financial_journal_entries (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  entry_number text not null default ('FIN-' || to_char(now(),'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  entry_date date not null default current_date,
  source_type text not null default 'manual' check (source_type in ('manual','income','expense','transfer','capital','opening_balance','cash_session','pos_sale','supplier_invoice','supplier_payment','payroll','refund','correction_reversal','correction_replacement','adjustment')),
  source_id uuid,
  memo text not null,
  reference text,
  status text not null default 'draft' check (status in ('draft','submitted','posted','rejected','reversed')),
  created_by uuid not null default auth.uid() references auth.users(id),
  submitted_by uuid references auth.users(id),
  submitted_at timestamptz,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_notes text,
  posted_at timestamptz,
  reversed_at timestamptz,
  reversed_by uuid references auth.users(id),
  reversal_of_id uuid references public.financial_journal_entries(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, entry_number),
  unique (id, shop_id)
);

create table if not exists public.financial_journal_lines (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  journal_entry_id uuid not null,
  account_id uuid not null,
  line_number integer not null,
  description text,
  debit_ugx bigint not null default 0 check (debit_ugx >= 0),
  credit_ugx bigint not null default 0 check (credit_ugx >= 0),
  created_at timestamptz not null default now(),
  foreign key (journal_entry_id, shop_id) references public.financial_journal_entries(id, shop_id) on delete cascade,
  foreign key (account_id, shop_id) references public.financial_accounts(id, shop_id),
  unique (journal_entry_id, line_number),
  check ((debit_ugx > 0 and credit_ugx = 0) or (credit_ugx > 0 and debit_ugx = 0))
);

create table if not exists public.financial_correction_requests (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  journal_entry_id uuid not null,
  proposed_entry_date date not null,
  proposed_memo text not null,
  proposed_reference text,
  proposed_lines jsonb not null,
  reason text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  requested_by uuid not null default auth.uid() references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_notes text,
  reversal_entry_id uuid references public.financial_journal_entries(id),
  replacement_entry_id uuid references public.financial_journal_entries(id),
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (journal_entry_id, shop_id) references public.financial_journal_entries(id, shop_id)
);

create table if not exists public.financial_documents (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  journal_entry_id uuid not null,
  object_path text not null,
  file_name text not null,
  mime_type text not null,
  file_size bigint not null default 0 check (file_size >= 0),
  uploaded_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (journal_entry_id, shop_id) references public.financial_journal_entries(id, shop_id),
  unique (shop_id, object_path)
);

create table if not exists public.financial_cash_sessions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  account_id uuid not null,
  cashier_user_id uuid not null default auth.uid() references auth.users(id),
  opening_float_ugx bigint not null default 0 check (opening_float_ugx >= 0),
  expected_cash_ugx bigint,
  counted_cash_ugx bigint check (counted_cash_ugx is null or counted_cash_ugx >= 0),
  variance_ugx bigint,
  status text not null default 'open' check (status in ('open','closed','reviewed')),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  notes text,
  created_at timestamptz not null default now(),
  foreign key (account_id, shop_id) references public.financial_accounts(id, shop_id)
);

create table if not exists public.financial_audit_events (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  target_type text not null,
  target_id uuid,
  event_type text not null,
  before_data jsonb,
  after_data jsonb,
  reason text,
  actor_user_id uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists financial_accounts_shop_type_idx on public.financial_accounts(shop_id, account_type, is_current);
create index if not exists financial_periods_shop_dates_idx on public.financial_periods(shop_id, start_date desc, end_date desc);
create index if not exists financial_journal_entries_shop_date_idx on public.financial_journal_entries(shop_id, entry_date desc, status);
create index if not exists financial_journal_lines_shop_account_idx on public.financial_journal_lines(shop_id, account_id);
create index if not exists financial_correction_requests_shop_status_idx on public.financial_correction_requests(shop_id, status, created_at desc);
create index if not exists financial_cash_sessions_shop_status_idx on public.financial_cash_sessions(shop_id, status, opened_at desc);
create index if not exists financial_documents_entry_idx on public.financial_documents(shop_id, journal_entry_id);

alter table public.shop_finance_settings enable row level security;
alter table public.financial_accounts enable row level security;
alter table public.financial_periods enable row level security;
alter table public.financial_journal_entries enable row level security;
alter table public.financial_journal_lines enable row level security;
alter table public.financial_correction_requests enable row level security;
alter table public.financial_documents enable row level security;
alter table public.financial_cash_sessions enable row level security;
alter table public.financial_audit_events enable row level security;

grant select, insert, update on public.shop_finance_settings to authenticated;
grant select on public.financial_accounts to authenticated;
grant select on public.financial_periods to authenticated;
grant select, insert, update, delete on public.financial_journal_entries to authenticated;
grant select, insert, update, delete on public.financial_journal_lines to authenticated;
grant select, insert on public.financial_correction_requests to authenticated;
grant select, insert on public.financial_documents to authenticated;
grant select, insert, update on public.financial_cash_sessions to authenticated;
grant select, insert on public.financial_audit_events to authenticated;

drop policy if exists "finance settings read" on public.shop_finance_settings;
create policy "finance settings read" on public.shop_finance_settings for select to authenticated
using ((select public.has_shop_role(shop_id, array['owner','manager','accountant']::text[])));
drop policy if exists "finance settings write" on public.shop_finance_settings;
create policy "finance settings write" on public.shop_finance_settings for all to authenticated
using ((select public.has_shop_role(shop_id, array['owner','manager']::text[])))
with check ((select public.has_shop_role(shop_id, array['owner','manager']::text[])));

drop policy if exists "financial accounts read" on public.financial_accounts;
create policy "financial accounts read" on public.financial_accounts for select to authenticated
using ((select public.has_shop_role(shop_id, array['owner','manager','accountant']::text[])));

drop policy if exists "financial periods read" on public.financial_periods;
create policy "financial periods read" on public.financial_periods for select to authenticated
using ((select public.has_shop_role(shop_id, array['owner','manager','accountant']::text[])));

drop policy if exists "financial journal entries read" on public.financial_journal_entries;
create policy "financial journal entries read" on public.financial_journal_entries for select to authenticated
using ((select public.has_shop_role(shop_id, array['owner','manager','accountant']::text[])));
drop policy if exists "financial journal entries draft insert" on public.financial_journal_entries;
create policy "financial journal entries draft insert" on public.financial_journal_entries for insert to authenticated
with check (created_by=(select auth.uid()) and status='draft'
  and (select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])));
drop policy if exists "financial journal entries draft update" on public.financial_journal_entries;
create policy "financial journal entries draft update" on public.financial_journal_entries for update to authenticated
using (status='draft' and created_by=(select auth.uid()) and (select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])))
with check (status='draft' and created_by=(select auth.uid()) and (select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])));
drop policy if exists "financial journal entries draft delete" on public.financial_journal_entries;
create policy "financial journal entries draft delete" on public.financial_journal_entries for delete to authenticated
using (status='draft' and created_by=(select auth.uid()) and (select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])));

drop policy if exists "financial journal lines read" on public.financial_journal_lines;
create policy "financial journal lines read" on public.financial_journal_lines for select to authenticated
using ((select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])));
drop policy if exists "financial journal lines draft insert" on public.financial_journal_lines;
create policy "financial journal lines draft insert" on public.financial_journal_lines for insert to authenticated
with check (
  (select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[]))
  and exists (select 1 from public.financial_journal_entries e
    where e.id=journal_entry_id and e.shop_id=public.financial_journal_lines.shop_id
      and e.status='draft' and e.created_by=(select auth.uid()))
);
drop policy if exists "financial journal lines draft delete" on public.financial_journal_lines;
create policy "financial journal lines draft delete" on public.financial_journal_lines for delete to authenticated
using (
  (select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[]))
  and exists (select 1 from public.financial_journal_entries e
    where e.id=journal_entry_id and e.shop_id=public.financial_journal_lines.shop_id
      and e.status='draft' and e.created_by=(select auth.uid()))
);

drop policy if exists "financial corrections read" on public.financial_correction_requests;
create policy "financial corrections read" on public.financial_correction_requests for select to authenticated
using ((select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])));
drop policy if exists "financial corrections request" on public.financial_correction_requests;
create policy "financial corrections request" on public.financial_correction_requests for insert to authenticated
with check (requested_by=(select auth.uid()) and status='pending'
  and (select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])));

drop policy if exists "financial documents read" on public.financial_documents;
create policy "financial documents read" on public.financial_documents for select to authenticated
using ((select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])));
drop policy if exists "financial documents insert" on public.financial_documents;
create policy "financial documents insert" on public.financial_documents for insert to authenticated
with check (uploaded_by=(select auth.uid())
  and (select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[]))
  and exists(select 1 from public.financial_journal_entries e
    where e.id=journal_entry_id and e.shop_id=public.financial_documents.shop_id));

drop policy if exists "financial cash sessions read" on public.financial_cash_sessions;
create policy "financial cash sessions read" on public.financial_cash_sessions for select to authenticated
using ((select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])));
drop policy if exists "financial cash sessions create" on public.financial_cash_sessions;
create policy "financial cash sessions create" on public.financial_cash_sessions for insert to authenticated
with check (cashier_user_id=(select auth.uid()) and status='open'
  and (select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])));
drop policy if exists "financial cash sessions close" on public.financial_cash_sessions;
create policy "financial cash sessions close" on public.financial_cash_sessions for update to authenticated
using (status='open' and (select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])))
with check (status in ('open','closed') and (select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])));

drop policy if exists "financial audit read" on public.financial_audit_events;
create policy "financial audit read" on public.financial_audit_events for select to authenticated
using ((select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])));
drop policy if exists "financial audit insert" on public.financial_audit_events;
create policy "financial audit insert" on public.financial_audit_events for insert to authenticated
with check (actor_user_id=(select auth.uid()) and (select public.has_shop_role(shop_id,array['owner','manager','accountant']::text[])));

insert into public.shop_finance_settings(shop_id)
select id from public.shops on conflict (shop_id) do nothing;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('finance-documents','finance-documents',false,15728640,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false,file_size_limit=15728640,
  allowed_mime_types=array['application/pdf','image/jpeg','image/png','image/webp'];

drop policy if exists "finance documents storage read" on storage.objects;
create policy "finance documents storage read" on storage.objects for select to authenticated
using (bucket_id='finance-documents' and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
  and public.has_shop_role(((storage.foldername(name))[1])::uuid,array['owner','manager','accountant']::text[]));
drop policy if exists "finance documents storage insert" on storage.objects;
create policy "finance documents storage insert" on storage.objects for insert to authenticated
with check (bucket_id='finance-documents' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.has_shop_role(((storage.foldername(name))[1])::uuid,array['owner','manager','accountant']::text[]));
drop policy if exists "finance documents storage delete" on storage.objects;
create policy "finance documents storage delete" on storage.objects for delete to authenticated
using (bucket_id='finance-documents' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.has_shop_role(((storage.foldername(name))[1])::uuid,array['owner','manager']::text[]));

create or replace function private.initialize_financial_chart(p_shop_id uuid)
returns integer language plpgsql security definer set search_path=''
as $function$
declare v_count integer;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to initialize the financial chart';
  end if;
  insert into public.financial_accounts(shop_id,code,name,account_type,account_subtype,normal_balance,is_current,is_cash_account)
  values
    (p_shop_id,'1000','Cash on Hand','asset','cash','debit',true,true),
    (p_shop_id,'1010','Bank Accounts','asset','bank','debit',true,true),
    (p_shop_id,'1020','Mobile Money','asset','mobile_money','debit',true,true),
    (p_shop_id,'1100','Trade Receivables','asset','receivables','debit',true,false),
    (p_shop_id,'1200','Inventory','asset','inventory','debit',true,false),
    (p_shop_id,'1300','Prepayments','asset','prepayments','debit',true,false),
    (p_shop_id,'1500','Equipment and Fixtures','asset','equipment','debit',false,false),
    (p_shop_id,'2000','Supplier Payables','liability','payables','credit',true,false),
    (p_shop_id,'2100','Payroll Payable','liability','payroll_payable','credit',true,false),
    (p_shop_id,'2200','Other Current Liabilities','liability','other_current','credit',true,false),
    (p_shop_id,'2300','Business Loans','liability','loans','credit',false,false),
    (p_shop_id,'3000','Owner Capital','equity','owner_capital','credit',false,false),
    (p_shop_id,'3100','Retained Earnings','equity','retained_earnings','credit',false,false),
    (p_shop_id,'3900','Opening Balance Adjustment','equity','opening_adjustment','credit',false,false),
    (p_shop_id,'4000','Sales Revenue','revenue','sales','credit',false,false),
    (p_shop_id,'4100','Other Business Income','revenue','other_income','credit',false,false),
    (p_shop_id,'5000','Cost of Goods Sold','expense','cost_of_goods_sold','debit',false,false),
    (p_shop_id,'5100','Sales Returns and Discounts','expense','sales_returns','debit',false,false),
    (p_shop_id,'6000','Rent','expense','rent','debit',false,false),
    (p_shop_id,'6100','Utilities','expense','utilities','debit',false,false),
    (p_shop_id,'6200','Salaries and Wages','expense','salaries','debit',false,false),
    (p_shop_id,'6300','Transport','expense','transport','debit',false,false),
    (p_shop_id,'6400','Marketing','expense','marketing','debit',false,false),
    (p_shop_id,'6500','Other Operating Expenses','expense','other_expenses','debit',false,false)
  on conflict(shop_id,code) do nothing;
  get diagnostics v_count=row_count;
  return v_count;
end;
$function$;

create or replace function public.initialize_financial_chart(p_shop_id uuid)
returns integer language sql security invoker set search_path=''
as $function$ select private.initialize_financial_chart($1); $function$;

create or replace function private.ensure_financial_periods(p_shop_id uuid,p_as_of_date date default current_date)
returns integer language plpgsql security definer set search_path=''
as $function$
declare
  v_shop public.shops%rowtype;
  v_start date;
  v_end date;
  v_count integer:=0;
  v_month integer;
  v_day integer;
  v_fy_start date;
  v_year integer;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to generate financial periods';
  end if;
  select * into v_shop from public.shops where id=p_shop_id;
  if not found then raise exception 'Shop not found'; end if;
  select financial_year_start_month,financial_year_start_day into v_month,v_day
    from public.shop_finance_settings where shop_id=p_shop_id;
  v_month:=coalesce(v_month,1); v_day:=coalesce(v_day,1);

  v_start:=date_trunc('week',v_shop.created_at)::date;
  while v_start+6 < date_trunc('week',p_as_of_date::timestamp)::date loop
    v_end:=v_start+6;
    insert into public.financial_periods(shop_id,period_type,period_name,start_date,end_date,generated_at)
    values(p_shop_id,'weekly','Week of '||to_char(v_start,'DD Mon YYYY'),v_start,v_end,now())
    on conflict(shop_id,period_type,start_date,end_date) do nothing;
    if found then v_count:=v_count+1; end if;
    v_start:=v_start+7;
  end loop;

  v_start:=date_trunc('month',v_shop.created_at)::date;
  while (v_start+interval '1 month - 1 day')::date < date_trunc('month',p_as_of_date::timestamp)::date loop
    v_end:=(v_start+interval '1 month - 1 day')::date;
    insert into public.financial_periods(shop_id,period_type,period_name,start_date,end_date,generated_at)
    values(p_shop_id,'monthly',to_char(v_start,'FMMonth YYYY'),v_start,v_end,now())
    on conflict(shop_id,period_type,start_date,end_date) do nothing;
    if found then v_count:=v_count+1; end if;
    v_start:=(v_start+interval '1 month')::date;
  end loop;

  v_year:=extract(year from p_as_of_date)::integer;
  v_fy_start:=make_date(v_year,v_month,least(v_day,extract(day from (make_date(v_year,v_month,1)+interval '1 month - 1 day'))::integer));
  if v_fy_start>=p_as_of_date then
    v_year:=v_year-1;
    v_fy_start:=make_date(v_year,v_month,least(v_day,extract(day from (make_date(v_year,v_month,1)+interval '1 month - 1 day'))::integer));
  end if;
  v_year:=extract(year from v_shop.created_at)::integer;
  v_start:=make_date(v_year,v_month,least(v_day,extract(day from (make_date(v_year,v_month,1)+interval '1 month - 1 day'))::integer));
  if v_start<v_shop.created_at::date then
    v_year:=v_year+1;
    v_start:=make_date(v_year,v_month,least(v_day,extract(day from (make_date(v_year,v_month,1)+interval '1 month - 1 day'))::integer));
  end if;
  while (v_start+interval '1 year - 1 day')::date < v_fy_start loop
    v_end:=(v_start+interval '1 year - 1 day')::date;
    insert into public.financial_periods(shop_id,period_type,period_name,start_date,end_date,generated_at)
    values(p_shop_id,'annual',to_char(v_start,'DD Mon YYYY')||' to '||to_char(v_end,'DD Mon YYYY'),v_start,v_end,now())
    on conflict(shop_id,period_type,start_date,end_date) do nothing;
    if found then v_count:=v_count+1; end if;
    v_start:=(v_start+interval '1 year')::date;
  end loop;
  return v_count;
end;
$function$;

create or replace function public.ensure_financial_periods(p_shop_id uuid,p_as_of_date date default current_date)
returns integer language sql security invoker set search_path=''
as $function$ select private.ensure_financial_periods($1,$2); $function$;

create or replace function private.submit_financial_entry(p_shop_id uuid,p_entry_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_entry public.financial_journal_entries%rowtype;
  v_debits bigint;
  v_credits bigint;
  v_lines integer;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to submit financial entries';
  end if;
  select * into v_entry from public.financial_journal_entries where id=p_entry_id and shop_id=p_shop_id for update;
  if not found or v_entry.status not in ('draft','rejected') then raise exception 'Only draft or rejected entries can be submitted'; end if;
  if exists(select 1 from public.financial_periods p where p.shop_id=p_shop_id and p.status='closed' and v_entry.entry_date between p.start_date and p.end_date) then
    raise exception 'This accounting date belongs to a closed period';
  end if;
  select coalesce(sum(debit_ugx),0),coalesce(sum(credit_ugx),0),count(*) into v_debits,v_credits,v_lines
  from public.financial_journal_lines where journal_entry_id=p_entry_id and shop_id=p_shop_id;
  if v_lines<2 or v_debits<=0 or v_debits<>v_credits then raise exception 'The journal must contain at least two lines and equal debit and credit totals'; end if;
  update public.financial_journal_entries set status='submitted',submitted_by=auth.uid(),submitted_at=now(),
    reviewed_by=null,reviewed_at=null,review_notes=null,updated_at=now() where id=p_entry_id and shop_id=p_shop_id;
  insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,after_data,actor_user_id)
  values(p_shop_id,'journal_entry',p_entry_id,'submitted',jsonb_build_object('debits',v_debits,'credits',v_credits),auth.uid());
  return jsonb_build_object('success',true,'status','submitted','debit_total',v_debits,'credit_total',v_credits);
end;
$function$;

create or replace function public.submit_financial_entry(p_shop_id uuid,p_entry_id uuid)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.submit_financial_entry($1,$2); $function$;

create or replace function private.review_financial_entry(p_shop_id uuid,p_entry_id uuid,p_decision text,p_notes text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_entry public.financial_journal_entries%rowtype;
  v_debits bigint;
  v_credits bigint;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager']::text[]) then raise exception 'Only an Owner or Manager can approve financial entries'; end if;
  if p_decision not in ('approve','reject') then raise exception 'Decision must be approve or reject'; end if;
  select * into v_entry from public.financial_journal_entries where id=p_entry_id and shop_id=p_shop_id for update;
  if not found or v_entry.status<>'submitted' then raise exception 'Only submitted entries can be reviewed'; end if;
  if p_decision='approve' and v_entry.created_by=auth.uid() then raise exception 'A different Owner or Manager must approve this financial entry'; end if;
  if p_decision='approve' then
    if exists(select 1 from public.financial_periods p where p.shop_id=p_shop_id and p.status='closed' and v_entry.entry_date between p.start_date and p.end_date) then raise exception 'This entry belongs to a closed accounting period'; end if;
    select coalesce(sum(debit_ugx),0),coalesce(sum(credit_ugx),0) into v_debits,v_credits from public.financial_journal_lines where journal_entry_id=p_entry_id and shop_id=p_shop_id;
    if v_debits<=0 or v_debits<>v_credits then raise exception 'The journal is not balanced'; end if;
  end if;
  update public.financial_journal_entries set status=case when p_decision='approve' then 'posted' else 'rejected' end,
    reviewed_by=auth.uid(),reviewed_at=now(),review_notes=nullif(trim(p_notes),''),
    posted_at=case when p_decision='approve' then now() else null end,updated_at=now()
  where id=p_entry_id and shop_id=p_shop_id;
  insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,before_data,after_data,reason,actor_user_id)
  values(p_shop_id,'journal_entry',p_entry_id,'reviewed',jsonb_build_object('status','submitted'),
    jsonb_build_object('status',case when p_decision='approve' then 'posted' else 'rejected' end),p_notes,auth.uid());
  return jsonb_build_object('success',true,'status',case when p_decision='approve' then 'posted' else 'rejected' end);
end;
$function$;

create or replace function public.review_financial_entry(p_shop_id uuid,p_entry_id uuid,p_decision text,p_notes text default null)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.review_financial_entry($1,$2,$3,$4); $function$;

create or replace function private.request_financial_correction(
  p_shop_id uuid,p_entry_id uuid,p_proposed_entry_date date,p_proposed_memo text,
  p_proposed_reference text,p_proposed_lines jsonb,p_reason text
)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare
  v_entry public.financial_journal_entries%rowtype;
  v_request_id uuid;
  v_debits bigint:=0;
  v_credits bigint:=0;
  v_line jsonb;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then raise exception 'You do not have permission to request a correction'; end if;
  select * into v_entry from public.financial_journal_entries where id=p_entry_id and shop_id=p_shop_id and status='posted' for update;
  if not found then raise exception 'Only posted entries can be corrected through this process'; end if;
  if p_proposed_lines is null or jsonb_typeof(p_proposed_lines)<>'array' or jsonb_array_length(p_proposed_lines)<2 then raise exception 'Provide at least two corrected journal lines'; end if;
  for v_line in select value from jsonb_array_elements(p_proposed_lines) loop
    if not exists(select 1 from public.financial_accounts a where a.id=(v_line->>'account_id')::uuid and a.shop_id=p_shop_id and a.is_active) then raise exception 'A corrected journal line references an invalid account'; end if;
    v_debits:=v_debits+coalesce((v_line->>'debit_ugx')::bigint,0);
    v_credits:=v_credits+coalesce((v_line->>'credit_ugx')::bigint,0);
  end loop;
  if v_debits<=0 or v_debits<>v_credits then raise exception 'The proposed correction must balance'; end if;
  insert into public.financial_correction_requests(shop_id,journal_entry_id,proposed_entry_date,proposed_memo,proposed_reference,proposed_lines,reason)
  values(p_shop_id,p_entry_id,p_proposed_entry_date,trim(p_proposed_memo),nullif(trim(p_proposed_reference),''),p_proposed_lines,trim(p_reason))
  returning id into v_request_id;
  insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,after_data,reason,actor_user_id)
  values(p_shop_id,'journal_entry',p_entry_id,'correction_requested',jsonb_build_object('request_id',v_request_id),p_reason,auth.uid());
  return v_request_id;
end;
$function$;

create or replace function public.request_financial_correction(
  p_shop_id uuid,p_entry_id uuid,p_proposed_entry_date date,p_proposed_memo text,
  p_proposed_reference text,p_proposed_lines jsonb,p_reason text
)
returns uuid language sql security invoker set search_path=''
as $function$ select private.request_financial_correction($1,$2,$3,$4,$5,$6,$7); $function$;

create or replace function private.review_financial_correction(p_shop_id uuid,p_request_id uuid,p_decision text,p_notes text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_request public.financial_correction_requests%rowtype;
  v_original public.financial_journal_entries%rowtype;
  v_reversal_id uuid;
  v_replacement_id uuid;
  v_line record;
  v_json_line jsonb;
  v_debits bigint:=0;
  v_credits bigint:=0;
  v_line_number integer:=0;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager']::text[]) then raise exception 'Only an Owner or Manager can review correction requests'; end if;
  if p_decision not in ('approve','reject') then raise exception 'Decision must be approve or reject'; end if;
  select * into v_request from public.financial_correction_requests where id=p_request_id and shop_id=p_shop_id for update;
  if not found or v_request.status<>'pending' then raise exception 'Correction request is no longer pending'; end if;
  if p_decision='approve' and v_request.requested_by=auth.uid() then raise exception 'A different Owner or Manager must approve this correction'; end if;
  select * into v_original from public.financial_journal_entries where id=v_request.journal_entry_id and shop_id=p_shop_id for update;
  if not found or v_original.status<>'posted' then raise exception 'Original entry is no longer eligible for correction'; end if;
  if p_decision='reject' then
    update public.financial_correction_requests set status='rejected',reviewed_by=auth.uid(),reviewed_at=now(),review_notes=nullif(trim(p_notes),''),updated_at=now() where id=p_request_id;
    insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,reason,actor_user_id)
    values(p_shop_id,'correction_request',p_request_id,'correction_rejected',p_notes,auth.uid());
    return jsonb_build_object('success',true,'status','rejected');
  end if;
  if exists(select 1 from public.financial_periods p where p.shop_id=p_shop_id and p.status='closed'
    and (v_original.entry_date between p.start_date and p.end_date or v_request.proposed_entry_date between p.start_date and p.end_date)) then
    raise exception 'A correction affecting a closed period requires a separate approved adjustment in an open period';
  end if;

  insert into public.financial_journal_entries(shop_id,entry_date,source_type,memo,reference,status,created_by,reviewed_by,reviewed_at,posted_at,reversal_of_id)
  values(p_shop_id,current_date,'correction_reversal','Reversal of '||v_original.entry_number,v_original.entry_number,'posted',auth.uid(),auth.uid(),now(),now(),v_original.id)
  returning id into v_reversal_id;
  for v_line in select * from public.financial_journal_lines where journal_entry_id=v_original.id and shop_id=p_shop_id order by line_number loop
    insert into public.financial_journal_lines(shop_id,journal_entry_id,account_id,line_number,description,debit_ugx,credit_ugx)
    values(p_shop_id,v_reversal_id,v_line.account_id,v_line.line_number,'Reversal: '||coalesce(v_line.description,v_original.memo),v_line.credit_ugx,v_line.debit_ugx);
  end loop;

  select coalesce(sum((value->>'debit_ugx')::bigint),0),coalesce(sum((value->>'credit_ugx')::bigint),0)
  into v_debits,v_credits from jsonb_array_elements(v_request.proposed_lines);
  if v_debits<=0 or v_debits<>v_credits then raise exception 'Correction lines are no longer balanced'; end if;

  insert into public.financial_journal_entries(shop_id,entry_date,source_type,memo,reference,status,created_by,reviewed_by,reviewed_at,posted_at)
  values(p_shop_id,v_request.proposed_entry_date,'correction_replacement',v_request.proposed_memo,v_request.proposed_reference,'posted',auth.uid(),auth.uid(),now(),now())
  returning id into v_replacement_id;
  for v_json_line in select value from jsonb_array_elements(v_request.proposed_lines) loop
    v_line_number:=v_line_number+1;
    insert into public.financial_journal_lines(shop_id,journal_entry_id,account_id,line_number,description,debit_ugx,credit_ugx)
    values(p_shop_id,v_replacement_id,(v_json_line->>'account_id')::uuid,v_line_number,
      nullif(v_json_line->>'description',''),coalesce((v_json_line->>'debit_ugx')::bigint,0),coalesce((v_json_line->>'credit_ugx')::bigint,0));
  end loop;

  update public.financial_journal_entries set status='reversed',reversed_at=now(),reversed_by=auth.uid(),updated_at=now()
  where id=v_original.id and shop_id=p_shop_id;
  update public.financial_correction_requests set status='approved',reviewed_by=auth.uid(),reviewed_at=now(),
    review_notes=nullif(trim(p_notes),''),reversal_entry_id=v_reversal_id,replacement_entry_id=v_replacement_id,
    applied_at=now(),updated_at=now() where id=p_request_id;
  insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,before_data,after_data,reason,actor_user_id)
  values(p_shop_id,'journal_entry',v_original.id,'correction_applied',
    jsonb_build_object('entry_number',v_original.entry_number,'status','posted'),
    jsonb_build_object('reversal_entry_id',v_reversal_id,'replacement_entry_id',v_replacement_id),v_request.reason,auth.uid());
  return jsonb_build_object('success',true,'status','approved','reversal_entry_id',v_reversal_id,'replacement_entry_id',v_replacement_id);
end;
$function$;

create or replace function public.review_financial_correction(p_shop_id uuid,p_request_id uuid,p_decision text,p_notes text default null)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.review_financial_correction($1,$2,$3,$4); $function$;

create or replace function private.close_financial_period(p_shop_id uuid,p_period_id uuid,p_notes text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_period public.financial_periods%rowtype;
  v_pending integer;
  v_debits numeric;
  v_credits numeric;
  v_assets numeric;
  v_liabilities numeric;
  v_equity numeric;
  v_revenue numeric;
  v_expenses numeric;
  v_current_assets numeric;
  v_current_liabilities numeric;
  v_snapshot jsonb;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager']::text[]) then raise exception 'Only an Owner or Manager can close an accounting period'; end if;
  select * into v_period from public.financial_periods where id=p_period_id and shop_id=p_shop_id for update;
  if not found or v_period.status='closed' then raise exception 'Accounting period not found or already closed'; end if;
  select count(*) into v_pending from public.financial_journal_entries
  where shop_id=p_shop_id and entry_date between v_period.start_date and v_period.end_date and status in ('draft','submitted');
  if v_pending>0 then raise exception 'Resolve all draft and submitted financial entries before closing this period'; end if;
  select coalesce(sum(l.debit_ugx),0),coalesce(sum(l.credit_ugx),0) into v_debits,v_credits
  from public.financial_journal_lines l join public.financial_journal_entries e on e.id=l.journal_entry_id and e.shop_id=l.shop_id
  where l.shop_id=p_shop_id and e.entry_date<=v_period.end_date and e.status='posted';
  if v_debits<>v_credits then raise exception 'Trial Balance is not balanced'; end if;

  with account_balances as (
    select a.account_type,a.is_current,
      coalesce(sum(l.debit_ugx) filter(where e.id is not null),0) as debits,
      coalesce(sum(l.credit_ugx) filter(where e.id is not null),0) as credits
    from public.financial_accounts a
    left join public.financial_journal_lines l on l.account_id=a.id and l.shop_id=a.shop_id
    left join public.financial_journal_entries e on e.id=l.journal_entry_id and e.shop_id=l.shop_id
      and e.entry_date<=v_period.end_date and e.status='posted'
    where a.shop_id=p_shop_id group by a.account_type,a.is_current
  )
  select
    coalesce(sum(greatest(debits-credits,0)) filter(where account_type='asset'),0),
    coalesce(sum(greatest(credits-debits,0)) filter(where account_type='liability'),0),
    coalesce(sum(greatest(credits-debits,0)) filter(where account_type='equity'),0),
    coalesce(sum(greatest(credits-debits,0)) filter(where account_type='revenue'),0),
    coalesce(sum(greatest(debits-credits,0)) filter(where account_type='expense'),0),
    coalesce(sum(greatest(debits-credits,0)) filter(where account_type='asset' and is_current),0),
    coalesce(sum(greatest(credits-debits,0)) filter(where account_type='liability' and is_current),0)
  into v_assets,v_liabilities,v_equity,v_revenue,v_expenses,v_current_assets,v_current_liabilities
  from account_balances;

  v_equity:=v_equity + v_revenue - v_expenses;
  v_snapshot:=jsonb_build_object('period_type',v_period.period_type,'start_date',v_period.start_date,'end_date',v_period.end_date,
    'total_assets',v_assets,'total_liabilities',v_liabilities,'owners_equity',v_equity,
    'revenue_to_date',v_revenue,'expenses_to_date',v_expenses,'net_profit_to_date',v_revenue-v_expenses,
    'current_assets',v_current_assets,'current_liabilities',v_current_liabilities,
    'working_capital',v_current_assets-v_current_liabilities,'trial_balance_debits',v_debits,'trial_balance_credits',v_credits,'generated_at',now());
  update public.financial_periods set status='closed',statement_snapshot=v_snapshot,closed_at=now(),closed_by=auth.uid(),
    review_notes=nullif(trim(p_notes),''),updated_at=now() where id=p_period_id and shop_id=p_shop_id;
  insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,after_data,reason,actor_user_id)
  values(p_shop_id,'financial_period',p_period_id,'period_closed',v_snapshot,p_notes,auth.uid());
  return jsonb_build_object('success',true,'snapshot',v_snapshot);
end;
$function$;

create or replace function public.close_financial_period(p_shop_id uuid,p_period_id uuid,p_notes text default null)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.close_financial_period($1,$2,$3); $function$;

grant usage on schema private to authenticated;
revoke all on function private.initialize_financial_chart(uuid) from public,anon;
revoke all on function private.ensure_financial_periods(uuid,date) from public,anon;
revoke all on function private.submit_financial_entry(uuid,uuid) from public,anon;
revoke all on function private.review_financial_entry(uuid,uuid,text,text) from public,anon;
revoke all on function private.request_financial_correction(uuid,uuid,date,text,text,jsonb,text) from public,anon;
revoke all on function private.review_financial_correction(uuid,uuid,text,text) from public,anon;
revoke all on function private.close_financial_period(uuid,uuid,text) from public,anon;
grant execute on function private.initialize_financial_chart(uuid) to authenticated;
grant execute on function private.ensure_financial_periods(uuid,date) to authenticated;
grant execute on function private.submit_financial_entry(uuid,uuid) to authenticated;
grant execute on function private.review_financial_entry(uuid,uuid,text,text) to authenticated;
grant execute on function private.request_financial_correction(uuid,uuid,date,text,text,jsonb,text) to authenticated;
grant execute on function private.review_financial_correction(uuid,uuid,text,text) to authenticated;
grant execute on function private.close_financial_period(uuid,uuid,text) to authenticated;

revoke all on function public.initialize_financial_chart(uuid) from public,anon;
revoke all on function public.ensure_financial_periods(uuid,date) from public,anon;
revoke all on function public.submit_financial_entry(uuid,uuid) from public,anon;
revoke all on function public.review_financial_entry(uuid,uuid,text,text) from public,anon;
revoke all on function public.request_financial_correction(uuid,uuid,date,text,text,jsonb,text) from public,anon;
revoke all on function public.review_financial_correction(uuid,uuid,text,text) from public,anon;
revoke all on function public.close_financial_period(uuid,uuid,text) from public,anon;
grant execute on function public.initialize_financial_chart(uuid) to authenticated;
grant execute on function public.ensure_financial_periods(uuid,date) to authenticated;
grant execute on function public.submit_financial_entry(uuid,uuid) to authenticated;
grant execute on function public.review_financial_entry(uuid,uuid,text,text) to authenticated;
grant execute on function public.request_financial_correction(uuid,uuid,date,text,text,jsonb,text) to authenticated;
grant execute on function public.review_financial_correction(uuid,uuid,text,text) to authenticated;
grant execute on function public.close_financial_period(uuid,uuid,text) to authenticated;


-- Allow the submitter to withdraw a pending entry for edits inside the configured correction window.
create or replace function private.withdraw_financial_entry(p_shop_id uuid,p_entry_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_entry public.financial_journal_entries%rowtype;
  v_window integer;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to withdraw a financial entry';
  end if;
  select * into v_entry from public.financial_journal_entries
    where id=p_entry_id and shop_id=p_shop_id for update;
  if not found or v_entry.status<>'submitted' then raise exception 'Only submitted entries can be withdrawn'; end if;
  if v_entry.created_by<>auth.uid() and not public.has_shop_role(p_shop_id,array['owner','manager']::text[]) then
    raise exception 'Only the submitter, Owner or Manager can withdraw this entry';
  end if;
  select correction_window_hours into v_window from public.shop_finance_settings where shop_id=p_shop_id;
  v_window:=coalesce(v_window,24);
  if now()>v_entry.submitted_at + make_interval(hours=>v_window) then
    raise exception 'The correction window has expired. Submit a correction request for approval instead';
  end if;
  if exists(select 1 from public.financial_periods p where p.shop_id=p_shop_id and p.status='closed'
    and v_entry.entry_date between p.start_date and p.end_date) then
    raise exception 'This entry belongs to a closed period';
  end if;
  update public.financial_journal_entries set status='draft',submitted_by=null,submitted_at=null,
    reviewed_by=null,reviewed_at=null,review_notes=null,updated_at=now()
  where id=p_entry_id and shop_id=p_shop_id;
  insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,before_data,after_data,reason,actor_user_id)
  values(p_shop_id,'journal_entry',p_entry_id,'submission_withdrawn',
    jsonb_build_object('status','submitted'),jsonb_build_object('status','draft'),
    'Withdrawn for correction inside the configured correction window',auth.uid());
  return jsonb_build_object('success',true,'status','draft');
end;
$function$;

create or replace function public.withdraw_financial_entry(p_shop_id uuid,p_entry_id uuid)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.withdraw_financial_entry($1,$2); $function$;

revoke all on function private.withdraw_financial_entry(uuid,uuid) from public,anon;
grant execute on function private.withdraw_financial_entry(uuid,uuid) to authenticated;
revoke all on function public.withdraw_financial_entry(uuid,uuid) from public,anon;
grant execute on function public.withdraw_financial_entry(uuid,uuid) to authenticated;

  and public.has_shop_role(((storage.foldername(name))[1])::uuid,array['owner','manager','accountant']::text[]));
drop policy if exists "finance documents storage insert" on storage.objects;
create policy "finance documents storage insert" on storage.objects for insert to authenticated
with check (bucket_id='finance-documents' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.has_shop_role(((storage.foldername(name))[1])::uuid,array['owner','manager','accountant']::text[]));
drop policy if exists "finance documents storage delete" on storage.objects;
create policy "finance documents storage delete" on storage.objects for delete to authenticated
using (bucket_id='finance-documents' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.has_shop_role(((storage.foldername(name))[1])::uuid,array['owner','manager']::text[]));

create or replace function private.initialize_financial_chart(p_shop_id uuid)
returns integer language plpgsql security definer set search_path=''
as $function$
declare v_count integer;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to initialize the financial chart';
  end if;
  insert into public.financial_accounts(shop_id,code,name,account_type,account_subtype,normal_balance,is_current,is_cash_account)
  values
    (p_shop_id,'1000','Cash on Hand','asset','cash','debit',true,true),
    (p_shop_id,'1010','Bank Accounts','asset','bank','debit',true,true),
    (p_shop_id,'1020','Mobile Money','asset','mobile_money','debit',true,true),
    (p_shop_id,'1100','Trade Receivables','asset','receivables','debit',true,false),
    (p_shop_id,'1200','Inventory','asset','inventory','debit',true,false),
    (p_shop_id,'1300','Prepayments','asset','prepayments','debit',true,false),
    (p_shop_id,'1500','Equipment and Fixtures','asset','equipment','debit',false,false),
    (p_shop_id,'2000','Supplier Payables','liability','payables','credit',true,false),
    (p_shop_id,'2100','Payroll Payable','liability','payroll_payable','credit',true,false),
    (p_shop_id,'2200','Other Current Liabilities','liability','other_current','credit',true,false),
    (p_shop_id,'2300','Business Loans','liability','loans','credit',false,false),
    (p_shop_id,'3000','Owner Capital','equity','owner_capital','credit',false,false),
    (p_shop_id,'3100','Retained Earnings','equity','retained_earnings','credit',false,false),
    (p_shop_id,'3900','Opening Balance Adjustment','equity','opening_adjustment','credit',false,false),
    (p_shop_id,'4000','Sales Revenue','revenue','sales','credit',false,false),
    (p_shop_id,'4100','Other Business Income','revenue','other_income','credit',false,false),
    (p_shop_id,'5000','Cost of Goods Sold','expense','cost_of_goods_sold','debit',false,false),
    (p_shop_id,'5100','Sales Returns and Discounts','expense','sales_returns','debit',false,false),
    (p_shop_id,'6000','Rent','expense','rent','debit',false,false),
    (p_shop_id,'6100','Utilities','expense','utilities','debit',false,false),
    (p_shop_id,'6200','Salaries and Wages','expense','salaries','debit',false,false),
    (p_shop_id,'6300','Transport','expense','transport','debit',false,false),
    (p_shop_id,'6400','Marketing','expense','marketing','debit',false,false),
    (p_shop_id,'6500','Other Operating Expenses','expense','other_expenses','debit',false,false)
  on conflict(shop_id,code) do nothing;
  get diagnostics v_count=row_count;
  return v_count;
end;
$function$;

create or replace function public.initialize_financial_chart(p_shop_id uuid)
returns integer language sql security invoker set search_path=''
as $function$ select private.initialize_financial_chart($1); $function$;

create or replace function private.ensure_financial_periods(p_shop_id uuid,p_as_of_date date default current_date)
returns integer language plpgsql security definer set search_path=''
as $function$
declare
  v_shop public.shops%rowtype;
  v_start date;
  v_end date;
  v_count integer:=0;
  v_month integer;
  v_day integer;
  v_fy_start date;
  v_year integer;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to generate financial periods';
  end if;
  select * into v_shop from public.shops where id=p_shop_id;
  if not found then raise exception 'Shop not found'; end if;
  select financial_year_start_month,financial_year_start_day into v_month,v_day
    from public.shop_finance_settings where shop_id=p_shop_id;
  v_month:=coalesce(v_month,1); v_day:=coalesce(v_day,1);

  v_start:=date_trunc('week',v_shop.created_at)::date;
  while v_start+6 < date_trunc('week',p_as_of_date::timestamp)::date loop
    v_end:=v_start+6;
    insert into public.financial_periods(shop_id,period_type,period_name,start_date,end_date,generated_at)
    values(p_shop_id,'weekly','Week of '||to_char(v_start,'DD Mon YYYY'),v_start,v_end,now())
    on conflict(shop_id,period_type,start_date,end_date) do nothing;
    if found then v_count:=v_count+1; end if;
    v_start:=v_start+7;
  end loop;

  v_start:=date_trunc('month',v_shop.created_at)::date;
  while (v_start+interval '1 month - 1 day')::date < date_trunc('month',p_as_of_date::timestamp)::date loop
    v_end:=(v_start+interval '1 month - 1 day')::date;
    insert into public.financial_periods(shop_id,period_type,period_name,start_date,end_date,generated_at)
    values(p_shop_id,'monthly',to_char(v_start,'FMMonth YYYY'),v_start,v_end,now())
    on conflict(shop_id,period_type,start_date,end_date) do nothing;
    if found then v_count:=v_count+1; end if;
    v_start:=(v_start+interval '1 month')::date;
  end loop;

  v_year:=extract(year from p_as_of_date)::integer;
  v_fy_start:=make_date(v_year,v_month,least(v_day,extract(day from (make_date(v_year,v_month,1)+interval '1 month - 1 day'))::integer));
  if v_fy_start>=p_as_of_date then
    v_year:=v_year-1;
    v_fy_start:=make_date(v_year,v_month,least(v_day,extract(day from (make_date(v_year,v_month,1)+interval '1 month - 1 day'))::integer));
  end if;
  v_year:=extract(year from v_shop.created_at)::integer;
  v_start:=make_date(v_year,v_month,least(v_day,extract(day from (make_date(v_year,v_month,1)+interval '1 month - 1 day'))::integer));
  if v_start<v_shop.created_at::date then
    v_year:=v_year+1;
    v_start:=make_date(v_year,v_month,least(v_day,extract(day from (make_date(v_year,v_month,1)+interval '1 month - 1 day'))::integer));
  end if;
  while (v_start+interval '1 year - 1 day')::date < v_fy_start loop
    v_end:=(v_start+interval '1 year - 1 day')::date;
    insert into public.financial_periods(shop_id,period_type,period_name,start_date,end_date,generated_at)
    values(p_shop_id,'annual',to_char(v_start,'DD Mon YYYY')||' to '||to_char(v_end,'DD Mon YYYY'),v_start,v_end,now())
    on conflict(shop_id,period_type,start_date,end_date) do nothing;
    if found then v_count:=v_count+1; end if;
    v_start:=(v_start+interval '1 year')::date;
  end loop;
  return v_count;
end;
$function$;

create or replace function public.ensure_financial_periods(p_shop_id uuid,p_as_of_date date default current_date)
returns integer language sql security invoker set search_path=''
as $function$ select private.ensure_financial_periods($1,$2); $function$;

create or replace function private.submit_financial_entry(p_shop_id uuid,p_entry_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_entry public.financial_journal_entries%rowtype;
  v_debits bigint;
  v_credits bigint;
  v_lines integer;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to submit financial entries';
  end if;
  select * into v_entry from public.financial_journal_entries where id=p_entry_id and shop_id=p_shop_id for update;
  if not found or v_entry.status not in ('draft','rejected') then raise exception 'Only draft or rejected entries can be submitted'; end if;
  if exists(select 1 from public.financial_periods p where p.shop_id=p_shop_id and p.status='closed' and v_entry.entry_date between p.start_date and p.end_date) then
    raise exception 'This accounting date belongs to a closed period';
  end if;
  select coalesce(sum(debit_ugx),0),coalesce(sum(credit_ugx),0),count(*) into v_debits,v_credits,v_lines
  from public.financial_journal_lines where journal_entry_id=p_entry_id and shop_id=p_shop_id;
  if v_lines<2 or v_debits<=0 or v_debits<>v_credits then raise exception 'The journal must contain at least two lines and equal debit and credit totals'; end if;
  update public.financial_journal_entries set status='submitted',submitted_by=auth.uid(),submitted_at=now(),
    reviewed_by=null,reviewed_at=null,review_notes=null,updated_at=now() where id=p_entry_id and shop_id=p_shop_id;
  insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,after_data,actor_user_id)
  values(p_shop_id,'journal_entry',p_entry_id,'submitted',jsonb_build_object('debits',v_debits,'credits',v_credits),auth.uid());
  return jsonb_build_object('success',true,'status','submitted','debit_total',v_debits,'credit_total',v_credits);
end;
$function$;

create or replace function public.submit_financial_entry(p_shop_id uuid,p_entry_id uuid)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.submit_financial_entry($1,$2); $function$;

create or replace function private.review_financial_entry(p_shop_id uuid,p_entry_id uuid,p_decision text,p_notes text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_entry public.financial_journal_entries%rowtype;
  v_debits bigint;
  v_credits bigint;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager']::text[]) then raise exception 'Only an Owner or Manager can approve financial entries'; end if;
  if p_decision not in ('approve','reject') then raise exception 'Decision must be approve or reject'; end if;
  select * into v_entry from public.financial_journal_entries where id=p_entry_id and shop_id=p_shop_id for update;
  if not found or v_entry.status<>'submitted' then raise exception 'Only submitted entries can be reviewed'; end if;
  if p_decision='approve' and v_entry.created_by=auth.uid() then raise exception 'A different Owner or Manager must approve this financial entry'; end if;
  if p_decision='approve' then
    if exists(select 1 from public.financial_periods p where p.shop_id=p_shop_id and p.status='closed' and v_entry.entry_date between p.start_date and p.end_date) then raise exception 'This entry belongs to a closed accounting period'; end if;
    select coalesce(sum(debit_ugx),0),coalesce(sum(credit_ugx),0) into v_debits,v_credits from public.financial_journal_lines where journal_entry_id=p_entry_id and shop_id=p_shop_id;
    if v_debits<=0 or v_debits<>v_credits then raise exception 'The journal is not balanced'; end if;
  end if;
  update public.financial_journal_entries set status=case when p_decision='approve' then 'posted' else 'rejected' end,
    reviewed_by=auth.uid(),reviewed_at=now(),review_notes=nullif(trim(p_notes),''),
    posted_at=case when p_decision='approve' then now() else null end,updated_at=now()
  where id=p_entry_id and shop_id=p_shop_id;
  insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,before_data,after_data,reason,actor_user_id)
  values(p_shop_id,'journal_entry',p_entry_id,'reviewed',jsonb_build_object('status','submitted'),
    jsonb_build_object('status',case when p_decision='approve' then 'posted' else 'rejected' end),p_notes,auth.uid());
  return jsonb_build_object('success',true,'status',case when p_decision='approve' then 'posted' else 'rejected' end);
end;
$function$;

create or replace function public.review_financial_entry(p_shop_id uuid,p_entry_id uuid,p_decision text,p_notes text default null)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.review_financial_entry($1,$2,$3,$4); $function$;

create or replace function private.request_financial_correction(
  p_shop_id uuid,p_entry_id uuid,p_proposed_entry_date date,p_proposed_memo text,
  p_proposed_reference text,p_proposed_lines jsonb,p_reason text
)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare
  v_entry public.financial_journal_entries%rowtype;
  v_request_id uuid;
  v_debits bigint:=0;
  v_credits bigint:=0;
  v_line jsonb;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then raise exception 'You do not have permission to request a correction'; end if;
  select * into v_entry from public.financial_journal_entries where id=p_entry_id and shop_id=p_shop_id and status='posted' for update;
  if not found then raise exception 'Only posted entries can be corrected through this process'; end if;
  if p_proposed_lines is null or jsonb_typeof(p_proposed_lines)<>'array' or jsonb_array_length(p_proposed_lines)<2 then raise exception 'Provide at least two corrected journal lines'; end if;
  for v_line in select value from jsonb_array_elements(p_proposed_lines) loop
    if not exists(select 1 from public.financial_accounts a where a.id=(v_line->>'account_id')::uuid and a.shop_id=p_shop_id and a.is_active) then raise exception 'A corrected journal line references an invalid account'; end if;
    v_debits:=v_debits+coalesce((v_line->>'debit_ugx')::bigint,0);
    v_credits:=v_credits+coalesce((v_line->>'credit_ugx')::bigint,0);
  end loop;
  if v_debits<=0 or v_debits<>v_credits then raise exception 'The proposed correction must balance'; end if;
  insert into public.financial_correction_requests(shop_id,journal_entry_id,proposed_entry_date,proposed_memo,proposed_reference,proposed_lines,reason)
  values(p_shop_id,p_entry_id,p_proposed_entry_date,trim(p_proposed_memo),nullif(trim(p_proposed_reference),''),p_proposed_lines,trim(p_reason))
  returning id into v_request_id;
  insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,after_data,reason,actor_user_id)
  values(p_shop_id,'journal_entry',p_entry_id,'correction_requested',jsonb_build_object('request_id',v_request_id),p_reason,auth.uid());
  return v_request_id;
end;
$function$;

create or replace function public.request_financial_correction(
  p_shop_id uuid,p_entry_id uuid,p_proposed_entry_date date,p_proposed_memo text,
  p_proposed_reference text,p_proposed_lines jsonb,p_reason text
)
returns uuid language sql security invoker set search_path=''
as $function$ select private.request_financial_correction($1,$2,$3,$4,$5,$6,$7); $function$;

create or replace function private.review_financial_correction(p_shop_id uuid,p_request_id uuid,p_decision text,p_notes text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_request public.financial_correction_requests%rowtype;
  v_original public.financial_journal_entries%rowtype;
  v_reversal_id uuid;
  v_replacement_id uuid;
  v_line record;
  v_json_line jsonb;
  v_debits bigint:=0;
  v_credits bigint:=0;
  v_line_number integer:=0;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager']::text[]) then raise exception 'Only an Owner or Manager can review correction requests'; end if;
  if p_decision not in ('approve','reject') then raise exception 'Decision must be approve or reject'; end if;
  select * into v_request from public.financial_correction_requests where id=p_request_id and shop_id=p_shop_id for update;
  if not found or v_request.status<>'pending' then raise exception 'Correction request is no longer pending'; end if;
  if p_decision='approve' and v_request.requested_by=auth.uid() then raise exception 'A different Owner or Manager must approve this correction'; end if;
  select * into v_original from public.financial_journal_entries where id=v_request.journal_entry_id and shop_id=p_shop_id for update;
  if not found or v_original.status<>'posted' then raise exception 'Original entry is no longer eligible for correction'; end if;
  if p_decision='reject' then
    update public.financial_correction_requests set status='rejected',reviewed_by=auth.uid(),reviewed_at=now(),review_notes=nullif(trim(p_notes),''),updated_at=now() where id=p_request_id;
    insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,reason,actor_user_id)
    values(p_shop_id,'correction_request',p_request_id,'correction_rejected',p_notes,auth.uid());
    return jsonb_build_object('success',true,'status','rejected');
  end if;
  if exists(select 1 from public.financial_periods p where p.shop_id=p_shop_id and p.status='closed'
    and (v_original.entry_date between p.start_date and p.end_date or v_request.proposed_entry_date between p.start_date and p.end_date)) then
    raise exception 'A correction affecting a closed period requires a separate approved adjustment in an open period';
  end if;

  insert into public.financial_journal_entries(shop_id,entry_date,source_type,memo,reference,status,created_by,reviewed_by,reviewed_at,posted_at,reversal_of_id)
  values(p_shop_id,current_date,'correction_reversal','Reversal of '||v_original.entry_number,v_original.entry_number,'posted',auth.uid(),auth.uid(),now(),now(),v_original.id)
  returning id into v_reversal_id;
  for v_line in select * from public.financial_journal_lines where journal_entry_id=v_original.id and shop_id=p_shop_id order by line_number loop
    insert into public.financial_journal_lines(shop_id,journal_entry_id,account_id,line_number,description,debit_ugx,credit_ugx)
    values(p_shop_id,v_reversal_id,v_line.account_id,v_line.line_number,'Reversal: '||coalesce(v_line.description,v_original.memo),v_line.credit_ugx,v_line.debit_ugx);
  end loop;

  select coalesce(sum((value->>'debit_ugx')::bigint),0),coalesce(sum((value->>'credit_ugx')::bigint),0)
  into v_debits,v_credits from jsonb_array_elements(v_request.proposed_lines);
  if v_debits<=0 or v_debits<>v_credits then raise exception 'Correction lines are no longer balanced'; end if;

  insert into public.financial_journal_entries(shop_id,entry_date,source_type,memo,reference,status,created_by,reviewed_by,reviewed_at,posted_at)
  values(p_shop_id,v_request.proposed_entry_date,'correction_replacement',v_request.proposed_memo,v_request.proposed_reference,'posted',auth.uid(),auth.uid(),now(),now())
  returning id into v_replacement_id;
  for v_json_line in select value from jsonb_array_elements(v_request.proposed_lines) loop
    v_line_number:=v_line_number+1;
    insert into public.financial_journal_lines(shop_id,journal_entry_id,account_id,line_number,description,debit_ugx,credit_ugx)
    values(p_shop_id,v_replacement_id,(v_json_line->>'account_id')::uuid,v_line_number,
      nullif(v_json_line->>'description',''),coalesce((v_json_line->>'debit_ugx')::bigint,0),coalesce((v_json_line->>'credit_ugx')::bigint,0));
  end loop;

  update public.financial_journal_entries set status='reversed',reversed_at=now(),reversed_by=auth.uid(),updated_at=now()
  where id=v_original.id and shop_id=p_shop_id;
  update public.financial_correction_requests set status='approved',reviewed_by=auth.uid(),reviewed_at=now(),
    review_notes=nullif(trim(p_notes),''),reversal_entry_id=v_reversal_id,replacement_entry_id=v_replacement_id,
    applied_at=now(),updated_at=now() where id=p_request_id;
  insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,before_data,after_data,reason,actor_user_id)
  values(p_shop_id,'journal_entry',v_original.id,'correction_applied',
    jsonb_build_object('entry_number',v_original.entry_number,'status','posted'),
    jsonb_build_object('reversal_entry_id',v_reversal_id,'replacement_entry_id',v_replacement_id),v_request.reason,auth.uid());
  return jsonb_build_object('success',true,'status','approved','reversal_entry_id',v_reversal_id,'replacement_entry_id',v_replacement_id);
end;
$function$;

create or replace function public.review_financial_correction(p_shop_id uuid,p_request_id uuid,p_decision text,p_notes text default null)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.review_financial_correction($1,$2,$3,$4); $function$;

create or replace function private.close_financial_period(p_shop_id uuid,p_period_id uuid,p_notes text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_period public.financial_periods%rowtype;
  v_pending integer;
  v_debits numeric;
  v_credits numeric;
  v_assets numeric;
  v_liabilities numeric;
  v_equity numeric;
  v_revenue numeric;
  v_expenses numeric;
  v_current_assets numeric;
  v_current_liabilities numeric;
  v_snapshot jsonb;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager']::text[]) then raise exception 'Only an Owner or Manager can close an accounting period'; end if;
  select * into v_period from public.financial_periods where id=p_period_id and shop_id=p_shop_id for update;
  if not found or v_period.status='closed' then raise exception 'Accounting period not found or already closed'; end if;
  select count(*) into v_pending from public.financial_journal_entries
  where shop_id=p_shop_id and entry_date between v_period.start_date and v_period.end_date and status in ('draft','submitted');
  if v_pending>0 then raise exception 'Resolve all draft and submitted financial entries before closing this period'; end if;
  select coalesce(sum(l.debit_ugx),0),coalesce(sum(l.credit_ugx),0) into v_debits,v_credits
  from public.financial_journal_lines l join public.financial_journal_entries e on e.id=l.journal_entry_id and e.shop_id=l.shop_id
  where l.shop_id=p_shop_id and e.entry_date<=v_period.end_date and e.status='posted';
  if v_debits<>v_credits then raise exception 'Trial Balance is not balanced'; end if;

  with account_balances as (
    select a.account_type,a.is_current,
      coalesce(sum(l.debit_ugx) filter(where e.id is not null),0) as debits,
      coalesce(sum(l.credit_ugx) filter(where e.id is not null),0) as credits
    from public.financial_accounts a
    left join public.financial_journal_lines l on l.account_id=a.id and l.shop_id=a.shop_id
    left join public.financial_journal_entries e on e.id=l.journal_entry_id and e.shop_id=l.shop_id
      and e.entry_date<=v_period.end_date and e.status='posted'
    where a.shop_id=p_shop_id group by a.account_type,a.is_current
  )
  select
    coalesce(sum(greatest(debits-credits,0)) filter(where account_type='asset'),0),
    coalesce(sum(greatest(credits-debits,0)) filter(where account_type='liability'),0),
    coalesce(sum(greatest(credits-debits,0)) filter(where account_type='equity'),0),
    coalesce(sum(greatest(credits-debits,0)) filter(where account_type='revenue'),0),
    coalesce(sum(greatest(debits-credits,0)) filter(where account_type='expense'),0),
    coalesce(sum(greatest(debits-credits,0)) filter(where account_type='asset' and is_current),0),
    coalesce(sum(greatest(credits-debits,0)) filter(where account_type='liability' and is_current),0)
  into v_assets,v_liabilities,v_equity,v_revenue,v_expenses,v_current_assets,v_current_liabilities
  from account_balances;

  v_equity:=v_equity + v_revenue - v_expenses;
  v_snapshot:=jsonb_build_object('period_type',v_period.period_type,'start_date',v_period.start_date,'end_date',v_period.end_date,
    'total_assets',v_assets,'total_liabilities',v_liabilities,'owners_equity',v_equity,
    'revenue_to_date',v_revenue,'expenses_to_date',v_expenses,'net_profit_to_date',v_revenue-v_expenses,
    'current_assets',v_current_assets,'current_liabilities',v_current_liabilities,
    'working_capital',v_current_assets-v_current_liabilities,'trial_balance_debits',v_debits,'trial_balance_credits',v_credits,'generated_at',now());
  update public.financial_periods set status='closed',statement_snapshot=v_snapshot,closed_at=now(),closed_by=auth.uid(),
    review_notes=nullif(trim(p_notes),''),updated_at=now() where id=p_period_id and shop_id=p_shop_id;
  insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,after_data,reason,actor_user_id)
  values(p_shop_id,'financial_period',p_period_id,'period_closed',v_snapshot,p_notes,auth.uid());
  return jsonb_build_object('success',true,'snapshot',v_snapshot);
end;
$function$;

create or replace function public.close_financial_period(p_shop_id uuid,p_period_id uuid,p_notes text default null)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.close_financial_period($1,$2,$3); $function$;

grant usage on schema private to authenticated;
revoke all on function private.initialize_financial_chart(uuid) from public,anon;
revoke all on function private.ensure_financial_periods(uuid,date) from public,anon;
revoke all on function private.submit_financial_entry(uuid,uuid) from public,anon;
revoke all on function private.review_financial_entry(uuid,uuid,text,text) from public,anon;
revoke all on function private.request_financial_correction(uuid,uuid,date,text,text,jsonb,text) from public,anon;
revoke all on function private.review_financial_correction(uuid,uuid,text,text) from public,anon;
revoke all on function private.close_financial_period(uuid,uuid,text) from public,anon;
grant execute on function private.initialize_financial_chart(uuid) to authenticated;
grant execute on function private.ensure_financial_periods(uuid,date) to authenticated;
grant execute on function private.submit_financial_entry(uuid,uuid) to authenticated;
grant execute on function private.review_financial_entry(uuid,uuid,text,text) to authenticated;
grant execute on function private.request_financial_correction(uuid,uuid,date,text,text,jsonb,text) to authenticated;
grant execute on function private.review_financial_correction(uuid,uuid,text,text) to authenticated;
grant execute on function private.close_financial_period(uuid,uuid,text) to authenticated;

revoke all on function public.initialize_financial_chart(uuid) from public,anon;
revoke all on function public.ensure_financial_periods(uuid,date) from public,anon;
revoke all on function public.submit_financial_entry(uuid,uuid) from public,anon;
revoke all on function public.review_financial_entry(uuid,uuid,text,text) from public,anon;
revoke all on function public.request_financial_correction(uuid,uuid,date,text,text,jsonb,text) from public,anon;
revoke all on function public.review_financial_correction(uuid,uuid,text,text) from public,anon;
revoke all on function public.close_financial_period(uuid,uuid,text) from public,anon;
grant execute on function public.initialize_financial_chart(uuid) to authenticated;
grant execute on function public.ensure_financial_periods(uuid,date) to authenticated;
grant execute on function public.submit_financial_entry(uuid,uuid) to authenticated;
grant execute on function public.review_financial_entry(uuid,uuid,text,text) to authenticated;
grant execute on function public.request_financial_correction(uuid,uuid,date,text,text,jsonb,text) to authenticated;
grant execute on function public.review_financial_correction(uuid,uuid,text,text) to authenticated;
grant execute on function public.close_financial_period(uuid,uuid,text) to authenticated;


-- Allow the submitter to withdraw a pending entry for edits inside the configured correction window.
create or replace function private.withdraw_financial_entry(p_shop_id uuid,p_entry_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_entry public.financial_journal_entries%rowtype;
  v_window integer;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to withdraw a financial entry';
  end if;
  select * into v_entry from public.financial_journal_entries
    where id=p_entry_id and shop_id=p_shop_id for update;
  if not found or v_entry.status<>'submitted' then raise exception 'Only submitted entries can be withdrawn'; end if;
  if v_entry.created_by<>auth.uid() and not public.has_shop_role(p_shop_id,array['owner','manager']::text[]) then
    raise exception 'Only the submitter, Owner or Manager can withdraw this entry';
  end if;
  select correction_window_hours into v_window from public.shop_finance_settings where shop_id=p_shop_id;
  v_window:=coalesce(v_window,24);
  if now()>v_entry.submitted_at + make_interval(hours=>v_window) then
    raise exception 'The correction window has expired. Submit a correction request for approval instead';
  end if;
  if exists(select 1 from public.financial_periods p where p.shop_id=p_shop_id and p.status='closed'
    and v_entry.entry_date between p.start_date and p.end_date) then
    raise exception 'This entry belongs to a closed period';
  end if;
  update public.financial_journal_entries set status='draft',submitted_by=null,submitted_at=null,
    reviewed_by=null,reviewed_at=null,review_notes=null,updated_at=now()
  where id=p_entry_id and shop_id=p_shop_id;
  insert into public.financial_audit_events(shop_id,target_type,target_id,event_type,before_data,after_data,reason,actor_user_id)
  values(p_shop_id,'journal_entry',p_entry_id,'submission_withdrawn',
    jsonb_build_object('status','submitted'),jsonb_build_object('status','draft'),
    'Withdrawn for correction inside the configured correction window',auth.uid());
  return jsonb_build_object('success',true,'status','draft');
end;
$function$;

create or replace function public.withdraw_financial_entry(p_shop_id uuid,p_entry_id uuid)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.withdraw_financial_entry($1,$2); $function$;

revoke all on function private.withdraw_financial_entry(uuid,uuid) from public,anon;
grant execute on function private.withdraw_financial_entry(uuid,uuid) to authenticated;
revoke all on function public.withdraw_financial_entry(uuid,uuid) from public,anon;
grant execute on function public.withdraw_financial_entry(uuid,uuid) to authenticated;
