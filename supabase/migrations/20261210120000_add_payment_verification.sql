CREATE OR REPLACE FUNCTION public.verify_sale_payment (
  p_shop_id uuid,
  p_payment_id uuid,
  p_verification_note text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_sale_id uuid;
  v_payment public.payments%ROWTYPE;
  v_sale public.sales%ROWTYPE;
  v_total_paid bigint;
  v_balance bigint;
  v_new_status text;
  v_note text := NULLIF(trim(COALESCE(p_verification_note, '')), '');
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'You must be logged in.';
  END IF;

  IF NOT public.has_shop_role(
    p_shop_id,
    ARRAY['owner', 'manager', 'accountant']
  ) THEN
    RAISE EXCEPTION 'You do not have permission to verify payments.';
  END IF;

  IF v_note IS NULL OR length(v_note) < 3 THEN
    RAISE EXCEPTION 'Enter a verification note of at least 3 characters.';
  END IF;

  SELECT sale_id
  INTO v_sale_id
  FROM public.payments
  WHERE id = p_payment_id
    AND shop_id = p_shop_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment was not found.';
  END IF;

  -- Lock the sale first so concurrent payment operations serialize on the sale.
  SELECT *
  INTO v_sale
  FROM public.sales
  WHERE id = v_sale_id
    AND shop_id = p_shop_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The related sale was not found.';
  END IF;

  SELECT *
  INTO v_payment
  FROM public.payments
  WHERE id = p_payment_id
    AND shop_id = p_shop_id
    AND sale_id = v_sale_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment was not found.';
  END IF;

  IF v_payment.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending payments can be verified.';
  END IF;

  IF v_payment.method NOT IN ('mobile_money', 'bank_transfer') THEN
    RAISE EXCEPTION 'Only Mobile Money and bank transfer payments require verification.';
  END IF;

  IF v_sale.status IN ('cancelled', 'refunded', 'partially_refunded') THEN
    RAISE EXCEPTION 'Payments cannot be verified for this sale status.';
  END IF;

  UPDATE public.payments
  SET
    status = 'confirmed',
    received_by_user_id = v_user_id,
    received_at = now(),
    notes = concat_ws(
      E'\n',
      NULLIF(notes, ''),
      'VERIFIED: ' || v_note
    ),
    updated_at = now()
  WHERE id = p_payment_id;

  SELECT COALESCE(SUM(amount_ugx), 0)
  INTO v_total_paid
  FROM public.payments
  WHERE sale_id = v_sale_id
    AND shop_id = p_shop_id
    AND status = 'confirmed';

  IF v_total_paid > v_sale.total_ugx THEN
    RAISE EXCEPTION 'Confirmed payments would exceed the sale total.';
  END IF;

  v_balance := GREATEST(v_sale.total_ugx - v_total_paid, 0);
  v_new_status := CASE
    WHEN v_total_paid >= v_sale.total_ugx THEN 'completed'
    WHEN v_total_paid > 0 THEN 'partially_paid'
    ELSE 'pending_payment'
  END;

  UPDATE public.sales
  SET
    amount_paid_ugx = v_total_paid,
    status = v_new_status,
    completed_at = CASE
      WHEN v_new_status = 'completed' THEN COALESCE(completed_at, now())
      ELSE NULL
    END,
    updated_at = now()
  WHERE id = v_sale_id;

  INSERT INTO public.audit_logs (
    shop_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    details
  )
  VALUES (
    p_shop_id,
    v_user_id,
    'payment_verified',
    'payment',
    p_payment_id::text,
    jsonb_build_object(
      'sale_id', v_sale_id,
      'sale_number', v_sale.sale_number,
      'method', v_payment.method,
      'amount_ugx', v_payment.amount_ugx,
      'reference', v_payment.reference,
      'verification_note', v_note,
      'total_paid_ugx', v_total_paid,
      'sale_total_ugx', v_sale.total_ugx,
      'balance_ugx', v_balance,
      'new_sale_status', v_new_status
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'payment_id', p_payment_id,
    'sale_id', v_sale_id,
    'payment_status', 'confirmed',
    'total_paid_ugx', v_total_paid,
    'sale_total_ugx', v_sale.total_ugx,
    'balance_ugx', v_balance,
    'status', v_new_status
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.verify_sale_payment(uuid, uuid, text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.verify_sale_payment(uuid, uuid, text)
  TO authenticated, postgres;
