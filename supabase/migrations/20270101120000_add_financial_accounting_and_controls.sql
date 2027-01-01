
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
using (bucket_id='finance-documents' and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and public.has_shop_role(((storage.foldername(name))[1])::uuid,array['owner','manager','accountant']::text[]));
drop policy if exists "finance documents storage insert" on storage.objects;
create policy "finance documents storage insert" on storage.objects for insert to authenticated
with check (bucket_id='finance-documents' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.has_shop_role(((storage.foldername(name))[1])::uuid,array['owner','manager','accountant']::text[]));