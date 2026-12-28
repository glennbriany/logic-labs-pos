
CREATE OR REPLACE FUNCTION public.record_sale_payment (
  p_shop_id uuid,
  p_sale_id uuid,
  p_method text,
  p_amount_ugx bigint,
  p_reference text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_provider text DEFAULT NULL,
  p_provider_transaction_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_sale public.sales%ROWTYPE;
  v_payment_id uuid;
  v_method text;
  v_payment_status text;
  v_total_confirmed bigint;
  v_total_committed bigint;
  v_balance bigint;
  v_new_status text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'You must be logged in.';
  END IF;

  IF NOT public.has_shop_role(
    p_shop_id,
    ARRAY['owner', 'shop_admin', 'manager', 'accountant']
  ) THEN
    RAISE EXCEPTION 'You do not have permission to record payments.';
  END IF;

  IF p_amount_ugx IS NULL OR p_amount_ugx <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero.';
  END IF;

  v_method := CASE
    WHEN lower(trim(p_method)) = 'bank'
      THEN 'bank_transfer'
    ELSE lower(trim(p_method))
  END;

  IF v_method NOT IN ('cash', 'mobile_money', 'bank_transfer') THEN
    RAISE EXCEPTION 'Invalid payment method.';
  END IF;

  SELECT *
  INTO v_sale
  FROM public.sales
  WHERE id = p_sale_id
    AND shop_id = p_shop_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale was not found.';
  END IF;

  IF v_sale.status IN (
    'cancelled',
    'refunded',
    'partially_refunded'
  ) THEN
    RAISE EXCEPTION 'Payments cannot be added to this sale status.';
  END IF;

  SELECT
    COALESCE(SUM(amount_ugx) FILTER (
      WHERE status = 'confirmed'
    ), 0),
    COALESCE(SUM(amount_ugx) FILTER (
      WHERE status IN ('confirmed', 'pending')
    ), 0)
  INTO v_total_confirmed, v_total_committed
  FROM public.payments
  WHERE sale_id = p_sale_id
    AND shop_id = p_shop_id;

  IF v_total_committed + p_amount_ugx > v_sale.total_ugx THEN
    RAISE EXCEPTION 'Payment exceeds the outstanding sale balance.';
  END IF;

  v_payment_status := CASE
    WHEN v_method = 'cash' THEN 'confirmed'
    ELSE 'pending'
  END;

  INSERT INTO public.payments (
    sale_id,
    shop_id,
    method,
    status,
    amount_ugx,
    provider,
    provider_transaction_id,
    received_by_user_id,
    received_at,
    reference,
    notes
  )
  VALUES (
    p_sale_id,
    p_shop_id,
    v_method,
    v_payment_status,
    p_amount_ugx,
    NULLIF(trim(COALESCE(p_provider, '')), ''),
    NULLIF(trim(COALESCE(p_provider_transaction_id, '')), ''),
    CASE WHEN v_payment_status = 'confirmed'
      THEN v_user_id ELSE NULL END,
    CASE WHEN v_payment_status = 'confirmed'
      THEN now() ELSE NULL END,
    NULLIF(trim(COALESCE(p_reference, '')), ''),
    NULLIF(trim(COALESCE(p_notes, '')), '')
  )
  RETURNING id INTO v_payment_id;

  IF v_payment_status = 'confirmed' THEN
    v_total_confirmed := v_total_confirmed + p_amount_ugx;
  END IF;

  v_balance := GREATEST(
    v_sale.total_ugx - v_total_confirmed,
    0
  );

  v_new_status := CASE
    WHEN v_total_confirmed >= v_sale.total_ugx
      THEN 'completed'
    WHEN v_total_confirmed > 0
      THEN 'partially_paid'
    ELSE 'pending_payment'
  END;

  UPDATE public.sales
  SET
    amount_paid_ugx = v_total_confirmed,
    status = v_new_status,
    completed_at = CASE
      WHEN v_new_status = 'completed'
        THEN COALESCE(completed_at, now())
      ELSE NULL
    END,
    updated_at = now()
  WHERE id = p_sale_id;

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
    'payment_recorded',
    'sale',
    p_sale_id::text,
    jsonb_build_object(
      'payment_id', v_payment_id,
      'sale_number', v_sale.sale_number,
      'method', v_method,
      'payment_status', v_payment_status,
      'amount_ugx', p_amount_ugx,
      'total_paid_ugx', v_total_confirmed,
      'sale_total_ugx', v_sale.total_ugx,
      'balance_ugx', v_balance,
      'new_sale_status', v_new_status
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'payment_id', v_payment_id,
    'sale_id', p_sale_id,
    'sale_number', v_sale.sale_number,
    'payment_amount_ugx', p_amount_ugx,
    'payment_status', v_payment_status,
    'total_paid_ugx', v_total_confirmed,
    'sale_total_ugx', v_sale.total_ugx,
    'balance_ugx', v_balance,
    'status', v_new_status
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.record_sale_payment(
  uuid, uuid, text, bigint, text, text, text, text
) FROM PUBLIC, anon, service_role;

GRANT EXECUTE ON FUNCTION public.record_sale_payment(
  uuid, uuid, text, bigint, text, text, text, text
) TO authenticated, postgres;
