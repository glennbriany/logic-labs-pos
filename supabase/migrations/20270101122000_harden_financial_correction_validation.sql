-- Reject malformed correction proposals at the database boundary.
create unique index if not exists financial_correction_requests_one_pending_per_entry_idx
on public.financial_correction_requests(journal_entry_id)
where status='pending';

create or replace function private.request_financial_correction(
  p_shop_id uuid,
  p_entry_id uuid,
  p_proposed_entry_date date,
  p_proposed_memo text,
  p_proposed_reference text,
  p_proposed_lines jsonb,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_entry public.financial_journal_entries%rowtype;
  v_request_id uuid;
  v_debits numeric:=0;
  v_credits numeric:=0;
  v_line jsonb;
  v_account_id uuid;
  v_debit numeric;
  v_credit numeric;
  v_line_count integer:=0;
begin
  if auth.uid() is null
     or not public.has_shop_role(p_shop_id,array['owner','manager','accountant']::text[]) then
    raise exception 'You do not have permission to request a correction';
  end if;

  if p_proposed_entry_date is null
     or nullif(trim(p_proposed_memo),'') is null
     or nullif(trim(p_reason),'') is null then
    raise exception 'Enter a corrected date, description and reason';
  end if;

  select * into v_entry
  from public.financial_journal_entries
  where id=p_entry_id and shop_id=p_shop_id and status='posted'
  for update;

  if not found then
    raise exception 'Only posted entries can be corrected through this process';
  end if;

  if exists(
    select 1 from public.financial_correction_requests
    where shop_id=p_shop_id and journal_entry_id=p_entry_id and status='pending'
  ) then
    raise exception 'A correction request is already awaiting approval for this entry';
  end if;

  if p_proposed_lines is null
     or jsonb_typeof(p_proposed_lines)<>'array'
     or jsonb_array_length(p_proposed_lines)<2 then
    raise exception 'Provide at least two corrected journal lines';
  end if;

  for v_line in select value from jsonb_array_elements(p_proposed_lines)
  loop
    if jsonb_typeof(v_line)<>'object' then
      raise exception 'Every corrected journal line must be an object';
    end if;

    begin
      v_account_id := nullif(v_line->>'account_id','')::uuid;
      v_debit := coalesce(nullif(v_line->>'debit_ugx','')::numeric,0);
      v_credit := coalesce(nullif(v_line->>'credit_ugx','')::numeric,0);
    exception when others then
      raise exception 'A corrected journal line contains an invalid account or amount';
    end;

    if v_account_id is null
       or v_debit<0 or v_credit<0
       or v_debit<>trunc(v_debit) or v_credit<>trunc(v_credit)
       or v_debit>9223372036854775807 or v_credit>9223372036854775807
       or not ((v_debit>0 and v_credit=0) or (v_credit>0 and v_debit=0)) then
      raise exception 'Each corrected line must use one non-negative whole-UGX debit or credit amount';
    end if;

    if not exists(
      select 1 from public.financial_accounts
      where id=v_account_id and shop_id=p_shop_id and is_active=true
    ) then
      raise exception 'A corrected journal line references an inactive or invalid account';
    end if;

    v_debits:=v_debits+v_debit;
    v_credits:=v_credits+v_credit;
    v_line_count:=v_line_count+1;
  end loop;

  if v_line_count<2 or v_debits<=0 or v_debits<>v_credits then
    raise exception 'The proposed correction must contain balanced debit and credit totals';
  end if;

  insert into public.financial_correction_requests(
    shop_id,journal_entry_id,proposed_entry_date,proposed_memo,
    proposed_reference,proposed_lines,reason
  )
  values(
    p_shop_id,p_entry_id,p_proposed_entry_date,trim(p_proposed_memo),
    nullif(trim(p_proposed_reference),''),p_proposed_lines,trim(p_reason)
  )
  returning id into v_request_id;

  insert into public.financial_audit_events(
    shop_id,target_type,target_id,event_type,after_data,reason,actor_user_id
  )
  values(
    p_shop_id,'journal_entry',p_entry_id,'correction_requested',
    jsonb_build_object('request_id',v_request_id,'proposed_debits',v_debits,'proposed_credits',v_credits),
    p_reason,auth.uid()
  );

  return v_request_id;
end;
$function$;

create or replace function public.request_financial_correction(
  p_shop_id uuid,
  p_entry_id uuid,
  p_proposed_entry_date date,
  p_proposed_memo text,
  p_proposed_reference text,
  p_proposed_lines jsonb,
  p_reason text
)
returns uuid
language sql
security invoker
set search_path=''
as $function$
  select private.request_financial_correction($1,$2,$3,$4,$5,$6,$7);
$function$;

revoke all on function private.request_financial_correction(uuid,uuid,date,text,text,jsonb,text) from public,anon;
grant execute on function private.request_financial_correction(uuid,uuid,date,text,text,jsonb,text) to authenticated;
revoke all on function public.request_financial_correction(uuid,uuid,date,text,text,jsonb,text) from public,anon;
grant execute on function public.request_financial_correction(uuid,uuid,date,text,text,jsonb,text) to authenticated;
