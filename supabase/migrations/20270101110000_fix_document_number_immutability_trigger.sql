create or replace function public.prevent_document_number_change()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if tg_table_name = 'purchase_orders'
     and (to_jsonb(new) ->> 'order_number') is distinct from (to_jsonb(old) ->> 'order_number') then
    raise exception 'Purchase order numbers cannot be changed.';
  end if;

  if tg_table_name = 'goods_received'
     and (to_jsonb(new) ->> 'received_number') is distinct from (to_jsonb(old) ->> 'received_number') then
    raise exception 'Goods received numbers cannot be changed.';
  end if;

  if tg_table_name = 'quotations'
     and (to_jsonb(new) ->> 'quotation_number') is distinct from (to_jsonb(old) ->> 'quotation_number') then
    raise exception 'Quotation numbers cannot be changed.';
  end if;

  return new;
end;
$function$;