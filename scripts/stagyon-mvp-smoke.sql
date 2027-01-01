\set ON_ERROR_STOP on

-- This test runs only against the configured Stagyon database.
-- Every business record is created inside one transaction and rolled back.
select id::text as smoke_shop_id
from public.shops
where code = 'STAGYON' and is_active
limit 1
\gset

select sm.user_id::text as smoke_owner_id
from public.shop_memberships sm
where sm.shop_id = :'smoke_shop_id'::uuid
  and sm.role = 'owner' and sm.is_active
limit 1
\gset

select sm.user_id::text as smoke_accountant_id
from public.shop_memberships sm
where sm.shop_id = :'smoke_shop_id'::uuid
  and sm.role = 'accountant' and sm.is_active
limit 1
\gset

begin;

select set_config('request.jwt.claim.sub', :'smoke_owner_id', true);
select set_config('stagyon.smoke.shop_id', :'smoke_shop_id', true);
select set_config('stagyon.smoke.owner_id', :'smoke_owner_id', true);
select set_config('stagyon.smoke.accountant_id', :'smoke_accountant_id', true);

do $smoke$
declare
  v_shop_id uuid := current_setting('stagyon.smoke.shop_id')::uuid;
  v_owner_id uuid := current_setting('stagyon.smoke.owner_id')::uuid;
  v_accountant_id uuid := current_setting('stagyon.smoke.accountant_id')::uuid;

  v_product public.products%rowtype;
  v_quantity_product public.products%rowtype;
  v_serial_unit public.inventory_units%rowtype;
  v_supplier_id uuid;
  v_purchase_order jsonb;
  v_purchase_order_id uuid;
  v_purchase_order_line_id uuid;
  v_goods_receipt jsonb;
  v_goods_receipt_id uuid;
  v_invoice_id uuid;
  v_payment jsonb;
  v_stocktake jsonb;
  v_stocktake_id uuid;
  v_posting_count integer;
  v_posting_difference numeric;
  v_cost_result jsonb;
