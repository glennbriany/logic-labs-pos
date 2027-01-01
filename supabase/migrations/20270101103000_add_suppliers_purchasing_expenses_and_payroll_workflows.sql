-- Supplier, purchasing, receipt and payroll workflow functions.
-- These functions run against existing Stagyon tables and preserve the current role model.

create or replace function private.create_purchase_order(
  p_shop_id uuid,
  p_supplier_id uuid,
  p_expected_delivery_date date,
  p_discount numeric,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_supplier public.suppliers%rowtype;
  v_order_id uuid;
  v_order_number text;
  v_line jsonb;
  v_description text;
  v_product_id uuid;
  v_quantity numeric;
  v_unit_cost numeric;
  v_line_total numeric;
  v_subtotal numeric := 0;
  v_discount numeric := coalesce(p_discount, 0);
  v_total numeric;
  v_line_count integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.has_shop_role(p_shop_id, array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to create purchase orders';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one purchase order line';
  end if;

  select * into v_supplier
  from public.suppliers
  where id = p_supplier_id and shop_id = p_shop_id
  for share;

  if not found then
    raise exception 'Supplier not found for this shop';
  end if;

  if v_discount < 0 or v_discount <> trunc(v_discount) then
    raise exception 'Purchase order discount must be a non-negative whole UGX amount';
  end if;

  for v_line in select value from jsonb_array_elements(p_items)
  loop
    v_description := trim(coalesce(v_line ->> 'description',''));
    v_product_id := nullif(v_line ->> 'product_id','')::uuid;
    v_quantity := nullif(v_line ->> 'quantity','')::numeric;
    v_unit_cost := nullif(v_line ->> 'unit_cost','')::numeric;

    if v_description = '' then
      raise exception 'Every purchase order line needs a description';
    end if;
    if v_quantity is null or v_quantity <= 0 or v_quantity <> trunc(v_quantity) then
      raise exception 'Purchase order quantities must be whole numbers greater than zero';
    end if;
    if v_unit_cost is null or v_unit_cost < 0 or v_unit_cost <> trunc(v_unit_cost) then
      raise exception 'Purchase unit costs must be whole-number UGX amounts';
    end if;

    if v_product_id is not null and not exists (
      select 1 from public.products where id = v_product_id and is_active = true
    ) then
      raise exception 'A linked product is not active';
    end if;

    v_line_total := v_quantity * v_unit_cost;
    v_subtotal := v_subtotal + v_line_total;
    v_line_count := v_line_count + 1;
  end loop;

  if v_discount > v_subtotal then
    raise exception 'Discount cannot exceed the purchase order subtotal';
  end if;

  v_total := v_subtotal - v_discount;

  insert into public.purchase_orders (
    shop_id, supplier_id, order_number, order_date,
    expected_delivery_date, status, subtotal, discount, total,
    notes, created_by
  )
  values (
    p_shop_id, p_supplier_id, 'PENDING', current_date,
    p_expected_delivery_date, 'draft', v_subtotal, v_discount, v_total,
    nullif(trim(p_notes), ''), v_user_id
  )
  returning id, order_number into v_order_id, v_order_number;

  for v_line in select value from jsonb_array_elements(p_items)
  loop
    insert into public.purchase_order_items (
      purchase_order_id, shop_id, product_id, description,
      quantity, unit_cost, line_total
    )
    values (
      v_order_id,
      p_shop_id,
      nullif(v_line ->> 'product_id','')::uuid,
      trim(v_line ->> 'description'),
      (v_line ->> 'quantity')::numeric,
      (v_line ->> 'unit_cost')::numeric,
      (v_line ->> 'quantity')::numeric * (v_line ->> 'unit_cost')::numeric
    );
  end loop;

  return jsonb_build_object(
    'success', true,
    'purchase_order_id', v_order_id,
    'order_number', v_order_number,
    'line_count', v_line_count,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'total', v_total
  );
end;
$function$;

create or replace function public.create_purchase_order(
  p_shop_id uuid,
  p_supplier_id uuid,
  p_expected_delivery_date date,
  p_discount numeric,
  p_notes text,
  p_items jsonb
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.create_purchase_order($1, $2, $3, $4, $5, $6);
$function$;

revoke all on function private.create_purchase_order(uuid,uuid,date,numeric,text,jsonb) from public, anon;
grant execute on function private.create_purchase_order(uuid,uuid,date,numeric,text,jsonb) to authenticated;
revoke all on function public.create_purchase_order(uuid,uuid,date,numeric,text,jsonb) from public, anon;
grant execute on function public.create_purchase_order(uuid,uuid,date,numeric,text,jsonb) to authenticated;


create or replace function private.process_purchase_receipt(
  p_shop_id uuid,
  p_purchase_order_id uuid,
  p_received_date date,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_shop public.shops%rowtype;
  v_order public.purchase_orders%rowtype;
  v_receipt_id uuid;
  v_receipt_number text;
  v_item jsonb;
  v_order_item public.purchase_order_items%rowtype;
  v_is_serialized boolean := false;
  v_accepted numeric;
  v_damaged numeric;
  v_incomplete numeric;
  v_received numeric;
  v_serials text[];
  v_serial text;
  v_stock_condition text;
  v_unit_cost bigint;
  v_all_received boolean;
  v_lines_processed integer := 0;
  v_units_accepted numeric := 0;
  v_units_rejected numeric := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.has_shop_role(
    p_shop_id,
    array['owner','manager','accountant']::text[]
  ) then
    raise exception 'You do not have permission to receive purchase orders';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one purchase order line to receive';
  end if;

  select * into v_shop
  from public.shops
  where id = p_shop_id and is_active = true;

  if not found then
    raise exception 'Active shop not found';
  end if;

  select * into v_order
  from public.purchase_orders
  where id = p_purchase_order_id and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'Purchase order not found';
  end if;

  if v_order.status not in ('sent','partially_received') then
    raise exception 'Only sent or partially received purchase orders can receive goods';
  end if;

  insert into public.goods_received (
    shop_id, purchase_order_id, received_date, received_by, status, notes
  )
  values (
    p_shop_id, p_purchase_order_id, coalesce(p_received_date, current_date),
    v_user_id, 'draft', nullif(trim(p_notes), '')
  )
  returning id, received_number into v_receipt_id, v_receipt_number;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    select * into v_order_item
    from public.purchase_order_items
    where id = nullif(v_item ->> 'purchase_order_item_id','')::uuid
      and purchase_order_id = p_purchase_order_id
      and shop_id = p_shop_id
    for update;

    if not found then
      raise exception 'A purchase order line was not found';
    end if;

    v_accepted := coalesce(nullif(v_item ->> 'quantity_accepted','')::numeric, 0);
    v_damaged := coalesce(nullif(v_item ->> 'quantity_damaged','')::numeric, 0);
    v_incomplete := coalesce(nullif(v_item ->> 'quantity_incomplete','')::numeric, 0);
    v_received := v_accepted + v_damaged + v_incomplete;

    if v_accepted < 0 or v_damaged < 0 or v_incomplete < 0
       or v_received <= 0
       or v_accepted <> trunc(v_accepted)
       or v_damaged <> trunc(v_damaged)
       or v_incomplete <> trunc(v_incomplete) then
      raise exception 'Received, accepted, damaged and incomplete quantities must be whole non-negative numbers, with at least one unit received';
    end if;

    if v_received > (v_order_item.quantity - v_order_item.received_quantity) then
      raise exception 'Received quantity exceeds the remaining quantity on a purchase order line';
    end if;

    v_serials := array(
      select btrim(value)
      from jsonb_array_elements_text(coalesce(v_item -> 'serial_numbers', '[]'::jsonb)) as value
      where btrim(value) <> ''
    );
    v_stock_condition := coalesce(nullif(v_item ->> 'stock_condition',''), 'used');

    if v_stock_condition not in ('new','used','refurbished','open_box') then
      raise exception 'Invalid accepted stock condition';
    end if;

    if v_order_item.unit_cost <> trunc(v_order_item.unit_cost)
       or v_order_item.unit_cost < 0 then
      raise exception 'Purchase unit cost must be a whole UGX amount';
    end if;
    v_unit_cost := v_order_item.unit_cost::bigint;

    if v_order_item.product_id is not null then
      select is_serialized into v_is_serialized
      from public.products
      where id = v_order_item.product_id and is_active = true;

      if not found then
        raise exception 'A linked product is no longer active';
      end if;

      if v_is_serialized and v_accepted > 0 then
        if cardinality(v_serials) <> v_accepted::integer then
          raise exception 'Enter one unique serial number for each accepted serialized unit';
        end if;

        perform private.receive_serialized_stock(
          v_shop.code,
          v_order_item.product_id,
          v_serials,
          v_stock_condition,
          v_unit_cost,
          concat('Purchase order ', v_order.order_number, ', goods received ', v_receipt_number)
        );

        foreach v_serial in array v_serials loop
          insert into public.goods_received_items (
            goods_received_id, purchase_order_item_id, shop_id,
            quantity_received, quantity_accepted, condition, serial_number, notes
          )
          values (
            v_receipt_id, v_order_item.id, p_shop_id,
            1, 1, 'good', v_serial, nullif(trim(v_item ->> 'notes'),'')
          );
        end loop;
      elsif not v_is_serialized and v_accepted > 0 then
        if cardinality(v_serials) > 0 then
          raise exception 'Serial numbers are only valid for serialized products';
        end if;

        perform private.receive_quantity_stock(
          p_shop_id,
          v_order_item.product_id,
          v_accepted::integer,
          v_unit_cost,
          concat('Purchase order ', v_order.order_number, ', goods received ', v_receipt_number)
        );

        insert into public.goods_received_items (
          goods_received_id, purchase_order_item_id, shop_id,
          quantity_received, quantity_accepted, condition, notes
        )
        values (
          v_receipt_id, v_order_item.id, p_shop_id,
          v_accepted, v_accepted, 'good', nullif(trim(v_item ->> 'notes'),'')
        );
      else
        if cardinality(v_serials) > 0 then
          raise exception 'A non-stock line cannot contain serial numbers';
        end if;
        if v_accepted > 0 then
          insert into public.goods_received_items (
            goods_received_id, purchase_order_item_id, shop_id,
            quantity_received, quantity_accepted, condition, notes
          )
          values (
            v_receipt_id, v_order_item.id, p_shop_id,
            v_accepted, v_accepted, 'good', nullif(trim(v_item ->> 'notes'),'')
          );
        end if;
      end if;
    else
      if cardinality(v_serials) > 0 then
        raise exception 'A custom purchase line cannot contain serial numbers';
      end if;
      if v_accepted > 0 then
        insert into public.goods_received_items (
          goods_received_id, purchase_order_item_id, shop_id,
          quantity_received, quantity_accepted, condition, notes
        )
        values (
          v_receipt_id, v_order_item.id, p_shop_id,
          v_accepted, v_accepted, 'good', nullif(trim(v_item ->> 'notes'),'')
        );
      end if;
    end if;

    if v_damaged > 0 then
      insert into public.goods_received_items (
        goods_received_id, purchase_order_item_id, shop_id,
        quantity_received, quantity_damaged, condition, notes
      )
      values (
        v_receipt_id, v_order_item.id, p_shop_id,
        v_damaged, v_damaged, 'damaged', nullif(trim(v_item ->> 'notes'),'')
      );
    end if;

    if v_incomplete > 0 then
      insert into public.goods_received_items (
        goods_received_id, purchase_order_item_id, shop_id,
        quantity_received, quantity_incomplete, condition, notes
      )
      values (
        v_receipt_id, v_order_item.id, p_shop_id,
        v_incomplete, v_incomplete, 'incomplete', nullif(trim(v_item ->> 'notes'),'')
      );
    end if;

    update public.purchase_order_items
    set received_quantity = received_quantity + v_received
    where id = v_order_item.id and shop_id = p_shop_id;

    v_lines_processed := v_lines_processed + 1;
    v_units_accepted := v_units_accepted + v_accepted;
    v_units_rejected := v_units_rejected + v_damaged + v_incomplete;
  end loop;

  select coalesce(bool_and(received_quantity >= quantity), false)
  into v_all_received
  from public.purchase_order_items
  where purchase_order_id = p_purchase_order_id and shop_id = p_shop_id;

  update public.purchase_orders
  set status = case when v_all_received then 'received' else 'partially_received' end,
      updated_at = now()
  where id = p_purchase_order_id and shop_id = p_shop_id;

  update public.goods_received
  set status = 'confirmed', updated_at = now()
  where id = v_receipt_id and shop_id = p_shop_id;

  return jsonb_build_object(
    'success', true,
    'goods_received_id', v_receipt_id,
    'received_number', v_receipt_number,
    'purchase_order_id', p_purchase_order_id,
    'purchase_order_status', case when v_all_received then 'received' else 'partially_received' end,
    'lines_processed', v_lines_processed,
    'quantity_accepted', v_units_accepted,
    'quantity_damaged_or_incomplete', v_units_rejected
  );
end;
$function$;

create or replace function public.process_purchase_receipt(
  p_shop_id uuid,
  p_purchase_order_id uuid,
  p_received_date date,
  p_notes text,
  p_items jsonb
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.process_purchase_receipt($1, $2, $3, $4, $5);
$function$;

revoke all on function private.process_purchase_receipt(uuid,uuid,date,text,jsonb) from public, anon;
grant execute on function private.process_purchase_receipt(uuid,uuid,date,text,jsonb) to authenticated;
revoke all on function public.process_purchase_receipt(uuid,uuid,date,text,jsonb) from public, anon;
grant execute on function public.process_purchase_receipt(uuid,uuid,date,text,jsonb) to authenticated;


create or replace function private.review_payroll_record(
  p_shop_id uuid,
  p_payroll_record_id uuid,
  p_decision text,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_payroll public.payroll_records%rowtype;
  v_new_status text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not public.has_shop_role(p_shop_id, array['owner','manager']::text[]) then
    raise exception 'Only Owner or Manager can review payroll records';
  end if;

  if p_decision not in ('approved','cancelled') then
    raise exception 'Decision must be approved or cancelled';
  end if;

  select * into v_payroll
  from public.payroll_records
  where id = p_payroll_record_id and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'Payroll record not found';
  end if;

  if v_payroll.status not in ('draft','pending_approval') then
    raise exception 'Only draft or pending payroll records can be reviewed';
  end if;

  v_new_status := p_decision;

  update public.payroll_records
  set status = v_new_status,
      approved_by = case when p_decision = 'approved' then auth.uid() else approved_by end,
      approved_at = case when p_decision = 'approved' then now() else approved_at end,
      updated_at = now()
  where id = p_payroll_record_id and shop_id = p_shop_id;

  insert into public.payroll_approval_history (
    shop_id, payroll_record_id, action, previous_status,
    new_status, action_by, notes
  )
  values (
    p_shop_id, p_payroll_record_id, p_decision, v_payroll.status,
    v_new_status, auth.uid(), p_notes
  );

  return jsonb_build_object(
    'success', true,
    'payroll_record_id', p_payroll_record_id,
    'status', v_new_status
  );
end;
$function$;

create or replace function public.review_payroll_record(
  p_shop_id uuid,
  p_payroll_record_id uuid,
  p_decision text,
  p_notes text default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.review_payroll_record($1, $2, $3, $4);
$function$;

revoke all on function private.review_payroll_record(uuid,uuid,text,text) from public, anon;
grant execute on function private.review_payroll_record(uuid,uuid,text,text) to authenticated;
revoke all on function public.review_payroll_record(uuid,uuid,text,text) from public, anon;
grant execute on function public.review_payroll_record(uuid,uuid,text,text) to authenticated;
