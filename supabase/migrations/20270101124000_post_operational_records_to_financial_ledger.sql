
-- Connect operational POS, purchasing, expense and payroll records to the Finance Centre ledger.
-- Source postings are immutable, idempotent and kept separate from manual journals.

alter table public.financial_journal_entries
  add column if not exists source_key text;

create unique index if not exists financial_journal_entries_source_key_uidx
  on public.financial_journal_entries(shop_id, source_key)
  where source_key is not null;

create or replace function private.ensure_financial_chart_for_posting(p_shop_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_count integer;
begin
  if not exists (select 1 from public.shops where id = p_shop_id and is_active = true) then
    raise exception 'Active shop not found for financial posting';
  end if;

  insert into public.financial_accounts
    (shop_id, code, name, account_type, account_subtype, normal_balance, is_current, is_cash_account)
  values
    (p_shop_id,'1000','Cash on Hand','asset','cash','debit',true,true),
    (p_shop_id,'1010','Bank Accounts','asset','bank','debit',true,true),
    (p_shop_id,'1020','Mobile Money','asset','mobile_money','debit',true,true),
    (p_shop_id,'1090','Unallocated Payment Clearing','asset','payment_clearing','debit',true,false),
    (p_shop_id,'1100','Trade Receivables','asset','receivables','debit',true,false),
    (p_shop_id,'1200','Inventory','asset','inventory','debit',true,false),
    (p_shop_id,'1300','Prepayments','asset','prepayments','debit',true,false),
    (p_shop_id,'1500','Equipment and Fixtures','asset','equipment','debit',false,false),
    (p_shop_id,'2000','Supplier Payables','liability','payables','credit',true,false),
    (p_shop_id,'2050','Goods Received Not Invoiced','liability','goods_received_not_invoiced','credit',true,false),
    (p_shop_id,'2100','Payroll Payable','liability','payroll_payable','credit',true,false),
    (p_shop_id,'2200','Other Current Liabilities','liability','other_current','credit',true,false),
    (p_shop_id,'2300','Business Loans','liability','loans','credit',false,false),
    (p_shop_id,'2400','Sales Tax Payable','liability','sales_tax','credit',true,false),
    (p_shop_id,'3000','Owner Capital','equity','owner_capital','credit',false,false),
    (p_shop_id,'3100','Retained Earnings','equity','retained_earnings','credit',false,false),
    (p_shop_id,'3900','Opening Balance Adjustment','equity','opening_adjustment','credit',false,false),
    (p_shop_id,'4000','Sales Revenue','revenue','sales','credit',false,false),
    (p_shop_id,'4100','Other Business Income','revenue','other_income','credit',false,false),
    (p_shop_id,'4190','Cash Over / Short Income','revenue','cash_over_short','credit',false,false),
    (p_shop_id,'5000','Cost of Goods Sold','expense','cost_of_goods_sold','debit',false,false),
    (p_shop_id,'5100','Sales Returns and Discounts','expense','sales_returns','debit',false,false),
    (p_shop_id,'6000','Rent','expense','rent','debit',false,false),
    (p_shop_id,'6100','Utilities','expense','utilities','debit',false,false),
    (p_shop_id,'6200','Salaries and Wages','expense','salaries','debit',false,false),
    (p_shop_id,'6300','Transport','expense','transport','debit',false,false),
    (p_shop_id,'6400','Marketing','expense','marketing','debit',false,false),
    (p_shop_id,'6500','Other Operating Expenses','expense','other_expenses','debit',false,false),
    (p_shop_id,'6590','Cash Shortage Expense','expense','cash_shortage','debit',false,false)
  on conflict (shop_id, code) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$function$;

revoke all on function private.ensure_financial_chart_for_posting(uuid) from public, anon, authenticated;

-- Keep the user-facing chart initializer in sync with the full account list.
create or replace function private.initialize_financial_chart(p_shop_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null
     or not public.has_shop_role(p_shop_id, array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to initialize the financial chart';
  end if;
  return private.ensure_financial_chart_for_posting(p_shop_id);
end;
$function$;

insert into public.shop_finance_settings (shop_id)
select id from public.shops
on conflict (shop_id) do nothing;

create or replace function private.finance_cash_account_code(p_method text)
returns text
language sql
immutable
set search_path = ''
as $function$
  select case lower(replace(coalesce(p_method,''),' ',''))
    when 'cash' then '1000'
    when 'mobile_money' then '1020'
    when 'mtn_momo' then '1020'
    when 'airtel_money' then '1020'
    when 'bank_transfer' then '1010'
    when 'bank' then '1010'
    when 'cheque' then '1010'
    else '1090'
  end;
$function$;

revoke all on function private.finance_cash_account_code(text) from public, anon, authenticated;

create or replace function private.post_financial_source_entry(
  p_shop_id uuid,
  p_source_type text,
  p_source_id uuid,
  p_source_key text,
  p_entry_date date,
  p_memo text,
  p_reference text,
  p_lines jsonb,
  p_actor uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_entry_id uuid;
  v_actor uuid;
  v_item jsonb;
  v_line_number integer := 0;
  v_account_id uuid;
  v_code text;
  v_debit numeric;
  v_credit numeric;
  v_debits numeric := 0;
  v_credits numeric := 0;
begin
  if p_shop_id is null or p_source_key is null or nullif(trim(p_source_key),'') is null then
    raise exception 'A shop and unique source key are required for financial posting';
  end if;
  if p_entry_date is null or nullif(trim(p_memo),'') is null then
    raise exception 'A posting date and description are required';
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) < 2 then
    raise exception 'A financial source posting requires at least two journal lines';
  end if;

  perform private.ensure_financial_chart_for_posting(p_shop_id);
  perform pg_advisory_xact_lock(hashtext(p_shop_id::text), hashtext(p_source_key));

  select id into v_entry_id
  from public.financial_journal_entries
  where shop_id = p_shop_id and source_key = p_source_key;

  if v_entry_id is not null then
    return v_entry_id;
  end if;

  if exists (
    select 1 from public.financial_periods p
    where p.shop_id = p_shop_id
      and p.status = 'closed'
      and p_entry_date between p.start_date and p.end_date
  ) then
    raise exception 'This source transaction falls in a closed financial period. Request an authorized adjustment in an open period.';
  end if;

  v_actor := coalesce(p_actor, auth.uid());
  if v_actor is null then
    select sm.user_id into v_actor
    from public.shop_memberships sm
    where sm.shop_id = p_shop_id and sm.role = 'owner' and sm.is_active = true
    order by sm.created_at
    limit 1;
  end if;
  if v_actor is null then
    raise exception 'No active owner is available to attribute this financial posting';
  end if;

  for v_item in
    select value from jsonb_array_elements(p_lines)
  loop
    v_code := nullif(v_item ->> 'account_code','');
    v_debit := coalesce(nullif(v_item ->> 'debit_ugx','')::numeric,0);
    v_credit := coalesce(nullif(v_item ->> 'credit_ugx','')::numeric,0);

    if v_code is null or v_debit < 0 or v_credit < 0
       or v_debit <> trunc(v_debit) or v_credit <> trunc(v_credit)
       or not ((v_debit > 0 and v_credit = 0) or (v_credit > 0 and v_debit = 0)) then
      raise exception 'Invalid financial source journal line';
    end if;

    select a.id into v_account_id
    from public.financial_accounts a
    where a.shop_id = p_shop_id and a.code = v_code and a.is_active = true;

    if v_account_id is null then
      raise exception 'Financial account % is not configured for this shop', v_code;
    end if;

    v_debits := v_debits + v_debit;
    v_credits := v_credits + v_credit;
  end loop;

  if v_debits <= 0 or v_debits <> v_credits then
    raise exception 'Financial source journal is not balanced';
  end if;

  insert into public.financial_journal_entries
    (shop_id, entry_date, source_type, source_id, source_key, memo, reference, status, created_by, posted_at)
  values
    (p_shop_id, p_entry_date, p_source_type, p_source_id, p_source_key,
     trim(p_memo), nullif(trim(p_reference),''), 'posted', v_actor, now())
  returning id into v_entry_id;

  for v_item in
    select value from jsonb_array_elements(p_lines)
  loop
    v_line_number := v_line_number + 1;
    select a.id into v_account_id
    from public.financial_accounts a
    where a.shop_id = p_shop_id and a.code = v_item ->> 'account_code';

    insert into public.financial_journal_lines
      (shop_id, journal_entry_id, account_id, line_number, description, debit_ugx, credit_ugx)
    values
      (p_shop_id, v_entry_id, v_account_id, v_line_number,
       coalesce(nullif(v_item ->> 'description',''),trim(p_memo)),
       coalesce(nullif(v_item ->> 'debit_ugx','')::numeric,0)::bigint,
       coalesce(nullif(v_item ->> 'credit_ugx','')::numeric,0)::bigint);
  end loop;

  insert into public.financial_audit_events
    (shop_id, target_type, target_id, event_type, after_data, reason, actor_user_id)
  values
    (p_shop_id, 'journal_entry', v_entry_id, 'source_transaction_posted',
     jsonb_build_object('source_type',p_source_type,'source_id',p_source_id,'source_key',p_source_key),
     p_memo, v_actor);

  return v_entry_id;
end;
$function$;

revoke all on function private.post_financial_source_entry(uuid,text,uuid,text,date,text,text,jsonb,uuid) from public, anon, authenticated;

create or replace function private.reverse_financial_source_entry(
  p_shop_id uuid,
  p_source_key text,
  p_reversal_date date,
  p_reason text,
  p_actor uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_original public.financial_journal_entries%rowtype;
  v_actor uuid;
  v_reversal_id uuid;
  v_line record;
  v_number integer := 0;
  v_reversal_key text;
begin
  perform pg_advisory_xact_lock(hashtext(p_shop_id::text), hashtext(p_source_key));
  select * into v_original
  from public.financial_journal_entries
  where shop_id = p_shop_id and source_key = p_source_key
  for update;

  if not found or v_original.status <> 'posted' then
    return null;
  end if;

  v_reversal_key := p_source_key || ':reversal';
  select id into v_reversal_id
  from public.financial_journal_entries
  where shop_id = p_shop_id and source_key = v_reversal_key;
  if v_reversal_id is not null then
    return v_reversal_id;
  end if;

  v_actor := coalesce(p_actor, auth.uid());
  if v_actor is null then
    select sm.user_id into v_actor
    from public.shop_memberships sm
    where sm.shop_id = p_shop_id and sm.role = 'owner' and sm.is_active = true
    order by sm.created_at
    limit 1;
  end if;
  if v_actor is null then
    raise exception 'No active owner is available to attribute this financial reversal';
  end if;

  insert into public.financial_journal_entries
    (shop_id, entry_date, source_type, source_id, source_key, memo, reference,
     status, created_by, posted_at, reversal_of_id)
  values
    (p_shop_id, coalesce(p_reversal_date,current_date), 'correction_reversal',
     v_original.id, v_reversal_key, 'Reversal: ' || coalesce(p_reason,v_original.memo),
     v_original.entry_number, 'posted', v_actor, now(), v_original.id)
  returning id into v_reversal_id;

  for v_line in
    select * from public.financial_journal_lines
    where journal_entry_id = v_original.id and shop_id = p_shop_id
    order by line_number
  loop
    v_number := v_number + 1;
    insert into public.financial_journal_lines
      (shop_id, journal_entry_id, account_id, line_number, description, debit_ugx, credit_ugx)
    values
      (p_shop_id, v_reversal_id, v_line.account_id, v_number,
       'Reversal: ' || coalesce(v_line.description,v_original.memo),
       v_line.credit_ugx, v_line.debit_ugx);
  end loop;

  update public.financial_journal_entries
  set status = 'reversed', reversed_at = now(), reversed_by = v_actor, updated_at = now()
  where id = v_original.id and shop_id = p_shop_id;

  insert into public.financial_audit_events
    (shop_id, target_type, target_id, event_type, before_data, after_data, reason, actor_user_id)
  values
    (p_shop_id, 'journal_entry', v_original.id, 'source_transaction_reversed',
     jsonb_build_object('status','posted','entry_number',v_original.entry_number),
     jsonb_build_object('status','reversed','reversal_entry_id',v_reversal_id),
     p_reason, v_actor);

  return v_reversal_id;
end;
$function$;

revoke all on function private.reverse_financial_source_entry(uuid,text,date,text,uuid) from public, anon, authenticated;

create or replace function private.sync_financial_sale(p_sale_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_sale public.sales%rowtype;
  v_actor uuid;
  v_total bigint;
  v_tax bigint;
  v_net bigint;
  v_cost numeric;
  v_lines jsonb;
begin
  select * into v_sale from public.sales where id = p_sale_id;
  if not found or v_sale.status not in ('completed','partially_paid') or v_sale.total_ugx <= 0 then
    return;
  end if;

  v_actor := coalesce(v_sale.cashier_user_id,auth.uid());
  perform private.ensure_financial_chart_for_posting(v_sale.shop_id);

  v_total := v_sale.total_ugx;
  v_tax := least(greatest(coalesce(v_sale.tax_ugx,0),0),v_total);
  v_net := v_total - v_tax;

  v_lines := jsonb_build_array(
    jsonb_build_object('account_code','1100','debit_ugx',v_total,'credit_ugx',0,'description','Customer receivable for sale ' || v_sale.sale_number)
  );
  if v_net > 0 then
    v_lines := v_lines || jsonb_build_array(
      jsonb_build_object('account_code','4000','debit_ugx',0,'credit_ugx',v_net,'description','Net sales revenue')
    );
  end if;
  if v_tax > 0 then
    v_lines := v_lines || jsonb_build_array(
      jsonb_build_object('account_code','2400','debit_ugx',0,'credit_ugx',v_tax,'description','Sales tax collected')
    );
  end if;

  perform private.post_financial_source_entry(
    v_sale.shop_id,'pos_sale',v_sale.id,'sale:' || v_sale.id::text || ':revenue',
    coalesce(v_sale.completed_at at time zone 'Africa/Kampala',v_sale.updated_at at time zone 'Africa/Kampala',v_sale.created_at at time zone 'Africa/Kampala')::date,
    'Sale revenue ' || v_sale.sale_number,v_sale.sale_number,v_lines,v_actor
  );

  select coalesce(sum(si.quantity::numeric * coalesce(nullif(i.purchase_cost_ugx,0),nullif(p.cost_price_ugx,0),0)),0)
  into v_cost
  from public.sale_items si
  join public.products p on p.id = si.product_id
  left join public.inventory_units i on i.id = si.inventory_unit_id
  where si.sale_id = v_sale.id;

  if v_cost > 0 then
    perform private.post_financial_source_entry(
      v_sale.shop_id,'pos_sale',v_sale.id,'sale:' || v_sale.id::text || ':cogs',
      coalesce(v_sale.completed_at at time zone 'Africa/Kampala',v_sale.created_at at time zone 'Africa/Kampala')::date,
      'Cost of goods sold ' || v_sale.sale_number,v_sale.sale_number,
      jsonb_build_array(
        jsonb_build_object('account_code','5000','debit_ugx',round(v_cost)::bigint,'credit_ugx',0,'description','Cost of stock sold'),
        jsonb_build_object('account_code','1200','debit_ugx',0,'credit_ugx',round(v_cost)::bigint,'description','Inventory released on sale')
      ),v_actor
    );
  end if;
end;
$function$;

create or replace function private.sync_financial_payment(p_payment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_payment public.payments%rowtype;
  v_sale_number text;
  v_cash_code text;
begin
  select * into v_payment from public.payments where id = p_payment_id;
  if not found then return; end if;

  if v_payment.status = 'confirmed' and v_payment.amount_ugx > 0 then
    select sale_number into v_sale_number from public.sales where id = v_payment.sale_id;
    v_cash_code := private.finance_cash_account_code(v_payment.method);
    perform private.post_financial_source_entry(
      v_payment.shop_id,'pos_sale',v_payment.id,'payment:' || v_payment.id::text || ':amount:' || v_payment.amount_ugx::text || ':method:' || v_payment.method,
      coalesce(v_payment.received_at at time zone 'Africa/Kampala',v_payment.created_at at time zone 'Africa/Kampala')::date,
      'Customer payment for ' || coalesce(v_sale_number,'sale'),
      coalesce(v_payment.reference,v_payment.provider_transaction_id,v_sale_number),
      jsonb_build_array(
        jsonb_build_object('account_code',v_cash_code,'debit_ugx',v_payment.amount_ugx,'credit_ugx',0,'description','Customer payment received via ' || v_payment.method),
        jsonb_build_object('account_code','1100','debit_ugx',0,'credit_ugx',v_payment.amount_ugx,'description','Reduce customer receivable')
      ),v_payment.received_by_user_id
    );
  end if;
end;
$function$;

create or replace function private.sync_financial_goods_received(p_goods_received_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_receipt public.goods_received%rowtype;
  v_order_number text;
  v_value numeric;
begin
  select * into v_receipt from public.goods_received where id = p_goods_received_id;
  if not found or v_receipt.status <> 'confirmed' then return; end if;

  select po.order_number into v_order_number
  from public.purchase_orders po where po.id = v_receipt.purchase_order_id;

  select coalesce(sum(gri.quantity_accepted * poi.unit_cost),0)
  into v_value
  from public.goods_received_items gri
  join public.purchase_order_items poi
    on poi.id = gri.purchase_order_item_id and poi.shop_id = gri.shop_id
  where gri.goods_received_id = v_receipt.id
    and gri.shop_id = v_receipt.shop_id
    and gri.quantity_accepted > 0
    and poi.product_id is not null;

  if v_value <= 0 then return; end if;

  perform private.post_financial_source_entry(
    v_receipt.shop_id,'supplier_invoice',v_receipt.id,'goods-received:' || v_receipt.id::text,
    v_receipt.received_date,'Inventory received, ' || coalesce(v_order_number,v_receipt.received_number),
    v_receipt.received_number,
    jsonb_build_array(
      jsonb_build_object('account_code','1200','debit_ugx',round(v_value)::bigint,'credit_ugx',0,'description','Accepted stock received'),
      jsonb_build_object('account_code','2050','debit_ugx',0,'credit_ugx',round(v_value)::bigint,'description','Goods received not yet invoiced')
    ),v_receipt.received_by
  );
end;
$function$;

create or replace function private.sync_financial_supplier_invoice(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_invoice public.supplier_invoices%rowtype;
  v_grn_value numeric := 0;
  v_amount numeric;
  v_lines jsonb;
begin
  select * into v_invoice from public.supplier_invoices where id = p_invoice_id;
  if not found or v_invoice.status in ('draft','cancelled') or v_invoice.total_amount <= 0 then
    return;
  end if;

  v_amount := round(v_invoice.total_amount);

  if v_invoice.goods_received_id is not null then
    perform private.sync_financial_goods_received(v_invoice.goods_received_id);
    select coalesce(sum(gri.quantity_accepted * poi.unit_cost),0)
    into v_grn_value
    from public.goods_received_items gri
    join public.purchase_order_items poi
      on poi.id = gri.purchase_order_item_id and poi.shop_id = gri.shop_id
    where gri.goods_received_id = v_invoice.goods_received_id
      and gri.shop_id = v_invoice.shop_id
      and gri.quantity_accepted > 0
      and poi.product_id is not null;
  end if;

  if v_grn_value > 0 then
    v_lines := jsonb_build_array(
      jsonb_build_object('account_code','2050','debit_ugx',round(v_grn_value)::bigint,'credit_ugx',0,'description','Clear goods received not invoiced'),
      jsonb_build_object('account_code','2000','debit_ugx',0,'credit_ugx',v_amount,'description','Supplier invoice payable')
    );
    if v_amount > v_grn_value then
      v_lines := v_lines || jsonb_build_array(
        jsonb_build_object('account_code','1200','debit_ugx',round(v_amount-v_grn_value)::bigint,'credit_ugx',0,'description','Additional supplier invoice inventory cost')
      );
    elsif v_amount < v_grn_value then
      v_lines := v_lines || jsonb_build_array(
        jsonb_build_object('account_code','1200','debit_ugx',0,'credit_ugx',round(v_grn_value-v_amount)::bigint,'description','Supplier invoice cost adjustment')
      );
    end if;
  else
    v_lines := jsonb_build_array(
      jsonb_build_object('account_code','1200','debit_ugx',v_amount,'credit_ugx',0,'description','Inventory purchased'),
      jsonb_build_object('account_code','2000','debit_ugx',0,'credit_ugx',v_amount,'description','Supplier invoice payable')
    );
  end if;

  perform private.post_financial_source_entry(
    v_invoice.shop_id,'supplier_invoice',v_invoice.id,'supplier-invoice:' || v_invoice.id::text,
    v_invoice.invoice_date,'Supplier invoice ' || v_invoice.invoice_number,
    v_invoice.invoice_number,v_lines,v_invoice.created_by
  );
end;
$function$;

create or replace function private.sync_financial_supplier_payment(p_payment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_payment public.supplier_payments%rowtype;
  v_supplier_name text;
  v_cash_code text;
  v_amount bigint;
begin
  select * into v_payment from public.supplier_payments where id = p_payment_id;
  if not found or v_payment.status <> 'completed' or v_payment.amount <= 0 then return; end if;

  select company_name into v_supplier_name
  from public.suppliers where id = v_payment.supplier_id and shop_id = v_payment.shop_id;

  v_amount := round(v_payment.amount)::bigint;
  v_cash_code := private.finance_cash_account_code(v_payment.payment_method);

  perform private.post_financial_source_entry(
    v_payment.shop_id,'supplier_payment',v_payment.id,'supplier-payment:' || v_payment.id::text,
    v_payment.payment_date,'Supplier payment to ' || coalesce(v_supplier_name,'supplier'),
    coalesce(v_payment.reference_number,v_payment.payment_number),
    jsonb_build_array(
      jsonb_build_object('account_code','2000','debit_ugx',v_amount,'credit_ugx',0,'description','Settle supplier payable'),
      jsonb_build_object('account_code',v_cash_code,'debit_ugx',0,'credit_ugx',v_amount,'description','Supplier payment via ' || v_payment.payment_method)
    ),v_payment.paid_by
  );
end;
$function$;

create or replace function private.expense_account_code(p_category text)
returns text
language sql
immutable
set search_path = ''
as $function$
  select case
    when lower(coalesce(p_category,'')) like '%rent%' then '6000'
    when lower(coalesce(p_category,'')) like '%utilit%' or lower(coalesce(p_category,'')) like '%electric%' or lower(coalesce(p_category,'')) like '%internet%' or lower(coalesce(p_category,'')) like '%phone%' then '6100'
    when lower(coalesce(p_category,'')) like '%salary%' or lower(coalesce(p_category,'')) like '%wage%' then '6200'
    when lower(coalesce(p_category,'')) like '%transport%' or lower(coalesce(p_category,'')) like '%fuel%' or lower(coalesce(p_category,'')) like '%delivery%' then '6300'
    when lower(coalesce(p_category,'')) like '%market%' or lower(coalesce(p_category,'')) like '%advert%' then '6400'
    else '6500'
  end;
$function$;

revoke all on function private.expense_account_code(text) from public, anon, authenticated;

create or replace function private.sync_financial_expense(p_expense_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_expense public.business_expenses%rowtype;
  v_amount bigint;
  v_expense_code text;
  v_cash_code text;
begin
  select * into v_expense from public.business_expenses where id = p_expense_id;
  if not found then return; end if;

  if v_expense.status in ('approved','paid') and v_expense.amount > 0 then
    v_amount := round(v_expense.amount)::bigint;
    v_expense_code := private.expense_account_code(v_expense.category);

    perform private.post_financial_source_entry(
      v_expense.shop_id,'expense',v_expense.id,'expense:' || v_expense.id::text || ':accrual',
      v_expense.expense_date,'Business expense, ' || v_expense.category || ': ' || v_expense.description,
      coalesce(v_expense.reference_number,v_expense.expense_number),
      jsonb_build_array(
        jsonb_build_object('account_code',v_expense_code,'debit_ugx',v_amount,'credit_ugx',0,'description',v_expense.description),
        jsonb_build_object('account_code','2200','debit_ugx',0,'credit_ugx',v_amount,'description','Approved expense payable')
      ),v_expense.approved_by
    );
  end if;

  if v_expense.status = 'paid' and v_expense.amount > 0 then
    v_amount := round(v_expense.amount)::bigint;
    v_cash_code := private.finance_cash_account_code(v_expense.payment_method);

    perform private.post_financial_source_entry(
      v_expense.shop_id,'expense',v_expense.id,'expense:' || v_expense.id::text || ':payment',
      coalesce((v_expense.paid_at at time zone 'Africa/Kampala')::date,v_expense.expense_date),
      'Payment of business expense ' || v_expense.expense_number,
      coalesce(v_expense.reference_number,v_expense.expense_number),
      jsonb_build_array(
        jsonb_build_object('account_code','2200','debit_ugx',v_amount,'credit_ugx',0,'description','Settle approved expense'),
        jsonb_build_object('account_code',v_cash_code,'debit_ugx',0,'credit_ugx',v_amount,'description','Expense paid via ' || coalesce(v_expense.payment_method,'other'))
      ),v_expense.paid_by
    );
  end if;
end;
$function$;

create or replace function private.sync_financial_payroll(p_payroll_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_payroll public.payroll_records%rowtype;
  v_amount bigint;
begin
  select * into v_payroll from public.payroll_records where id = p_payroll_id;
  if not found or v_payroll.status not in ('approved','partially_paid','paid') or v_payroll.net_salary <= 0 then
    return;
  end if;

  v_amount := round(v_payroll.net_salary)::bigint;
  perform private.post_financial_source_entry(
    v_payroll.shop_id,'payroll',v_payroll.id,'payroll:' || v_payroll.id::text || ':accrual',
    v_payroll.pay_period_end,'Salary expense for ' || v_payroll.pay_period_start || ' to ' || v_payroll.pay_period_end,
    v_payroll.payroll_number,
    jsonb_build_array(
      jsonb_build_object('account_code','6200','debit_ugx',v_amount,'credit_ugx',0,'description','Approved employee salary expense'),
      jsonb_build_object('account_code','2100','debit_ugx',0,'credit_ugx',v_amount,'description','Salary payable')
    ),v_payroll.approved_by
  );
end;
$function$;

create or replace function private.sync_financial_payroll_payment(p_payment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_payment public.payroll_payments%rowtype;
  v_payroll_number text;
  v_cash_code text;
  v_amount bigint;
begin
  select * into v_payment from public.payroll_payments where id = p_payment_id;
  if not found or v_payment.status <> 'completed' or v_payment.amount <= 0 then return; end if;

  select payroll_number into v_payroll_number
  from public.payroll_records
  where id = v_payment.payroll_record_id and shop_id = v_payment.shop_id;

  v_amount := round(v_payment.amount)::bigint;
  v_cash_code := private.finance_cash_account_code(v_payment.payment_method);

  perform private.post_financial_source_entry(
    v_payment.shop_id,'payroll',v_payment.id,'payroll-payment:' || v_payment.id::text,
    v_payment.payment_date,'Salary payment ' || coalesce(v_payroll_number,'payroll'),
    coalesce(v_payment.reference_number,v_payment.payment_number),
    jsonb_build_array(
      jsonb_build_object('account_code','2100','debit_ugx',v_amount,'credit_ugx',0,'description','Settle salary payable'),
      jsonb_build_object('account_code',v_cash_code,'debit_ugx',0,'credit_ugx',v_amount,'description','Salary payment via ' || v_payment.payment_method)
    ),v_payment.paid_by
  );
end;
$function$;

create or replace function private.sync_financial_return(p_return_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_return public.returns%rowtype;
  v_refund_method text;
  v_cash_code text;
  v_return_cost numeric;
begin
  select * into v_return from public.returns where id = p_return_id;
  if not found or v_return.status <> 'completed' then return; end if;

  if v_return.refund_amount_ugx > 0 then
    v_refund_method := coalesce(v_return.refund_method,'cash');
    v_cash_code := private.finance_cash_account_code(v_refund_method);
    perform private.post_financial_source_entry(
      v_return.shop_id,'refund',v_return.id,'return:' || v_return.id::text || ':refund',
      coalesce((v_return.processed_at at time zone 'Africa/Kampala')::date,v_return.created_at::date),
      'Customer refund ' || v_return.return_number,v_return.return_number,
      jsonb_build_array(
        jsonb_build_object('account_code','5100','debit_ugx',v_return.refund_amount_ugx,'credit_ugx',0,'description','Customer sales return or refund'),
        jsonb_build_object('account_code',v_cash_code,'debit_ugx',0,'credit_ugx',v_return.refund_amount_ugx,'description','Refund paid via ' || v_refund_method)
      ),v_return.processed_by_user_id
    );
  end if;

  select coalesce(sum(ri.quantity::numeric * coalesce(nullif(i.purchase_cost_ugx,0),nullif(p.cost_price_ugx,0),0)),0)
  into v_return_cost
  from public.return_items ri
  join public.products p on p.id = ri.product_id
  left join public.inventory_units i on i.id = ri.inventory_unit_id
  where ri.return_id = v_return.id and ri.outcome = 'return_to_stock';

  if v_return_cost > 0 then
    perform private.post_financial_source_entry(
      v_return.shop_id,'refund',v_return.id,'return:' || v_return.id::text || ':inventory',
      coalesce((v_return.processed_at at time zone 'Africa/Kampala')::date,v_return.created_at::date),
      'Inventory restored from return ' || v_return.return_number,v_return.return_number,
      jsonb_build_array(
        jsonb_build_object('account_code','1200','debit_ugx',round(v_return_cost)::bigint,'credit_ugx',0,'description','Returned stock restored at cost'),
        jsonb_build_object('account_code','5000','debit_ugx',0,'credit_ugx',round(v_return_cost)::bigint,'description','Reverse cost of returned stock')
      ),v_return.processed_by_user_id
    );
  end if;
end;
$function$;

create or replace function private.sync_financial_cash_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.financial_cash_sessions%rowtype;
  v_account_code text;
  v_amount bigint;
  v_lines jsonb;
begin
  select * into v_session from public.financial_cash_sessions where id = p_session_id;
  if not found or v_session.status <> 'reviewed' or coalesce(v_session.variance_ugx,0) = 0 then
    return;
  end if;

  select code into v_account_code
  from public.financial_accounts
  where id = v_session.account_id and shop_id = v_session.shop_id and is_cash_account = true;

  if v_account_code is null then
    raise exception 'The reviewed cash session is not linked to a cash account';
  end if;

  v_amount := abs(v_session.variance_ugx);
  if v_session.variance_ugx > 0 then
    v_lines := jsonb_build_array(
      jsonb_build_object('account_code',v_account_code,'debit_ugx',v_amount,'credit_ugx',0,'description','Cash count surplus'),
      jsonb_build_object('account_code','4190','debit_ugx',0,'credit_ugx',v_amount,'description','Cash over / short income')
    );
  else
    v_lines := jsonb_build_array(
      jsonb_build_object('account_code','6590','debit_ugx',v_amount,'credit_ugx',0,'description','Cash count shortage'),
      jsonb_build_object('account_code',v_account_code,'debit_ugx',0,'credit_ugx',v_amount,'description','Cash shortage adjustment')
    );
  end if;

  perform private.post_financial_source_entry(
    v_session.shop_id,'cash_session',v_session.id,'cash-session:' || v_session.id::text || ':variance',
    (v_session.closed_at at time zone 'Africa/Kampala')::date,
    'Cash session variance adjustment',v_session.id::text,v_lines,v_session.reviewed_by
  );
end;
$function$;

-- Trigger wrappers. Source tables remain authoritative, while the ledger receives immutable postings.
create or replace function private.trg_financial_sync_sale()
returns trigger language plpgsql security definer set search_path=''
as $function$ begin perform private.sync_financial_sale(new.id); return new; end; $function$;

create or replace function private.trg_financial_sync_payment()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare
  v_old_key text;
begin
  if tg_op = 'INSERT' then
    if new.status = 'confirmed' then
      perform private.sync_financial_payment(new.id);
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    v_old_key := 'payment:' || old.id::text || ':amount:' || old.amount_ugx::text || ':method:' || old.method;

    if old.status = 'confirmed' and new.status <> 'confirmed' then
      perform private.reverse_financial_source_entry(
        old.shop_id,v_old_key,
        coalesce((new.updated_at at time zone 'Africa/Kampala')::date,current_date),
        'Customer payment status changed to ' || new.status,old.received_by_user_id
      );
    elsif new.status = 'confirmed' and (
      old.status <> 'confirmed'
      or old.amount_ugx <> new.amount_ugx
      or old.method <> new.method
    ) then
      if old.status = 'confirmed' and (
        old.amount_ugx <> new.amount_ugx or old.method <> new.method
      ) then
        perform private.reverse_financial_source_entry(
          old.shop_id,v_old_key,
          coalesce((new.updated_at at time zone 'Africa/Kampala')::date,current_date),
          'Customer payment corrected',old.received_by_user_id
        );
      end if;
      perform private.sync_financial_payment(new.id);
    end if;
  end if;

  return new;
end;
$function$;

create or replace function private.trg_financial_sync_goods_received()
returns trigger language plpgsql security definer set search_path=''
as $function$ begin perform private.sync_financial_goods_received(new.id); return new; end; $function$;

create or replace function private.trg_financial_sync_supplier_invoice()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
  if tg_op = 'UPDATE' then
    if new.status = 'cancelled' and old.status not in ('draft','cancelled') then
      perform private.reverse_financial_source_entry(new.shop_id,'supplier-invoice:' || new.id::text,current_date,'Supplier invoice cancelled',new.created_by);
    else
      perform private.sync_financial_supplier_invoice(new.id);
    end if;
  else
    perform private.sync_financial_supplier_invoice(new.id);
  end if;
  return new;
end;
$function$;

create or replace function private.trg_financial_sync_supplier_payment()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
  if tg_op = 'UPDATE' then
    if old.status = 'completed' and new.status = 'cancelled' then
      perform private.reverse_financial_source_entry(new.shop_id,'supplier-payment:' || new.id::text,current_date,'Supplier payment cancelled',new.paid_by);
    elsif new.status = 'completed' then
      perform private.sync_financial_supplier_payment(new.id);
    end if;
  elsif new.status = 'completed' then
    perform private.sync_financial_supplier_payment(new.id);
  end if;
  return new;
end;
$function$;

create or replace function private.trg_financial_sync_expense()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
  if tg_op = 'UPDATE' then
    if new.status = 'cancelled' and old.status in ('approved','paid') then
      perform private.reverse_financial_source_entry(new.shop_id,'expense:' || new.id::text || ':payment',current_date,'Business expense payment cancelled',new.paid_by);
      perform private.reverse_financial_source_entry(new.shop_id,'expense:' || new.id::text || ':accrual',current_date,'Business expense cancelled',new.approved_by);
    else
      perform private.sync_financial_expense(new.id);
    end if;
  else
    perform private.sync_financial_expense(new.id);
  end if;
  return new;
end;
$function$;

create or replace function private.trg_financial_sync_payroll()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
  if tg_op = 'UPDATE' then
    if new.status = 'cancelled' and old.status in ('approved','partially_paid','paid') then
      perform private.reverse_financial_source_entry(new.shop_id,'payroll:' || new.id::text || ':accrual',current_date,'Payroll cancelled',new.approved_by);
    else
      perform private.sync_financial_payroll(new.id);
    end if;
  else
    perform private.sync_financial_payroll(new.id);
  end if;
  return new;
end;
$function$;

create or replace function private.trg_financial_sync_payroll_payment()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
  if tg_op = 'UPDATE' then
    if old.status = 'completed' and new.status = 'cancelled' then
      perform private.reverse_financial_source_entry(new.shop_id,'payroll-payment:' || new.id::text,current_date,'Payroll payment cancelled',new.paid_by);
    elsif new.status = 'completed' then
      perform private.sync_financial_payroll_payment(new.id);
    end if;
  elsif new.status = 'completed' then
    perform private.sync_financial_payroll_payment(new.id);
  end if;
  return new;
end;
$function$;

create or replace function private.trg_financial_sync_return()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
  if tg_op = 'UPDATE' then
    if old.status = 'completed' and new.status = 'cancelled' then
      perform private.reverse_financial_source_entry(new.shop_id,'return:' || new.id::text || ':refund',current_date,'Customer return cancelled',new.processed_by_user_id);
      perform private.reverse_financial_source_entry(new.shop_id,'return:' || new.id::text || ':inventory',current_date,'Returned inventory adjustment cancelled',new.processed_by_user_id);
    elsif new.status = 'completed' then
      perform private.sync_financial_return(new.id);
    end if;
  elsif new.status = 'completed' then
    perform private.sync_financial_return(new.id);
  end if;
  return new;
end;
$function$;

create or replace function private.trg_financial_sync_cash_session()
returns trigger language plpgsql security definer set search_path=''
as $function$ begin perform private.sync_financial_cash_session(new.id); return new; end; $function$;

revoke all on function private.trg_financial_sync_sale() from public,anon,authenticated;
revoke all on function private.trg_financial_sync_payment() from public,anon,authenticated;
revoke all on function private.trg_financial_sync_goods_received() from public,anon,authenticated;
revoke all on function private.trg_financial_sync_supplier_invoice() from public,anon,authenticated;
revoke all on function private.trg_financial_sync_supplier_payment() from public,anon,authenticated;
revoke all on function private.trg_financial_sync_expense() from public,anon,authenticated;
revoke all on function private.trg_financial_sync_payroll() from public,anon,authenticated;
revoke all on function private.trg_financial_sync_payroll_payment() from public,anon,authenticated;
revoke all on function private.trg_financial_sync_return() from public,anon,authenticated;
revoke all on function private.trg_financial_sync_cash_session() from public,anon,authenticated;

drop trigger if exists finance_post_sales on public.sales;
create trigger finance_post_sales
after insert or update of status on public.sales
for each row execute function private.trg_financial_sync_sale();

drop trigger if exists finance_post_customer_payments on public.payments;
create trigger finance_post_customer_payments
after insert or update of status, amount_ugx, method on public.payments
for each row execute function private.trg_financial_sync_payment();

drop trigger if exists finance_post_goods_received on public.goods_received;
create trigger finance_post_goods_received
after insert or update of status on public.goods_received
for each row execute function private.trg_financial_sync_goods_received();

drop trigger if exists finance_post_supplier_invoices on public.supplier_invoices;
create trigger finance_post_supplier_invoices
after insert or update of status on public.supplier_invoices
for each row execute function private.trg_financial_sync_supplier_invoice();

drop trigger if exists finance_post_supplier_payments on public.supplier_payments;
create trigger finance_post_supplier_payments
after insert or update of status on public.supplier_payments
for each row execute function private.trg_financial_sync_supplier_payment();

drop trigger if exists finance_post_business_expenses on public.business_expenses;
create trigger finance_post_business_expenses
after insert or update of status on public.business_expenses
for each row execute function private.trg_financial_sync_expense();

drop trigger if exists finance_post_payroll_records on public.payroll_records;
create trigger finance_post_payroll_records
after insert or update of status on public.payroll_records
for each row execute function private.trg_financial_sync_payroll();

drop trigger if exists finance_post_payroll_payments on public.payroll_payments;
create trigger finance_post_payroll_payments
after insert or update of status on public.payroll_payments
for each row execute function private.trg_financial_sync_payroll_payment();

drop trigger if exists finance_post_returns on public.returns;
create trigger finance_post_returns
after insert or update of status on public.returns
for each row execute function private.trg_financial_sync_return();

drop trigger if exists finance_post_cash_session_variance on public.financial_cash_sessions;
create trigger finance_post_cash_session_variance
after update of status on public.financial_cash_sessions
for each row
when (old.status = 'closed' and new.status = 'reviewed')
execute function private.trg_financial_sync_cash_session();

-- Backfill already completed operational records. source_key makes this safe to rerun.
do $function$
declare
  v_shop record;
  v_row record;
begin
  for v_shop in select id from public.shops where is_active = true loop
    perform private.ensure_financial_chart_for_posting(v_shop.id);

    for v_row in select id from public.sales where shop_id = v_shop.id and status in ('completed','partially_paid') loop
      perform private.sync_financial_sale(v_row.id);
    end loop;
    for v_row in select id from public.payments where shop_id = v_shop.id and status = 'confirmed' loop
      perform private.sync_financial_payment(v_row.id);
    end loop;
    for v_row in select id from public.goods_received where shop_id = v_shop.id and status = 'confirmed' loop
      perform private.sync_financial_goods_received(v_row.id);
    end loop;
    for v_row in select id from public.supplier_invoices where shop_id = v_shop.id and status not in ('draft','cancelled') loop
      perform private.sync_financial_supplier_invoice(v_row.id);
    end loop;
    for v_row in select id from public.supplier_payments where shop_id = v_shop.id and status = 'completed' loop
      perform private.sync_financial_supplier_payment(v_row.id);
    end loop;
    for v_row in select id from public.business_expenses where shop_id = v_shop.id and status in ('approved','paid') loop
      perform private.sync_financial_expense(v_row.id);
    end loop;
    for v_row in select id from public.payroll_records where shop_id = v_shop.id and status in ('approved','partially_paid','paid') loop
      perform private.sync_financial_payroll(v_row.id);
    end loop;
    for v_row in select id from public.payroll_payments where shop_id = v_shop.id and status = 'completed' loop
      perform private.sync_financial_payroll_payment(v_row.id);
    end loop;
    for v_row in select id from public.returns where shop_id = v_shop.id and status = 'completed' loop
      perform private.sync_financial_return(v_row.id);
    end loop;
    for v_row in select id from public.financial_cash_sessions where shop_id = v_shop.id and status = 'reviewed' loop
      perform private.sync_financial_cash_session(v_row.id);
    end loop;
  end loop;
end;
$function$;

create or replace function private.generate_financial_periods_for_shop(p_shop_id uuid,p_as_of_date date)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_shop public.shops%rowtype;
  v_week_starts_on integer;
  v_month integer;
  v_day integer;
  v_start date;
  v_end date;
  v_current_week_start date;
  v_current_month_start date;
  v_financial_year_start date;
  v_year integer;
  v_count integer := 0;
begin
  select * into v_shop from public.shops where id = p_shop_id and is_active = true;
  if not found then return 0; end if;

  select coalesce(week_starts_on,1),coalesce(financial_year_start_month,1),coalesce(financial_year_start_day,1)
  into v_week_starts_on,v_month,v_day
  from public.shop_finance_settings where shop_id = p_shop_id;
  v_week_starts_on := coalesce(v_week_starts_on,1);
  v_month := coalesce(v_month,1);
  v_day := coalesce(v_day,1);

  v_current_week_start := p_as_of_date - ((extract(dow from p_as_of_date)::integer - v_week_starts_on + 7) % 7);
  v_start := v_shop.created_at::date - ((extract(dow from v_shop.created_at::date)::integer - v_week_starts_on + 7) % 7);
  while v_start + 6 < v_current_week_start loop
    v_end := v_start + 6;
    insert into public.financial_periods(shop_id,period_type,period_name,start_date,end_date,generated_at)
    values(p_shop_id,'weekly','Week of ' || to_char(v_start,'DD Mon YYYY'),v_start,v_end,now())
    on conflict(shop_id,period_type,start_date,end_date) do nothing;
    if found then v_count := v_count + 1; end if;
    v_start := v_start + 7;
  end loop;

  v_current_month_start := date_trunc('month',p_as_of_date::timestamp)::date;
  v_start := date_trunc('month',v_shop.created_at::timestamp)::date;
  while (v_start + interval '1 month - 1 day')::date < v_current_month_start loop
    v_end := (v_start + interval '1 month - 1 day')::date;
    insert into public.financial_periods(shop_id,period_type,period_name,start_date,end_date,generated_at)
    values(p_shop_id,'monthly',to_char(v_start,'FMMonth YYYY'),v_start,v_end,now())
    on conflict(shop_id,period_type,start_date,end_date) do nothing;
    if found then v_count := v_count + 1; end if;
    v_start := (v_start + interval '1 month')::date;
  end loop;

  v_year := extract(year from p_as_of_date)::integer;
  v_financial_year_start := make_date(v_year,v_month,least(v_day,extract(day from (make_date(v_year,v_month,1) + interval '1 month - 1 day'))::integer));
  if v_financial_year_start > p_as_of_date then
    v_year := v_year - 1;
    v_financial_year_start := make_date(v_year,v_month,least(v_day,extract(day from (make_date(v_year,v_month,1) + interval '1 month - 1 day'))::integer));
  end if;

  v_year := extract(year from v_shop.created_at)::integer;
  v_start := make_date(v_year,v_month,least(v_day,extract(day from (make_date(v_year,v_month,1) + interval '1 month - 1 day'))::integer));
  if v_start < v_shop.created_at::date then
    v_year := v_year + 1;
    v_start := make_date(v_year,v_month,least(v_day,extract(day from (make_date(v_year,v_month,1) + interval '1 month - 1 day'))::integer));
  end if;
  while (v_start + interval '1 year - 1 day')::date < v_financial_year_start loop
    v_end := (v_start + interval '1 year - 1 day')::date;
    insert into public.financial_periods(shop_id,period_type,period_name,start_date,end_date,generated_at)
    values(p_shop_id,'annual',to_char(v_start,'DD Mon YYYY') || ' to ' || to_char(v_end,'DD Mon YYYY'),v_start,v_end,now())
    on conflict(shop_id,period_type,start_date,end_date) do nothing;
    if found then v_count := v_count + 1; end if;
    v_start := (v_start + interval '1 year')::date;
  end loop;

  return v_count;
end;
$function$;

create or replace function private.ensure_financial_periods(p_shop_id uuid,p_as_of_date date default current_date)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to generate financial periods';
  end if;
  return private.generate_financial_periods_for_shop(p_shop_id,p_as_of_date);
end;
$function$;

create or replace function private.generate_financial_periods_for_all_shops(p_as_of_date date)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_shop record;
  v_count integer := 0;
begin
  for v_shop in select id from public.shops where is_active = true loop
    v_count := v_count + private.generate_financial_periods_for_shop(v_shop.id,p_as_of_date);
  end loop;
  return v_count;
end;
$function$;

revoke all on function private.generate_financial_periods_for_shop(uuid,date) from public,anon,authenticated;
revoke all on function private.generate_financial_periods_for_all_shops(date) from public,anon,authenticated;

create or replace function public.get_financial_source_health(p_shop_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_sales bigint;
  v_sales_unposted bigint;
  v_payments bigint;
  v_payments_unposted bigint;
  v_sale_lines bigint;
  v_uncosted_sale_lines bigint;
  v_opening_status text;
  v_entries bigint;
begin
  if auth.uid() is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to view financial integration status';
  end if;

  select count(*) into v_sales
  from public.sales s where s.shop_id = p_shop_id and s.status in ('completed','partially_paid');

  select count(*) into v_sales_unposted
  from public.sales s
  where s.shop_id = p_shop_id and s.status in ('completed','partially_paid')
    and not exists (
      select 1 from public.financial_journal_entries e
      where e.shop_id = p_shop_id and e.source_key = 'sale:' || s.id::text || ':revenue'
    );

  select count(*) into v_payments
  from public.payments p where p.shop_id = p_shop_id and p.status = 'confirmed';

  select count(*) into v_payments_unposted
  from public.payments p
  where p.shop_id = p_shop_id and p.status = 'confirmed'
    and not exists (
      select 1 from public.financial_journal_entries e
      where e.shop_id = p_shop_id and e.source_key = 'payment:' || p.id::text || ':amount:' || p.amount_ugx::text || ':method:' || p.method
    );

  select count(*),count(*) filter (
    where coalesce(nullif(i.purchase_cost_ugx,0),nullif(p.cost_price_ugx,0),0) <= 0
  )
  into v_sale_lines,v_uncosted_sale_lines
  from public.sale_items si
  join public.sales s on s.id = si.sale_id and s.shop_id = p_shop_id and s.status in ('completed','partially_paid')
  left join public.products p on p.id = si.product_id
  left join public.inventory_units i on i.id = si.inventory_unit_id;

  select status into v_opening_status
  from public.financial_journal_entries
  where shop_id = p_shop_id and source_type = 'opening_balance'
  order by created_at desc limit 1;

  select count(*) into v_entries
  from public.financial_journal_entries
  where shop_id = p_shop_id and source_key is not null and status in ('posted','reversed');

  return jsonb_build_object(
    'completed_sales',v_sales,
    'unposted_sales',v_sales_unposted,
    'confirmed_payments',v_payments,
    'unposted_payments',v_payments_unposted,
    'sale_item_lines',v_sale_lines,
    'sale_item_lines_missing_cost',v_uncosted_sale_lines,
    'opening_balance_status',coalesce(v_opening_status,'not_started'),
    'automatic_ledger_entries',v_entries
  );
end;
$function$;

revoke all on function public.get_financial_source_health(uuid) from public,anon;
grant execute on function public.get_financial_source_health(uuid) to authenticated;

-- Historical periods are generated immediately, and the Finance Centre refreshes the calendar when opened.
select private.generate_financial_periods_for_all_shops((now() at time zone 'Africa/Kampala')::date);