begin
  if v_shop_id is null or v_owner_id is null or v_accountant_id is null then
    raise exception 'Stagyon needs an active Owner and Accountant membership for the MVP smoke test.';
  end if;

  if not public.has_shop_role(v_shop_id,array['owner']::text[]) then
    raise exception 'The configured test Owner does not have Owner access.';
  end if;

  select * into v_product
  from public.products
  where is_active = true
  order by title
  limit 1;
  if not found then raise exception 'The product catalogue is empty.'; end if;

  -- Product editor RPC. Use the current values, so the test does not depend on demo data.
  perform public.update_product_catalogue(
    v_shop_id,v_product.id,
    coalesce(v_product.brand,'Test'),coalesce(v_product.model,'Test product'),
    coalesce(v_product.category,'General'),
    v_product.cpu,v_product.ram,v_product.storage,v_product.screen,v_product.gpu,
    v_product.description,coalesce(v_product.warranty_days,0),
    v_product.selling_price_ugx,v_product.cost_price_ugx,v_product.is_active
  );

  -- Individual and default-cost reconciliation.
  select * into v_serial_unit
  from public.inventory_units
  where shop_id=v_shop_id and serial_number is not null
  order by created_at
  limit 1;
  if found then
    perform public.update_inventory_unit_purchase_cost(
      v_shop_id,v_serial_unit.id,coalesce(v_serial_unit.purchase_cost_ugx,1),
      'Automated MVP smoke test. Transaction is rolled back.'
    );
    perform public.apply_default_cost_to_missing_units(
      v_shop_id,v_serial_unit.product_id,
      coalesce(v_serial_unit.purchase_cost_ugx,1),
      'Automated MVP smoke test. Transaction is rolled back.'
    );
  end if;

  -- Business settings save RPC. Reuses current values.
  perform public.update_shop_business_settings(
    v_shop_id,
    (select name from public.shops where id=v_shop_id),
    (select legal_name from public.shops where id=v_shop_id),
    (select phone from public.shops where id=v_shop_id),
    (select email from public.shops where id=v_shop_id),
    (select address from public.shops where id=v_shop_id),
    (select city from public.shops where id=v_shop_id),
    (select country from public.shops where id=v_shop_id),
    (select tax_registration_number from public.shops where id=v_shop_id),
    (select tax_label from public.shops where id=v_shop_id),
    (select default_tax_rate from public.shops where id=v_shop_id),
    (select tax_inclusive from public.shops where id=v_shop_id)
  );

  -- Blind stocktake workflow with a separate submitter and reviewer.
  select * into v_serial_unit
  from public.inventory_units
  where shop_id=v_shop_id and status='in_stock' and serial_number is not null
  order by serial_number
  limit 1;
  if found then
    v_stocktake := public.create_inventory_stocktake(v_shop_id,'Automated MVP smoke test. Transaction is rolled back.');
    v_stocktake_id := (v_stocktake->>'stocktake_id')::uuid;
    if v_stocktake_id is null then raise exception 'Stocktake creation failed.'; end if;

    perform public.record_inventory_stocktake_serial(v_stocktake_id,v_serial_unit.serial_number);

    update public.inventory_stocktake_items
    set counted_quantity=1,counted_at=now()
    where stocktake_id=v_stocktake_id
      and item_type='serialized'
      and counted_quantity is null;

    update public.inventory_stocktake_items
    set counted_quantity=expected_quantity,counted_at=now()
    where stocktake_id=v_stocktake_id and item_type='quantity';

    perform set_config('request.jwt.claim.sub',v_accountant_id::text,true);
    perform public.submit_inventory_stocktake(v_stocktake_id);

    perform set_config('request.jwt.claim.sub',v_owner_id::text,true);
    perform public.review_inventory_stocktake(
      v_stocktake_id,'approve','Automated MVP smoke test. Transaction is rolled back.'
    );

    if (select status from public.inventory_stocktakes where id=v_stocktake_id) <> 'approved' then
      raise exception 'Stocktake did not reach approved status.';
    end if;
  end if;

  -- Full supplier purchase, goods receipt, invoice and partial payment cycle.
  select * into v_quantity_product
  from public.products
  where is_active = true and is_serialized = false
  order by title
  limit 1;

  if found then
    insert into public.suppliers(
      shop_id,company_name,contact_person,phone,notes,created_by
    )
    values(
      v_shop_id,'MVP Smoke Supplier ' || gen_random_uuid()::text,
      'Test contact','0700000000',
      'Automated MVP smoke test. Transaction is rolled back.',v_owner_id
    )
    returning id into v_supplier_id;

    v_purchase_order := public.create_purchase_order(
      v_shop_id,v_supplier_id,null,0,
      'Automated MVP smoke test. Transaction is rolled back.',
      jsonb_build_array(jsonb_build_object(
        'product_id',v_quantity_product.id,
        'description',v_quantity_product.title,
        'quantity',1,
        'unit_cost',coalesce(v_quantity_product.cost_price_ugx,1000)
      ))
    );
    if coalesce((v_purchase_order->>'success')::boolean,false) is not true then
      raise exception 'Purchase order creation failed.';
    end if;
    v_purchase_order_id := (v_purchase_order->>'purchase_order_id')::uuid;

    update public.purchase_orders
    set status='sent',updated_at=now()
    where id=v_purchase_order_id and shop_id=v_shop_id;

    select id into v_purchase_order_line_id
    from public.purchase_order_items
    where purchase_order_id=v_purchase_order_id and shop_id=v_shop_id
    limit 1;

    v_goods_receipt := public.process_purchase_receipt(
      v_shop_id,v_purchase_order_id,current_date,
      'Automated MVP smoke test. Transaction is rolled back.',
      jsonb_build_array(jsonb_build_object(
        'purchase_order_item_id',v_purchase_order_line_id,
        'quantity_accepted',1,
        'quantity_damaged',0,
        'quantity_incomplete',0,
        'serial_numbers','[]'::jsonb,
        'stock_condition','used',
        'notes','Automated smoke test'
      ))
    );
    if coalesce((v_goods_receipt->>'success')::boolean,false) is not true then
      raise exception 'Goods receipt failed.';
    end if;
    v_goods_receipt_id := (v_goods_receipt->>'goods_received_id')::uuid;

    insert into public.supplier_invoices(
      shop_id,supplier_id,purchase_order_id,goods_received_id,invoice_number,
      invoice_date,subtotal,tax_amount,discount,total_amount,amount_paid,status,created_by
    )
    values(
      v_shop_id,v_supplier_id,v_purchase_order_id,v_goods_receipt_id,
      'MVP-SMOKE-' || gen_random_uuid()::text,current_date,
      coalesce(v_quantity_product.cost_price_ugx,1000),0,0,
      coalesce(v_quantity_product.cost_price_ugx,1000),0,'unpaid',v_owner_id
    )
    returning id into v_invoice_id;

    v_payment := public.record_supplier_payment(
      v_shop_id,v_invoice_id,'MVP-SMOKE-PAY-' || gen_random_uuid()::text,
      greatest(1,round(coalesce(v_quantity_product.cost_price_ugx,1000)/2)),
      'cash','MVP-SMOKE','Automated MVP smoke test. Transaction is rolled back.'
    );
    if coalesce((v_payment->>'success')::boolean,false) is not true then
      raise exception 'Supplier partial payment failed.';
    end if;

    select count(*) into v_posting_count
    from public.financial_journal_entries
    where shop_id=v_shop_id
      and source_id in (v_goods_receipt_id,v_invoice_id,(v_payment->>'payment_id')::uuid)
      and status='posted';

    select coalesce(sum(l.debit_ugx-l.credit_ugx),0)
    into v_posting_difference
    from public.financial_journal_lines l
    join public.financial_journal_entries e
      on e.id=l.journal_entry_id and e.shop_id=l.shop_id
    where e.shop_id=v_shop_id
      and e.source_id in (v_goods_receipt_id,v_invoice_id,(v_payment->>'payment_id')::uuid)
      and e.status='posted';

    if v_posting_count < 3 then
      raise exception 'Expected three automatic ledger postings. Received %.',v_posting_count;
    end if;
    if v_posting_difference <> 0 then
      raise exception 'Supplier cycle ledger postings are not balanced. Difference: %.',v_posting_difference;
    end if;
  end if;

  raise notice 'PASS product edit, cost reconciliation, business settings, stocktake, supplier purchase, goods receipt, invoice and partial supplier payment.';
end
$smoke$;

rollback;
