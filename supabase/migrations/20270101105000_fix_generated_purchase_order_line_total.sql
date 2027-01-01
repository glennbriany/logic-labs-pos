-- purchase_order_items.line_total is a generated column.
-- Leave it out of INSERT statements so PostgreSQL calculates it.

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

    v_subtotal := v_subtotal + (v_quantity * v_unit_cost);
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
      quantity, unit_cost
    )
    values (
      v_order_id,
      p_shop_id,
      nullif(v_line ->> 'product_id','')::uuid,
      trim(v_line ->> 'description'),
      (v_line ->> 'quantity')::numeric,
      (v_line ->> 'unit_cost')::numeric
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
