
-- Shop administration, purchase-cost reconciliation and physical stocktaking.
-- Existing catalogue and serial records are preserved.

alter table public.shops
  add column if not exists tax_registration_number text,
  add column if not exists tax_label text not null default 'VAT',
  add column if not exists default_tax_rate numeric(5,2) not null default 0,
  add column if not exists tax_inclusive boolean not null default false;

alter table public.shops
  add constraint shops_default_tax_rate_check
  check (default_tax_rate >= 0 and default_tax_rate <= 100);

-- Catalogue writes are restricted to the shop's authorized commercial roles.
drop policy if exists "Stagyon staff can insert products" on public.products;
create policy "Authorized shop roles can insert products"
on public.products for insert to authenticated
with check (
  exists (
    select 1
    from public.shop_memberships sm
    join public.shops s on s.id = sm.shop_id
    where sm.user_id = (select auth.uid())
      and sm.is_active = true
      and s.code = 'STAGYON'
      and sm.role = any(array['owner','manager','accountant']::text[])
  )
);

create or replace function private.update_product_catalogue(
  p_shop_id uuid,
  p_product_id uuid,
  p_brand text,
  p_model text,
  p_category text,
  p_cpu text,
  p_ram text,
  p_storage text,
  p_screen text,
  p_gpu text,
  p_description text,
  p_warranty_days integer,
  p_selling_price_ugx bigint,
  p_cost_price_ugx bigint,
  p_is_active boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_before jsonb;
  v_after jsonb;
  v_user uuid := auth.uid();
  v_product public.products%rowtype;
begin
  if v_user is null or not public.has_shop_role(p_shop_id,array['owner','manager']::text[]) then
    raise exception 'Only an Owner or Manager can edit the product catalogue.';
  end if;
  if nullif(trim(coalesce(p_brand,'')),'') is null
     or nullif(trim(coalesce(p_model,'')),'') is null
     or nullif(trim(coalesce(p_category,'')),'') is null then
    raise exception 'Brand, model and category are required.';
  end if;
  if p_selling_price_ugx is null or p_selling_price_ugx < 0
     or p_cost_price_ugx < 0
     or p_warranty_days is null or p_warranty_days < 0 then
    raise exception 'Enter valid whole-number prices and warranty days.';
  end if;

  select * into v_product
  from public.products
  where id = p_product_id and is_active is not null
  for update;
  if not found then raise exception 'Product not found.'; end if;

  -- Product catalogue rows are shared across the initial Stagyon shop.
  if not exists (
    select 1 from public.shop_memberships sm
    where sm.shop_id = p_shop_id and sm.user_id = v_user and sm.is_active
      and sm.role = any(array['owner','manager']::text[])
  ) then
    raise exception 'You are not authorized to edit this product for the selected shop.';
  end if;

  v_before := jsonb_build_object(
    'brand',v_product.brand,'model',v_product.model,'category',v_product.category,
    'cpu',v_product.cpu,'ram',v_product.ram,'storage',v_product.storage,
    'screen',v_product.screen,'gpu',v_product.gpu,'description',v_product.description,
    'warranty_days',v_product.warranty_days,'selling_price_ugx',v_product.selling_price_ugx,
    'cost_price_ugx',v_product.cost_price_ugx,'is_active',v_product.is_active
  );

  update public.products
  set brand=trim(p_brand),
      model=trim(p_model),
      title=trim(p_brand) || ' ' || trim(p_model),
      category=trim(p_category),
      cpu=nullif(trim(coalesce(p_cpu,'')),''),
      ram=nullif(trim(coalesce(p_ram,'')),''),
      storage=nullif(trim(coalesce(p_storage,'')),''),
      screen=nullif(trim(coalesce(p_screen,'')),''),
      gpu=nullif(trim(coalesce(p_gpu,'')),''),
      description=nullif(trim(coalesce(p_description,'')),''),
      warranty_days=p_warranty_days,
      selling_price_ugx=p_selling_price_ugx,
      cost_price_ugx=p_cost_price_ugx,
      is_active=coalesce(p_is_active,true),
      updated_at=now()
  where id=p_product_id
  returning * into v_product;

  v_after := jsonb_build_object(
    'brand',v_product.brand,'model',v_product.model,'category',v_product.category,
    'cpu',v_product.cpu,'ram',v_product.ram,'storage',v_product.storage,
    'screen',v_product.screen,'gpu',v_product.gpu,'description',v_product.description,
    'warranty_days',v_product.warranty_days,'selling_price_ugx',v_product.selling_price_ugx,
    'cost_price_ugx',v_product.cost_price_ugx,'is_active',v_product.is_active
  );

  insert into public.audit_logs(shop_id,actor_user_id,action,entity_type,entity_id,details)
  values(p_shop_id,v_user,'product_catalogue_updated','product',p_product_id::text,
    jsonb_build_object('before',v_before,'after',v_after));

  return jsonb_build_object('success',true,'product_id',p_product_id,'sku',v_product.sku,'title',v_product.title);
end;
$function$;

create or replace function public.update_product_catalogue(
  p_shop_id uuid,
  p_product_id uuid,
  p_brand text,
  p_model text,
  p_category text,
  p_cpu text,
  p_ram text,
  p_storage text,
  p_screen text,
  p_gpu text,
  p_description text,
  p_warranty_days integer,
  p_selling_price_ugx bigint,
  p_cost_price_ugx bigint,
  p_is_active boolean
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.update_product_catalogue(
    $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15
  );
$function$;

revoke all on function private.update_product_catalogue(uuid,uuid,text,text,text,text,text,text,text,text,text,integer,bigint,bigint,boolean)
  from public,anon,authenticated;
grant usage on schema private to authenticated;
grant execute on function private.update_product_catalogue(uuid,uuid,text,text,text,text,text,text,text,text,text,integer,bigint,bigint,boolean)
  to authenticated;
revoke all on function public.update_product_catalogue(uuid,uuid,text,text,text,text,text,text,text,text,text,integer,bigint,bigint,boolean)
  from public,anon;
grant execute on function public.update_product_catalogue(uuid,uuid,text,text,text,text,text,text,text,text,text,integer,bigint,bigint,boolean)
  to authenticated;

create or replace function private.update_inventory_unit_purchase_cost(
  p_shop_id uuid,p_inventory_unit_id uuid,p_cost_ugx bigint,p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_unit public.inventory_units%rowtype;
  v_user uuid := auth.uid();
  v_previous bigint;
begin
  if v_user is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to update inventory purchase costs.';
  end if;
  if p_cost_ugx is null or p_cost_ugx < 0 or length(trim(coalesce(p_reason,''))) < 3 then
    raise exception 'Enter a valid purchase cost and a reason.';
  end if;

  select * into v_unit
  from public.inventory_units
  where id=p_inventory_unit_id and shop_id=p_shop_id
  for update;
  if not found then raise exception 'Serialized inventory unit not found.'; end if;

  v_previous := v_unit.purchase_cost_ugx;
  update public.inventory_units
  set purchase_cost_ugx=p_cost_ugx,updated_at=now()
  where id=p_inventory_unit_id and shop_id=p_shop_id;

  insert into public.audit_logs(shop_id,actor_user_id,action,entity_type,entity_id,details)
  values(p_shop_id,v_user,'inventory_unit_purchase_cost_updated','inventory_unit',p_inventory_unit_id::text,
    jsonb_build_object('serial_number',v_unit.serial_number,'previous_cost_ugx',v_previous,
      'new_cost_ugx',p_cost_ugx,'reason',trim(p_reason)));

  return jsonb_build_object('success',true,'serial_number',v_unit.serial_number,
    'previous_cost_ugx',v_previous,'purchase_cost_ugx',p_cost_ugx);
end;
$function$;

create or replace function public.update_inventory_unit_purchase_cost(
  p_shop_id uuid,p_inventory_unit_id uuid,p_cost_ugx bigint,p_reason text
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.update_inventory_unit_purchase_cost($1,$2,$3,$4);
$function$;

revoke all on function private.update_inventory_unit_purchase_cost(uuid,uuid,bigint,text)
  from public,anon,authenticated;
grant execute on function private.update_inventory_unit_purchase_cost(uuid,uuid,bigint,text)
  to authenticated;
revoke all on function public.update_inventory_unit_purchase_cost(uuid,uuid,bigint,text)
  from public,anon;
grant execute on function public.update_inventory_unit_purchase_cost(uuid,uuid,bigint,text)
  to authenticated;

create or replace function private.apply_default_cost_to_missing_units(
  p_shop_id uuid,p_product_id uuid,p_cost_ugx bigint,p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_updated integer := 0;
  v_product public.products%rowtype;
begin
  if v_user is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to reconcile stock costs.';
  end if;
  if p_cost_ugx is null or p_cost_ugx < 0 or length(trim(coalesce(p_reason,''))) < 3 then
    raise exception 'Enter a valid cost and a reason.';
  end if;

  select * into v_product from public.products where id=p_product_id for update;
  if not found then raise exception 'Product not found.'; end if;

  update public.products set cost_price_ugx=p_cost_ugx,updated_at=now()
  where id=p_product_id;

  update public.inventory_units
  set purchase_cost_ugx=p_cost_ugx,updated_at=now()
  where shop_id=p_shop_id and product_id=p_product_id and purchase_cost_ugx is null;
  get diagnostics v_updated = row_count;

  insert into public.audit_logs(shop_id,actor_user_id,action,entity_type,entity_id,details)
  values(p_shop_id,v_user,'product_default_cost_reconciled','product',p_product_id::text,
    jsonb_build_object('sku',v_product.sku,'cost_ugx',p_cost_ugx,
      'unit_records_updated',v_updated,'reason',trim(p_reason)));

  return jsonb_build_object('success',true,'product_id',p_product_id,
    'default_cost_ugx',p_cost_ugx,'unit_records_updated',v_updated);
end;
$function$;

create or replace function public.apply_default_cost_to_missing_units(
  p_shop_id uuid,p_product_id uuid,p_cost_ugx bigint,p_reason text
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.apply_default_cost_to_missing_units($1,$2,$3,$4);
$function$;

revoke all on function private.apply_default_cost_to_missing_units(uuid,uuid,bigint,text)
  from public,anon,authenticated;
grant execute on function private.apply_default_cost_to_missing_units(uuid,uuid,bigint,text)
  to authenticated;
revoke all on function public.apply_default_cost_to_missing_units(uuid,uuid,bigint,text)
  from public,anon;
grant execute on function public.apply_default_cost_to_missing_units(uuid,uuid,bigint,text)
  to authenticated;

create or replace function private.update_shop_business_settings(
  p_shop_id uuid,p_name text,p_legal_name text,p_phone text,p_email text,
  p_address text,p_city text,p_country text,p_tax_registration_number text,
  p_tax_label text,p_default_tax_rate numeric,p_tax_inclusive boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or not public.has_shop_role(p_shop_id,array['owner','manager']::text[]) then
    raise exception 'Only an Owner or Manager can change business settings.';
  end if;
  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'Business name is required.'; end if;
  if coalesce(p_default_tax_rate,0) < 0 or coalesce(p_default_tax_rate,0) > 100 then
    raise exception 'Tax rate must be between 0 and 100.';
  end if;

  update public.shops
  set name=trim(p_name),
      legal_name=nullif(trim(coalesce(p_legal_name,'')),''),
      phone=nullif(trim(coalesce(p_phone,'')),''),
      email=nullif(trim(coalesce(p_email,'')),''),
      address=nullif(trim(coalesce(p_address,'')),''),
      city=nullif(trim(coalesce(p_city,'')),''),
      country=nullif(trim(coalesce(p_country,'')),''),
      tax_registration_number=nullif(trim(coalesce(p_tax_registration_number,'')),''),
      tax_label=coalesce(nullif(trim(p_tax_label),''),'VAT'),
      default_tax_rate=coalesce(p_default_tax_rate,0),
      tax_inclusive=coalesce(p_tax_inclusive,false),
      updated_at=now()
  where id=p_shop_id and is_active=true;

  if not found then raise exception 'Active shop not found.'; end if;

  insert into public.audit_logs(shop_id,actor_user_id,action,entity_type,entity_id,details)
  values(p_shop_id,v_user,'shop_business_settings_updated','shop',p_shop_id::text,
    jsonb_build_object('name',p_name,'tax_label',p_tax_label,
      'default_tax_rate',p_default_tax_rate,'tax_inclusive',p_tax_inclusive));

  return jsonb_build_object('success',true);
end;
$function$;

create or replace function public.update_shop_business_settings(
  p_shop_id uuid,p_name text,p_legal_name text,p_phone text,p_email text,
  p_address text,p_city text,p_country text,p_tax_registration_number text,
  p_tax_label text,p_default_tax_rate numeric,p_tax_inclusive boolean
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.update_shop_business_settings($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
$function$;

revoke all on function private.update_shop_business_settings(uuid,text,text,text,text,text,text,text,text,text,numeric,boolean)
  from public,anon,authenticated;
grant execute on function private.update_shop_business_settings(uuid,text,text,text,text,text,text,text,text,text,numeric,boolean)
  to authenticated;
revoke all on function public.update_shop_business_settings(uuid,text,text,text,text,text,text,text,text,text,numeric,boolean)
  from public,anon;
grant execute on function public.update_shop_business_settings(uuid,text,text,text,text,text,text,text,text,text,numeric,boolean)
  to authenticated;

-- Add the Stock Take prefix to the centralized sequence generator.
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
    when 'inventory_stocktake' then 'STK'
    else null
  end;

  if v_prefix is null then
    raise exception 'Unsupported document type: %', p_document_type;
  end if;

  insert into public.document_sequences(shop_id,document_type,sequence_date,last_number)
  values(p_shop_id,p_document_type,v_date,1)
  on conflict(shop_id,document_type,sequence_date)
  do update set last_number=public.document_sequences.last_number+1,updated_at=now()
  returning last_number into v_number;

  return 'STG-' || v_prefix || '-' || to_char(v_date,'YYYYMMDD') || '-' || lpad(v_number::text,4,'0');
end;
$function$;

revoke all on function private.next_document_number(uuid,text,date) from public,anon,authenticated;
grant execute on function private.next_document_number(uuid,text,date) to authenticated;

-- A stock-take reference uses the same central sequence service as every POS document.
alter table public.document_sequences
  drop constraint if exists document_sequences_type_check;
alter table public.document_sequences
  add constraint document_sequences_type_check
  check (document_type = any (array[
    'quotation','purchase_order','goods_received','supplier_invoice',
    'supplier_payment','customer_invoice','sales_receipt','sale',
    'financial_entry','expense','payroll','payroll_payment','cash_session',
    'financial_correction','financial_period','inventory_stocktake'
  ]::text[]));

create table if not exists public.inventory_stocktakes (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  reference text not null,
  status text not null default 'counting'
    check (status in ('counting','submitted','approved','rejected','cancelled')),
  notes text,
  review_notes text,
  created_by uuid not null references auth.users(id),
  submitted_by uuid references auth.users(id),
  reviewed_by uuid references auth.users(id),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(shop_id,reference)
);
alter table public.inventory_stocktakes enable row level security;

create table if not exists public.inventory_stocktake_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  stocktake_id uuid not null references public.inventory_stocktakes(id) on delete cascade,
  product_id uuid references public.products(id) on delete restrict,
  inventory_unit_id uuid references public.inventory_units(id) on delete restrict,
  serial_number text,
  product_title_snapshot text not null,
  sku_snapshot text,
  expected_status text,
  expected_quantity integer not null default 0 check (expected_quantity >= 0),
  counted_quantity integer check (counted_quantity >= 0),
  item_type text not null check (item_type in ('serialized','quantity','unexpected_serial','unknown_serial')),
  counted_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  unique(stocktake_id,inventory_unit_id)
);
alter table public.inventory_stocktake_items enable row level security;

create index if not exists inventory_stocktakes_shop_status_idx
  on public.inventory_stocktakes(shop_id,status,started_at desc);
create index if not exists inventory_stocktake_items_stocktake_idx
  on public.inventory_stocktake_items(shop_id,stocktake_id,item_type);
create unique index if not exists inventory_stocktake_items_stocktake_serial_uidx
  on public.inventory_stocktake_items(stocktake_id,upper(serial_number))
  where serial_number is not null;

drop policy if exists "inventory stocktakes read" on public.inventory_stocktakes;
create policy "inventory stocktakes read"
on public.inventory_stocktakes for select to authenticated
using (public.has_shop_role(shop_id,array['owner','manager','accountant','technician']::text[]));

drop policy if exists "inventory stocktake items read" on public.inventory_stocktake_items;
create policy "inventory stocktake items read"
on public.inventory_stocktake_items for select to authenticated
using (public.has_shop_role(shop_id,array['owner','manager','accountant','technician']::text[]));

create or replace function private.create_inventory_stocktake(
  p_shop_id uuid,p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_id uuid;
  v_reference text;
  v_count integer := 0;
begin
  if v_user is null or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'Only an Owner, Manager or Accountant can open a stock-taking session.';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_shop_id::text),hashtext('inventory-stocktake'));
  if exists(select 1 from public.inventory_stocktakes where shop_id=p_shop_id and status in ('counting','submitted')) then
    raise exception 'This shop already has an open stock-taking session.';
  end if;

  insert into public.inventory_stocktakes(shop_id,reference,status,notes,created_by)
  values(p_shop_id,private.next_document_number(p_shop_id,'inventory_stocktake',current_date),'counting',nullif(trim(coalesce(p_notes,'')),''),v_user)
  returning id,reference into v_id,v_reference;

  insert into public.inventory_stocktake_items(
    shop_id,stocktake_id,product_id,inventory_unit_id,serial_number,
    product_title_snapshot,sku_snapshot,expected_status,expected_quantity,
    counted_quantity,item_type
  )
  select p_shop_id,v_id,p.id,iu.id,iu.serial_number,p.title,p.sku,iu.status,1,0,'serialized'
  from public.inventory_units iu
  join public.products p on p.id=iu.product_id
  where iu.shop_id=p_shop_id and p.is_active and p.is_serialized
    and iu.status in ('in_stock','reserved','quarantined','under_repair','returned');

  get diagnostics v_count = row_count;

  insert into public.inventory_stocktake_items(
    shop_id,stocktake_id,product_id,product_title_snapshot,sku_snapshot,
    expected_quantity,counted_quantity,item_type
  )
  select p_shop_id,v_id,p.id,p.title,p.sku,coalesce(i.quantity_on_hand,0),null,'quantity'
  from public.products p
  left join public.inventory i on i.shop_id=p_shop_id and i.product_id=p.id
  where p.is_active and not p.is_serialized;

  return jsonb_build_object('success',true,'stocktake_id',v_id,'reference',v_reference,
    'serialized_units_expected',v_count);
end;
$function$;

create or replace function public.create_inventory_stocktake(
  p_shop_id uuid,p_notes text default null
)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.create_inventory_stocktake($1,$2); $function$;

create or replace function private.record_inventory_stocktake_serial(
  p_stocktake_id uuid,p_serial_number text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.inventory_stocktakes%rowtype;
  v_unit public.inventory_units%rowtype;
  v_product public.products%rowtype;
  v_item public.inventory_stocktake_items%rowtype;
  v_serial text := upper(trim(coalesce(p_serial_number,'')));
begin
  select * into v_session from public.inventory_stocktakes where id=p_stocktake_id for update;
  if not found or v_session.status <> 'counting' then raise exception 'This stock-taking session is not open for counting.'; end if;
  if not public.has_shop_role(v_session.shop_id,array['owner','manager','accountant','technician']::text[]) then
    raise exception 'You do not have access to this stock-taking session.';
  end if;
  if length(v_serial)<2 then raise exception 'Enter or scan a valid serial number.'; end if;

  if exists(select 1 from public.inventory_stocktake_items where stocktake_id=p_stocktake_id and upper(serial_number)=v_serial and counted_quantity=1) then
    raise exception 'This serial number has already been counted.';
  end if;

  select * into v_unit from public.inventory_units
  where shop_id=v_session.shop_id and upper(serial_number)=v_serial
  limit 1;

  if found then
    select * into v_product from public.products where id=v_unit.product_id;
    select * into v_item from public.inventory_stocktake_items
    where stocktake_id=p_stocktake_id and inventory_unit_id=v_unit.id
    for update;

    if found then
      update public.inventory_stocktake_items
      set counted_quantity=1,counted_at=now()
      where id=v_item.id;
      return jsonb_build_object('success',true,'match','expected_serial',
        'serial_number',v_serial,'product_title',v_item.product_title_snapshot);
    end if;

    insert into public.inventory_stocktake_items(
      shop_id,stocktake_id,product_id,inventory_unit_id,serial_number,
      product_title_snapshot,sku_snapshot,expected_status,expected_quantity,
      counted_quantity,item_type,notes
    ) values(v_session.shop_id,p_stocktake_id,v_unit.product_id,v_unit.id,v_unit.serial_number,
      v_product.title,v_product.sku,v_unit.status,0,1,'unexpected_serial',
      'Serial exists in this shop but was not in the opening stock snapshot.')
    returning * into v_item;

    return jsonb_build_object('success',true,'match','unexpected_known_serial',
      'serial_number',v_serial,'product_title',v_product.title,'current_status',v_unit.status);
  end if;

  insert into public.inventory_stocktake_items(
    shop_id,stocktake_id,serial_number,product_title_snapshot,expected_quantity,
    counted_quantity,item_type,notes
  ) values(v_session.shop_id,p_stocktake_id,v_serial,'Unregistered serial number',0,1,'unknown_serial',
      'Serial number does not exist in this shop inventory.')
  returning * into v_item;

  return jsonb_build_object('success',true,'match','unknown_serial','serial_number',v_serial);
end;
$function$;

create or replace function public.record_inventory_stocktake_serial(
  p_stocktake_id uuid,p_serial_number text
)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.record_inventory_stocktake_serial($1,$2); $function$;

create or replace function private.record_inventory_stocktake_quantity(
  p_stocktake_id uuid,p_product_id uuid,p_counted_quantity integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.inventory_stocktakes%rowtype;
  v_item public.inventory_stocktake_items%rowtype;
begin
  select * into v_session from public.inventory_stocktakes where id=p_stocktake_id for update;
  if not found or v_session.status <> 'counting' then raise exception 'This stock-taking session is not open.'; end if;
  if not public.has_shop_role(v_session.shop_id,array['owner','manager','accountant','technician']::text[]) then
    raise exception 'You do not have access to this stock-taking session.';
  end if;
  if p_counted_quantity is null or p_counted_quantity<0 then raise exception 'Enter a valid physical quantity.'; end if;

  update public.inventory_stocktake_items
  set counted_quantity=p_counted_quantity,counted_at=now()
  where stocktake_id=p_stocktake_id and product_id=p_product_id and item_type='quantity'
  returning * into v_item;

  if not found then raise exception 'Quantity-tracked product was not part of this stock-taking session.'; end if;
  return jsonb_build_object('success',true,'product_id',p_product_id,
    'expected_quantity',v_item.expected_quantity,'counted_quantity',p_counted_quantity);
end;
$function$;

create or replace function public.record_inventory_stocktake_quantity(
  p_stocktake_id uuid,p_product_id uuid,p_counted_quantity integer
)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.record_inventory_stocktake_quantity($1,$2,$3); $function$;

create or replace function private.submit_inventory_stocktake(p_stocktake_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.inventory_stocktakes%rowtype;
  v_user uuid := auth.uid();
  v_missing_count integer;
begin
  select * into v_session from public.inventory_stocktakes where id=p_stocktake_id for update;
  if not found or v_session.status <> 'counting' then raise exception 'Only an open count can be submitted.'; end if;
  if v_user is null or not public.has_shop_role(v_session.shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'Only an Owner, Manager or Accountant can submit a stock count.';
  end if;

  select count(*) into v_missing_count
  from public.inventory_stocktake_items
  where stocktake_id=p_stocktake_id and item_type='quantity' and counted_quantity is null;
  if v_missing_count>0 then
    raise exception 'Enter a physical count for every quantity-tracked product before submitting.';
  end if;

  update public.inventory_stocktakes
  set status='submitted',submitted_by=v_user,submitted_at=now(),updated_at=now()
  where id=p_stocktake_id;

  return jsonb_build_object('success',true,'stocktake_id',p_stocktake_id);
end;
$function$;

create or replace function public.submit_inventory_stocktake(p_stocktake_id uuid)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.submit_inventory_stocktake($1); $function$;

create or replace function private.review_inventory_stocktake(
  p_stocktake_id uuid,p_decision text,p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.inventory_stocktakes%rowtype;
  v_user uuid := auth.uid();
  v_item record;
  v_delta integer;
  v_result jsonb;
  v_adjusted integer := 0;
  v_exceptions integer := 0;
  v_unscanned integer := 0;
begin
  select * into v_session from public.inventory_stocktakes where id=p_stocktake_id for update;
  if not found or v_session.status <> 'submitted' then raise exception 'Only a submitted stock take can be reviewed.'; end if;
  if v_user is null or not public.has_shop_role(v_session.shop_id,array['owner','manager']::text[]) then
    raise exception 'Only an Owner or Manager can approve stock-taking adjustments.';
  end if;
  if v_session.submitted_by=v_user then raise exception 'The person who submitted the count cannot approve the same count.'; end if;

  if p_decision='reject' then
    update public.inventory_stocktakes set status='rejected',reviewed_by=v_user,
      reviewed_at=now(),review_notes=nullif(trim(coalesce(p_notes,'')),''),
      updated_at=now() where id=p_stocktake_id;
    return jsonb_build_object('success',true,'status','rejected');
  end if;
  if p_decision<>'approve' then raise exception 'Choose approve or reject.'; end if;

  select count(*) into v_exceptions
  from public.inventory_stocktake_items
  where stocktake_id=p_stocktake_id and item_type in ('unexpected_serial','unknown_serial');
  if v_exceptions>0 then
    raise exception 'Resolve unexpected or unregistered serials through the normal return or stock-receiving workflow, then recount before approval.';
  end if;

  -- Apply quantity variances using the same audited inventory adjustment routines as normal receiving.
  for v_item in
    select * from public.inventory_stocktake_items
    where stocktake_id=p_stocktake_id and item_type='quantity'
    order by product_id
  loop
    v_delta := v_item.counted_quantity - v_item.expected_quantity;
    if v_delta>0 then
      perform private.receive_quantity_stock(v_session.shop_id,v_item.product_id,v_delta,null,
        'Approved stocktake ' || v_session.reference || ': physical count surplus');
      v_adjusted := v_adjusted + 1;
    elsif v_delta<0 then
      perform private.deduct_quantity_stock(v_session.shop_id,v_item.product_id,abs(v_delta),
        'Approved stocktake ' || v_session.reference || ': physical count shortage',v_session.reference);
      v_adjusted := v_adjusted + 1;
    end if;
  end loop;

  -- A missing serialized unit is written off only after independent approval.
  for v_item in
    select * from public.inventory_stocktake_items
    where stocktake_id=p_stocktake_id and item_type='serialized'
      and expected_quantity=1 and coalesce(counted_quantity,0)=0
    order by inventory_unit_id
  loop
    perform private.adjust_serialized_stock_status(v_session.shop_id,v_item.inventory_unit_id,
      'written_off','Approved stocktake ' || v_session.reference || ': serial not found in physical count');
    v_adjusted := v_adjusted + 1;
  end loop;

  update public.inventory_stocktakes
  set status='approved',reviewed_by=v_user,reviewed_at=now(),
      review_notes=nullif(trim(coalesce(p_notes,'')),''),
      updated_at=now()
  where id=p_stocktake_id;

  insert into public.audit_logs(shop_id,actor_user_id,action,entity_type,entity_id,details)
  values(v_session.shop_id,v_user,'inventory_stocktake_approved','inventory_stocktake',p_stocktake_id::text,
    jsonb_build_object('reference',v_session.reference,'adjustment_count',v_adjusted,'review_notes',p_notes));

  return jsonb_build_object('success',true,'status','approved','adjustments_applied',v_adjusted);
end;
$function$;

create or replace function public.review_inventory_stocktake(
  p_stocktake_id uuid,p_decision text,p_notes text default null
)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.review_inventory_stocktake($1,$2,$3); $function$;

-- Internal functions are callable only via the role-checked public RPC wrappers.
revoke all on function private.create_inventory_stocktake(uuid,text) from public,anon,authenticated;
revoke all on function private.record_inventory_stocktake_serial(uuid,text) from public,anon,authenticated;
revoke all on function private.record_inventory_stocktake_quantity(uuid,uuid,integer) from public,anon,authenticated;
revoke all on function private.submit_inventory_stocktake(uuid) from public,anon,authenticated;
revoke all on function private.review_inventory_stocktake(uuid,text,text) from public,anon,authenticated;

grant execute on function private.create_inventory_stocktake(uuid,text) to authenticated;
grant execute on function private.record_inventory_stocktake_serial(uuid,text) to authenticated;
grant execute on function private.record_inventory_stocktake_quantity(uuid,uuid,integer) to authenticated;
grant execute on function private.submit_inventory_stocktake(uuid) to authenticated;
grant execute on function private.review_inventory_stocktake(uuid,text,text) to authenticated;

revoke all on function public.create_inventory_stocktake(uuid,text) from public,anon;
revoke all on function public.record_inventory_stocktake_serial(uuid,text) from public,anon;
revoke all on function public.record_inventory_stocktake_quantity(uuid,uuid,integer) from public,anon;
revoke all on function public.submit_inventory_stocktake(uuid) from public,anon;
revoke all on function public.review_inventory_stocktake(uuid,text,text) from public,anon;

grant execute on function public.create_inventory_stocktake(uuid,text) to authenticated;
grant execute on function public.record_inventory_stocktake_serial(uuid,text) to authenticated;
grant execute on function public.record_inventory_stocktake_quantity(uuid,uuid,integer) to authenticated;
grant execute on function public.submit_inventory_stocktake(uuid) to authenticated;
grant execute on function public.review_inventory_stocktake(uuid,text,text) to authenticated;
