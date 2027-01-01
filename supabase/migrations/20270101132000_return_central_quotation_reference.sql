-- Return the actual quotation number assigned by the central BEFORE INSERT trigger.
create or replace function public.create_quotation_document(
  p_shop_id uuid,
  p_customer_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_customer_address text,
  p_valid_until date,
  p_discount numeric,
  p_tax_amount numeric,
  p_terms_and_conditions text,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $function$
declare
  v_result jsonb;
  v_quotation_id uuid;
  v_quotation_number text;
begin
  v_result := private.create_quotation_document(
    p_shop_id,p_customer_id,p_customer_name,p_customer_phone,p_customer_email,
    p_customer_address,p_valid_until,p_discount,p_tax_amount,p_terms_and_conditions,
    p_notes,p_items
  );

  v_quotation_id := nullif(v_result ->> 'id','')::uuid;

  select q.quotation_number
  into v_quotation_number
  from public.quotations q
  where q.id = v_quotation_id
    and q.shop_id = p_shop_id;

  if v_quotation_number is null then
    raise exception 'The saved quotation reference could not be retrieved.';
  end if;

  return v_result || jsonb_build_object('quotation_number',v_quotation_number);
end;
$function$;
