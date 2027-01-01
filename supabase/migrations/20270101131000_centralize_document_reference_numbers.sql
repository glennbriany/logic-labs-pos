-- Centralize all Stagyon document references in one shop-scoped database sequence.
-- Format: STG-{TYPE}-{YYYYMMDD}-{0001}. External supplier/payment references remain separate.

alter table public.document_sequences
  drop constraint if exists document_sequences_type_check;

alter table public.document_sequences
  add constraint document_sequences_type_check
  check (document_type = any (array[
    'quotation','purchase_order','goods_received','supplier_invoice',
    'supplier_payment','customer_invoice','sales_receipt',
    'sale','financial_entry','expense','payroll','payroll_payment',
    'cash_session','financial_correction','financial_period'
  ]::text[]));

create or replace function private.next_document_number(
  p_shop_id uuid,
  p_document_type text,
  p_sequence_date date default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_prefix text;
  v_date date := coalesce(p_sequence_date, (now() at time zone 'Africa/Kampala')::date);
  v_number bigint;
begin
  if p_shop_id is null then
    raise exception 'A shop is required to generate a document number';
  end if;

  v_prefix := case p_document_type
    when 'quotation' then 'QTN'
    when 'purchase_order' then 'PO'
    when 'goods_received' then 'GRN'
    when 'supplier_invoice' then 'SINV'
    when 'supplier_payment' then 'SPY'
    when 'customer_invoice' then 'INV'
    when 'sales_receipt' then 'RCT'
    when 'sale' then 'SAL'
    when 'financial_entry' then 'FIN'
    when 'expense' then 'EXP'
    when 'payroll' then 'PRL'
    when 'payroll_payment' then 'PRP'
    when 'cash_session' then 'CS'
    when 'financial_correction' then 'COR'
    when 'financial_period' then 'PER'
    else null
  end;

  if v_prefix is null then
    raise exception 'Unsupported document type: %', p_document_type;
  end if;

  insert into public.document_sequences
    (shop_id, document_type, sequence_date, last_number)
  values
    (p_shop_id, p_document_type, v_date, 1)
  on conflict (shop_id, document_type, sequence_date)
  do update set
    last_number = public.document_sequences.last_number + 1,
    updated_at = now()
  returning last_number into v_number;

  return 'STG-' || v_prefix || '-' ||
    to_char(v_date, 'YYYYMMDD') || '-' ||
    lpad(v_number::text, 4, '0');
end;
$function$;

revoke all on function private.next_document_number(uuid,text,date)
  from public, anon, authenticated;

create or replace function public.generate_document_number(
  p_shop_id uuid,
  p_document_type text
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'You must be logged in.';
  end if;

  if not public.has_shop_role(
    p_shop_id,
    array['owner','manager','accountant']::text[]
  ) then
    raise exception 'You do not have permission to generate business documents.';
  end if;

  return private.next_document_number(
    p_shop_id,
    p_document_type,
    (now() at time zone 'Africa/Kampala')::date
  );
end;
$function$;

revoke all on function public.generate_document_number(uuid,text) from public, anon;
grant execute on function public.generate_document_number(uuid,text) to authenticated;

-- A single trigger function assigns the appropriate number to each document table.
create or replace function private.assign_central_document_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_type text;
begin
  case tg_table_name
    when 'sales' then
      new.sale_number := private.next_document_number(new.shop_id, 'sale');
    when 'payments' then
      new.receipt_number := private.next_document_number(new.shop_id, 'sales_receipt');
    when 'business_expenses' then
      new.expense_number := private.next_document_number(new.shop_id, 'expense');
    when 'payroll_records' then
      new.payroll_number := private.next_document_number(new.shop_id, 'payroll');
    when 'payroll_payments' then
      new.payment_number := private.next_document_number(new.shop_id, 'payroll_payment');
    when 'supplier_invoices' then
      new.record_number := private.next_document_number(new.shop_id, 'supplier_invoice');
    when 'supplier_payments' then
      new.payment_number := private.next_document_number(new.shop_id, 'supplier_payment');
    when 'financial_journal_entries' then
      new.entry_number := private.next_document_number(new.shop_id, 'financial_entry');
    when 'financial_cash_sessions' then
      new.session_number := private.next_document_number(new.shop_id, 'cash_session');
    when 'financial_correction_requests' then
      new.correction_number := private.next_document_number(new.shop_id, 'financial_correction');
    when 'financial_periods' then
      new.period_number := private.next_document_number(new.shop_id, 'financial_period');
    else
      raise exception 'Central document numbering is not configured for table %', tg_table_name;
  end case;

  return new;
end;
$function$;

revoke all on function private.assign_central_document_number() from public, anon, authenticated;

-- Add separate Stagyon references where the existing field belongs to an external party.
alter table public.supplier_invoices
  add column if not exists record_number text;

alter table public.payments
  add column if not exists receipt_number text;

alter table public.financial_cash_sessions
  add column if not exists session_number text;

alter table public.financial_correction_requests
  add column if not exists correction_number text;

alter table public.financial_periods
  add column if not exists period_number text;

-- Replace the old random UUID financial entry default. The BEFORE INSERT trigger owns numbering.
alter table public.financial_journal_entries
  alter column entry_number drop default;

-- Backfill internal references for existing records without changing any reference already issued.
do $function$
declare
  v_row record;
begin
  for v_row in
    select id, shop_id, invoice_date
    from public.supplier_invoices
    where record_number is null
    order by invoice_date, created_at, id
  loop
    update public.supplier_invoices
    set record_number = private.next_document_number(v_row.shop_id, 'supplier_invoice', v_row.invoice_date)
    where id = v_row.id and shop_id = v_row.shop_id;
  end loop;

  for v_row in
    select id, shop_id, coalesce(received_at, created_at) as record_at
    from public.payments
    where receipt_number is null
    order by coalesce(received_at, created_at), id
  loop
    update public.payments
    set receipt_number = private.next_document_number(v_row.shop_id, 'sales_receipt', (v_row.record_at at time zone 'Africa/Kampala')::date)
    where id = v_row.id and shop_id = v_row.shop_id;
  end loop;

  for v_row in
    select id, shop_id, opened_at
    from public.financial_cash_sessions
    where session_number is null
    order by opened_at, id
  loop
    update public.financial_cash_sessions
    set session_number = private.next_document_number(v_row.shop_id, 'cash_session', (v_row.opened_at at time zone 'Africa/Kampala')::date)
    where id = v_row.id and shop_id = v_row.shop_id;
  end loop;

  for v_row in
    select id, shop_id, created_at
    from public.financial_correction_requests
    where correction_number is null
    order by created_at, id
  loop
    update public.financial_correction_requests
    set correction_number = private.next_document_number(v_row.shop_id, 'financial_correction', (v_row.created_at at time zone 'Africa/Kampala')::date)
    where id = v_row.id and shop_id = v_row.shop_id;
  end loop;

  for v_row in
    select id, shop_id, start_date
    from public.financial_periods
    where period_number is null
    order by start_date, id
  loop
    update public.financial_periods
    set period_number = private.next_document_number(v_row.shop_id, 'financial_period', start_date)
    where id = v_row.id and shop_id = v_row.shop_id;
  end loop;
end;
$function$;

alter table public.supplier_invoices alter column record_number set not null;
alter table public.payments alter column receipt_number set not null;
alter table public.financial_cash_sessions alter column session_number set not null;
alter table public.financial_correction_requests alter column correction_number set not null;
alter table public.financial_periods alter column period_number set not null;

create unique index if not exists supplier_invoices_shop_record_number_uidx
  on public.supplier_invoices(shop_id, record_number);
create unique index if not exists payments_shop_receipt_number_uidx
  on public.payments(shop_id, receipt_number);
create unique index if not exists financial_cash_sessions_shop_session_number_uidx
  on public.financial_cash_sessions(shop_id, session_number);
create unique index if not exists financial_correction_requests_shop_correction_number_uidx
  on public.financial_correction_requests(shop_id, correction_number);
create unique index if not exists financial_periods_shop_period_number_uidx
  on public.financial_periods(shop_id, period_number);

-- Sale numbers now use the same shop-scoped sequence model as every other document type.
alter table public.sales drop constraint if exists sales_sale_number_key;
create unique index if not exists sales_shop_sale_number_uidx
  on public.sales(shop_id, sale_number);

-- Existing PO, GRN and quotation triggers also use the same centralized engine.
create or replace function public.assign_document_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_table_name = 'purchase_orders' then
    new.order_number := private.next_document_number(new.shop_id, 'purchase_order');
  elsif tg_table_name = 'goods_received' then
    new.received_number := private.next_document_number(new.shop_id, 'goods_received');
  elsif tg_table_name = 'quotations' then
    new.quotation_number := private.next_document_number(new.shop_id, 'quotation');
  else
    raise exception 'Unsupported document table.';
  end if;

  return new;
end;
$function$;

revoke all on function public.assign_document_number() from public, anon, authenticated;

-- Install central number assignment before each record is inserted.
drop trigger if exists central_number_sales on public.sales;
create trigger central_number_sales before insert on public.sales
for each row execute function private.assign_central_document_number();

drop trigger if exists central_number_payments on public.payments;
create trigger central_number_payments before insert on public.payments
for each row execute function private.assign_central_document_number();

drop trigger if exists central_number_business_expenses on public.business_expenses;
create trigger central_number_business_expenses before insert on public.business_expenses
for each row execute function private.assign_central_document_number();

drop trigger if exists central_number_payroll_records on public.payroll_records;
create trigger central_number_payroll_records before insert on public.payroll_records
for each row execute function private.assign_central_document_number();

drop trigger if exists central_number_payroll_payments on public.payroll_payments;
create trigger central_number_payroll_payments before insert on public.payroll_payments
for each row execute function private.assign_central_document_number();

drop trigger if exists central_number_supplier_invoices on public.supplier_invoices;
create trigger central_number_supplier_invoices before insert on public.supplier_invoices
for each row execute function private.assign_central_document_number();

drop trigger if exists central_number_supplier_payments on public.supplier_payments;
create trigger central_number_supplier_payments before insert on public.supplier_payments
for each row execute function private.assign_central_document_number();

drop trigger if exists central_number_financial_entries on public.financial_journal_entries;
create trigger central_number_financial_entries before insert on public.financial_journal_entries
for each row execute function private.assign_central_document_number();

drop trigger if exists central_number_financial_cash_sessions on public.financial_cash_sessions;
create trigger central_number_financial_cash_sessions before insert on public.financial_cash_sessions
for each row execute function private.assign_central_document_number();

drop trigger if exists central_number_financial_corrections on public.financial_correction_requests;
create trigger central_number_financial_corrections before insert on public.financial_correction_requests
for each row execute function private.assign_central_document_number();

drop trigger if exists central_number_financial_periods on public.financial_periods;
create trigger central_number_financial_periods before insert on public.financial_periods
for each row execute function private.assign_central_document_number();

-- Keep generated internal references immutable after creation.
create or replace function public.prevent_document_number_change()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_column text;
begin
  v_column := case tg_table_name
    when 'purchase_orders' then 'order_number'
    when 'goods_received' then 'received_number'
    when 'quotations' then 'quotation_number'
    when 'sales' then 'sale_number'
    when 'payments' then 'receipt_number'
    when 'business_expenses' then 'expense_number'
    when 'payroll_records' then 'payroll_number'
    when 'payroll_payments' then 'payment_number'
    when 'supplier_invoices' then 'record_number'
    when 'supplier_payments' then 'payment_number'
    when 'financial_journal_entries' then 'entry_number'
    when 'financial_cash_sessions' then 'session_number'
    when 'financial_correction_requests' then 'correction_number'
    when 'financial_periods' then 'period_number'
    else null
  end;

  if v_column is not null
     and (to_jsonb(new) ->> v_column) is distinct from (to_jsonb(old) ->> v_column) then
    raise exception 'Generated document references cannot be changed.';
  end if;

  return new;
end;
$function$;

do $function$
declare
  v_table text;
  v_trigger text;
begin
  foreach v_table in array array[
    'sales','payments','business_expenses','payroll_records','payroll_payments',
    'supplier_invoices','supplier_payments','financial_journal_entries',
    'financial_cash_sessions','financial_correction_requests','financial_periods'
  ]
  loop
    v_trigger := 'central_reference_immutable_' || v_table;
    execute format('drop trigger if exists %I on public.%I', v_trigger, v_table);
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.prevent_document_number_change()',
      v_trigger, v_table
    );
  end loop;
end;
$function$;
