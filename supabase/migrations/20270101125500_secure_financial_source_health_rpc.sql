create or replace function private.get_financial_source_health(p_shop_id uuid)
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

revoke all on function private.get_financial_source_health(uuid) from public, anon, authenticated;
grant execute on function private.get_financial_source_health(uuid) to authenticated;

create or replace function public.get_financial_source_health(p_shop_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.get_financial_source_health($1);
$function$;

revoke all on function public.get_financial_source_health(uuid) from public, anon;
grant execute on function public.get_financial_source_health(uuid) to authenticated;
