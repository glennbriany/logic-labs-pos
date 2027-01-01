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

  if exists (
    select 1 from public.inventory_stocktake_items
    where stocktake_id=p_stocktake_id
      and item_type='serialized'
      and expected_status='reserved'
      and expected_quantity=1
      and coalesce(counted_quantity,0)=0
  ) then
    raise exception 'A missing laptop is still reserved. Release or reconcile its reservation, then recount before approval.';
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
