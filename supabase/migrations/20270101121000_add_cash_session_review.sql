-- Require an independent Owner or Manager review for every closed cash session.
create or replace function private.review_financial_cash_session(
  p_shop_id uuid,
  p_session_id uuid,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_session public.financial_cash_sessions%rowtype;
begin
  if auth.uid() is null
     or not public.has_shop_role(p_shop_id,array['owner','manager']::text[]) then
    raise exception 'Only an Owner or Manager can review a cash session';
  end if;

  select * into v_session
  from public.financial_cash_sessions
  where id=p_session_id and shop_id=p_shop_id
  for update;

  if not found or v_session.status<>'closed' then
    raise exception 'Only a closed cash session can be reviewed';
  end if;

  if v_session.cashier_user_id=auth.uid() then
    raise exception 'A different Owner or Manager must review this cash session';
  end if;

  update public.financial_cash_sessions
  set status='reviewed',
      reviewed_by=auth.uid(),
      notes=coalesce(nullif(trim(p_notes),''),notes)
  where id=p_session_id and shop_id=p_shop_id;

  insert into public.financial_audit_events
    (shop_id,target_type,target_id,event_type,before_data,after_data,reason,actor_user_id)
  values
    (p_shop_id,'cash_session',p_session_id,'cash_session_reviewed',
      jsonb_build_object(
        'status','closed',
        'expected_cash_ugx',v_session.expected_cash_ugx,
        'counted_cash_ugx',v_session.counted_cash_ugx,
        'variance_ugx',v_session.variance_ugx
      ),
      jsonb_build_object('status','reviewed','reviewed_by',auth.uid()),
      p_notes,auth.uid());

  return jsonb_build_object(
    'success',true,
    'status','reviewed',
    'variance_ugx',v_session.variance_ugx
  );
end;
$function$;

create or replace function public.review_financial_cash_session(
  p_shop_id uuid,
  p_session_id uuid,
  p_notes text default null
)
returns jsonb
language sql
security invoker
set search_path=''
as $function$
  select private.review_financial_cash_session($1,$2,$3);
$function$;

revoke all on function private.review_financial_cash_session(uuid,uuid,text) from public,anon;
grant execute on function private.review_financial_cash_session(uuid,uuid,text) to authenticated;
revoke all on function public.review_financial_cash_session(uuid,uuid,text) from public,anon;
grant execute on function public.review_financial_cash_session(uuid,uuid,text) to authenticated;
