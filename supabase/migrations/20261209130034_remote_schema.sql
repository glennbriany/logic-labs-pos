SET local check_function_bodies = off;

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "service_role";

CREATE SEQUENCE "public"."stagyon_sale_number_seq" AS bigint INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1 NO CYCLE;

REVOKE ALL ON SEQUENCE "public"."stagyon_sale_number_seq" FROM "anon", "authenticated", "service_role";

CREATE TABLE "public"."audit_logs" (
  "id"            bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "shop_id"       uuid,
  "actor_user_id" uuid,
  "action"        text                     NOT NULL,
  "entity_type"   text                     NOT NULL,
  "entity_id"     text,
  "details"       jsonb                    NOT NULL DEFAULT '{}'::jsonb,
  "created_at"    timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "audit_logs_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."audit_logs"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."customers" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "full_name"  text,
  "phone"      text,
  "email"      text,
  "notes"      text,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  "shop_id"    uuid                     NOT NULL,
  "address"    text,
  "created_by" uuid,
  CONSTRAINT "customers_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."customers"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."inventory_units" (
  "id"                uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "shop_id"           uuid                     NOT NULL,
  "product_id"        uuid                     NOT NULL,
  "serial_number"     text,
  "asset_tag"         text,
  "condition"         text                     NOT NULL DEFAULT 'used'::text,
  "status"            text                     NOT NULL DEFAULT 'in_stock'::text,
  "purchase_cost_ugx" bigint,
  "received_at"       timestamp with time zone NOT NULL DEFAULT now(),
  "notes"             text,
  "created_at"        timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"        timestamp with time zone NOT NULL DEFAULT now(),
  "location_id"       uuid,
  CONSTRAINT "inventory_units_condition_check" CHECK ((condition = ANY (ARRAY['new'::text, 'used'::text, 'refurbished'::text, 'open_box'::text]))),
  CONSTRAINT "inventory_units_pkey" PRIMARY KEY (id),
  CONSTRAINT "inventory_units_purchase_cost_ugx_check" CHECK (((purchase_cost_ugx IS NULL) OR (purchase_cost_ugx >= 0))),
  CONSTRAINT "inventory_units_shop_id_asset_tag_key" UNIQUE (shop_id, asset_tag),
  CONSTRAINT "inventory_units_shop_id_serial_number_key" UNIQUE (shop_id, serial_number),
  CONSTRAINT "inventory_units_status_check"
    CHECK ((status = ANY (ARRAY['in_stock'::text, 'reserved'::text, 'sold'::text, 'returned'::text, 'under_repair'::text, 'quarantined'::text, 'written_off'::text])))
);

ALTER TABLE "public"."inventory_units"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."inventory" (
  "id"                uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "shop_id"           uuid                     NOT NULL,
  "product_id"        uuid                     NOT NULL,
  "quantity_on_hand"  integer                  NOT NULL DEFAULT 0,
  "quantity_reserved" integer                  NOT NULL DEFAULT 0,
  "reorder_level"     integer                  NOT NULL DEFAULT 0,
  "updated_at"        timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "inventory_check" CHECK ((quantity_reserved <= quantity_on_hand)),
  CONSTRAINT "inventory_pkey" PRIMARY KEY (id),
  CONSTRAINT "inventory_quantity_on_hand_check" CHECK ((quantity_on_hand >= 0)),
  CONSTRAINT "inventory_quantity_reserved_check" CHECK ((quantity_reserved >= 0)),
  CONSTRAINT "inventory_reorder_level_check" CHECK ((reorder_level >= 0)),
  CONSTRAINT "inventory_shop_id_product_id_key" UNIQUE (shop_id, product_id)
);

ALTER TABLE "public"."inventory"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."payments" (
  "id"                      uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "sale_id"                 uuid                     NOT NULL,
  "shop_id"                 uuid                     NOT NULL,
  "method"                  text                     NOT NULL,
  "status"                  text                     NOT NULL DEFAULT 'pending'::text,
  "amount_ugx"              bigint                   NOT NULL,
  "provider"                text,
  "provider_transaction_id" text,
  "received_by_user_id"     uuid,
  "received_at"             timestamp with time zone,
  "reference"               text,
  "notes"                   text,
  "created_at"              timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"              timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "payments_amount_ugx_check" CHECK ((amount_ugx > 0)),
  CONSTRAINT "payments_method_check" CHECK ((method = ANY (ARRAY['cash'::text, 'mobile_money'::text, 'bank_transfer'::text]))),
  CONSTRAINT "payments_pkey" PRIMARY KEY (id),
  CONSTRAINT "payments_provider_provider_transaction_id_key" UNIQUE (PROVIDER, provider_transaction_id),
  CONSTRAINT "payments_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'failed'::text, 'reversed'::text, 'refunded'::text])))
);

ALTER TABLE "public"."payments"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."products" (
  "id"                uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "sku"               text                     NOT NULL,
  "legacy_id"         text,
  "brand"             text                     NOT NULL,
  "model"             text                     NOT NULL,
  "title"             text                     NOT NULL,
  "category"          text                     NOT NULL,
  "cpu"               text,
  "ram"               text,
  "storage"           text,
  "screen"            text,
  "gpu"               text,
  "description"       text,
  "tags"              text[]                   NOT NULL DEFAULT '{}'::text[],
  "image_path"        text,
  "condition"         text                     NOT NULL DEFAULT 'used'::text,
  "warranty_days"     integer                  NOT NULL DEFAULT 0,
  "selling_price_ugx" bigint                   NOT NULL,
  "cost_price_ugx"    bigint,
  "is_serialized"     boolean                  NOT NULL DEFAULT true,
  "is_published"      boolean                  NOT NULL DEFAULT false,
  "is_active"         boolean                  NOT NULL DEFAULT true,
  "created_at"        timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"        timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "products_condition_check" CHECK ((condition = ANY (ARRAY['new'::text, 'used'::text, 'refurbished'::text, 'open_box'::text, 'mixed'::text]))),
  CONSTRAINT "products_cost_price_ugx_check" CHECK (((cost_price_ugx IS NULL) OR (cost_price_ugx >= 0))),
  CONSTRAINT "products_legacy_id_key" UNIQUE (legacy_id),
  CONSTRAINT "products_pkey" PRIMARY KEY (id),
  CONSTRAINT "products_selling_price_ugx_check" CHECK ((selling_price_ugx >= 0)),
  CONSTRAINT "products_sku_key" UNIQUE (sku),
  CONSTRAINT "products_warranty_days_check" CHECK ((warranty_days >= 0))
);

ALTER TABLE "public"."products"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."profiles" (
  "id"         uuid                     NOT NULL,
  "full_name"  text                     NOT NULL DEFAULT ''::text,
  "phone"      text,
  "is_active"  boolean                  NOT NULL DEFAULT true,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "profiles_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."profiles"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."receipts" (
  "id"                uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "sale_id"           uuid                     NOT NULL,
  "receipt_number"    text                     NOT NULL,
  "issued_at"         timestamp with time zone NOT NULL DEFAULT now(),
  "issued_by_user_id" uuid,
  "digital_sent_to"   text,
  "digital_sent_at"   timestamp with time zone,
  "print_count"       integer                  NOT NULL DEFAULT 0,
  "created_at"        timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "receipts_pkey" PRIMARY KEY (id),
  CONSTRAINT "receipts_print_count_check" CHECK ((print_count >= 0)),
  CONSTRAINT "receipts_receipt_number_key" UNIQUE (receipt_number),
  CONSTRAINT "receipts_sale_id_key" UNIQUE (sale_id)
);

ALTER TABLE "public"."receipts"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."repairs" (
  "id"                 uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "shop_id"            uuid                     NOT NULL,
  "inventory_unit_id"  uuid                     NOT NULL,
  "repair_number"      text                     NOT NULL,
  "status"             text                     NOT NULL DEFAULT 'open'::text,
  "issue_description"  text                     NOT NULL,
  "diagnosis"          text,
  "repair_work"        text,
  "repair_cost_ugx"    bigint                   NOT NULL DEFAULT 0,
  "technician_user_id" uuid,
  "opened_by_user_id"  uuid,
  "opened_at"          timestamp with time zone NOT NULL DEFAULT now(),
  "completed_at"       timestamp with time zone,
  "final_condition"    text,
  "notes"              text,
  "created_at"         timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"         timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "repairs_pkey" PRIMARY KEY (id),
  CONSTRAINT "repairs_repair_cost_ugx_check" CHECK ((repair_cost_ugx >= 0)),
  CONSTRAINT "repairs_repair_number_key" UNIQUE (repair_number),
  CONSTRAINT "repairs_status_check"
    CHECK ((status = ANY (ARRAY['open'::text, 'diagnosing'::text, 'in_progress'::text, 'waiting_for_parts'::text, 'completed'::text, 'cancelled'::text])))
);

ALTER TABLE "public"."repairs"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."return_items" (
  "id"                uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "return_id"         uuid                     NOT NULL,
  "product_id"        uuid                     NOT NULL,
  "inventory_unit_id" uuid,
  "quantity"          integer                  NOT NULL DEFAULT 1,
  "unit_price_ugx"    bigint                   NOT NULL,
  "refund_amount_ugx" bigint                   NOT NULL,
  "outcome"           text                     NOT NULL,
  "reason"            text,
  "created_at"        timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "return_items_outcome_check" CHECK ((outcome = ANY (ARRAY['return_to_stock'::text, 'damaged'::text, 'exchange'::text]))),
  CONSTRAINT "return_items_pkey" PRIMARY KEY (id),
  CONSTRAINT "return_items_quantity_check" CHECK ((quantity > 0)),
  CONSTRAINT "return_items_refund_amount_ugx_check" CHECK ((refund_amount_ugx >= 0)),
  CONSTRAINT "return_items_unit_price_ugx_check" CHECK ((unit_price_ugx >= 0))
);

ALTER TABLE "public"."return_items"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."returns" (
  "id"                   uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "shop_id"              uuid                     NOT NULL,
  "sale_id"              uuid                     NOT NULL,
  "return_number"        text                     NOT NULL,
  "customer_id"          uuid,
  "status"               text                     NOT NULL DEFAULT 'pending'::text,
  "refund_method"        text,
  "refund_amount_ugx"    bigint                   NOT NULL DEFAULT 0,
  "reason"               text                     NOT NULL,
  "processed_by_user_id" uuid,
  "processed_at"         timestamp with time zone,
  "notes"                text,
  "created_at"           timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"           timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "returns_pkey" PRIMARY KEY (id),
  CONSTRAINT "returns_refund_amount_ugx_check" CHECK ((refund_amount_ugx >= 0)),
  CONSTRAINT "returns_refund_method_check" CHECK (((refund_method IS NULL) OR (refund_method = ANY (ARRAY['cash'::text, 'mobile_money'::text, 'bank'::text])))),
  CONSTRAINT "returns_return_number_key" UNIQUE (return_number),
  CONSTRAINT "returns_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'completed'::text, 'cancelled'::text])))
);

ALTER TABLE "public"."returns"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."sale_items" (
  "id"                     uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "sale_id"                uuid                     NOT NULL,
  "product_id"             uuid                     NOT NULL,
  "inventory_unit_id"      uuid,
  "product_title_snapshot" text                     NOT NULL,
  "sku_snapshot"           text                     NOT NULL,
  "quantity"               integer                  NOT NULL,
  "unit_price_ugx"         bigint                   NOT NULL,
  "discount_ugx"           bigint                   NOT NULL DEFAULT 0,
  "line_total_ugx"         bigint                   NOT NULL,
  "warranty_days_snapshot" integer                  NOT NULL DEFAULT 0,
  "serial_number_snapshot" text,
  "created_at"             timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "sale_items_check1" CHECK ((line_total_ugx = ((unit_price_ugx * quantity) - discount_ugx))),
  CONSTRAINT "sale_items_check2" CHECK (((inventory_unit_id IS NULL) OR (quantity = 1))),
  CONSTRAINT "sale_items_check" CHECK ((discount_ugx <= (unit_price_ugx * quantity))),
  CONSTRAINT "sale_items_discount_ugx_check" CHECK ((discount_ugx >= 0)),
  CONSTRAINT "sale_items_line_total_ugx_check" CHECK ((line_total_ugx >= 0)),
  CONSTRAINT "sale_items_pkey" PRIMARY KEY (id),
  CONSTRAINT "sale_items_quantity_check" CHECK ((quantity > 0)),
  CONSTRAINT "sale_items_unit_price_ugx_check" CHECK ((unit_price_ugx >= 0)),
  CONSTRAINT "sale_items_warranty_days_snapshot_check" CHECK ((warranty_days_snapshot >= 0))
);

ALTER TABLE "public"."sale_items"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."sales" (
  "id"              uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "sale_number"     text                     NOT NULL,
  "shop_id"         uuid                     NOT NULL,
  "cashier_user_id" uuid,
  "customer_id"     uuid,
  "channel"         text                     NOT NULL DEFAULT 'pos'::text,
  "status"          text                     NOT NULL DEFAULT 'draft'::text,
  "subtotal_ugx"    bigint                   NOT NULL DEFAULT 0,
  "discount_ugx"    bigint                   NOT NULL DEFAULT 0,
  "tax_ugx"         bigint                   NOT NULL DEFAULT 0,
  "total_ugx"       bigint                   NOT NULL DEFAULT 0,
  "amount_paid_ugx" bigint                   NOT NULL DEFAULT 0,
  "notes"           text,
  "completed_at"    timestamp with time zone,
  "created_at"      timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"      timestamp with time zone NOT NULL DEFAULT now(),
  "tax_rate"        numeric(7,4)             NOT NULL DEFAULT 0,
  "customer_name"   text,
  "customer_phone"  text,
  CONSTRAINT "sales_amount_paid_ugx_check" CHECK ((amount_paid_ugx >= 0)),
  CONSTRAINT "sales_channel_check" CHECK ((channel = ANY (ARRAY['pos'::text, 'marketplace'::text, 'phone'::text, 'whatsapp'::text, 'other'::text]))),
  CONSTRAINT "sales_check1" CHECK ((amount_paid_ugx <= total_ugx)),
  CONSTRAINT "sales_check" CHECK ((discount_ugx <= subtotal_ugx)),
  CONSTRAINT "sales_discount_ugx_check" CHECK ((discount_ugx >= 0)),
  CONSTRAINT "sales_pkey" PRIMARY KEY (id),
  CONSTRAINT "sales_sale_number_key" UNIQUE (sale_number),
  CONSTRAINT "sales_status_check"
    CHECK
    ((status = ANY (ARRAY['draft'::text, 'pending_payment'::text, 'completed'::text, 'partially_paid'::text, 'cancelled'::text, 'refunded'::text, 'partially_refunded'::text]))),
  CONSTRAINT "sales_subtotal_ugx_check" CHECK ((subtotal_ugx >= 0)),
  CONSTRAINT "sales_tax_rate_check" CHECK (((tax_rate >= (0)::numeric) AND (tax_rate <= (100)::numeric))),
  CONSTRAINT "sales_tax_ugx_check" CHECK ((tax_ugx >= 0)),
  CONSTRAINT "sales_total_ugx_check" CHECK ((total_ugx >= 0))
);

ALTER TABLE "public"."sales"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."shop_locations" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "shop_id"    uuid                     NOT NULL,
  "name"       text                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "shop_locations_pkey" PRIMARY KEY (id),
  CONSTRAINT "shop_locations_shop_id_name_key" UNIQUE (shop_id, name)
);

ALTER TABLE "public"."shop_locations"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."shop_memberships" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "shop_id"    uuid                     NOT NULL,
  "user_id"    uuid                     NOT NULL,
  "role"       text                     NOT NULL,
  "is_active"  boolean                  NOT NULL DEFAULT true,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "shop_memberships_pkey" PRIMARY KEY (id),
  CONSTRAINT "shop_memberships_role_check"
    CHECK ((role = ANY (ARRAY['shop_admin'::text, 'salesperson'::text, 'inventory_manager'::text, 'accountant'::text, 'owner'::text, 'manager'::text, 'technician'::text]))),
  CONSTRAINT "shop_memberships_shop_id_user_id_key" UNIQUE (shop_id, user_id)
);

ALTER TABLE "public"."shop_memberships"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."shops" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "code"       text                     NOT NULL,
  "name"       text                     NOT NULL,
  "legal_name" text,
  "phone"      text,
  "email"      text,
  "address"    text,
  "city"       text                     NOT NULL DEFAULT 'Kampala'::text,
  "country"    text                     NOT NULL DEFAULT 'Uganda'::text,
  "currency"   character(3)             NOT NULL DEFAULT 'UGX'::bpchar,
  "is_active"  boolean                  NOT NULL DEFAULT true,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "shops_code_key" UNIQUE (code),
  CONSTRAINT "shops_currency_check" CHECK ((currency = 'UGX'::bpchar)),
  CONSTRAINT "shops_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."shops"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."stock_movements" (
  "id"                   uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "shop_id"              uuid                     NOT NULL,
  "product_id"           uuid                     NOT NULL,
  "inventory_unit_id"    uuid,
  "movement_type"        text                     NOT NULL,
  "quantity_delta"       integer                  NOT NULL,
  "sale_id"              uuid,
  "reference"            text,
  "reason"               text,
  "performed_by_user_id" uuid,
  "created_at"           timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "stock_movements_movement_type_check"
    CHECK
    ((movement_type = ANY (ARRAY['opening_balance'::text, 'received'::text, 'sale'::text, 'customer_return'::text, 'supplier_return'::text, 'adjustment_in'::text,
    'adjustment_out'::text, 'transfer_in'::text, 'transfer_out'::text, 'reserved'::text, 'reservation_released'::text, 'write_off'::text]))),
  CONSTRAINT "stock_movements_pkey" PRIMARY KEY (id),
  CONSTRAINT "stock_movements_quantity_delta_check" CHECK ((quantity_delta <> 0))
);

ALTER TABLE "public"."stock_movements"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."stock_transfer_items" (
  "id"                uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "transfer_id"       uuid                     NOT NULL,
  "inventory_unit_id" uuid                     NOT NULL,
  "created_at"        timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "stock_transfer_items_pkey" PRIMARY KEY (id),
  CONSTRAINT "stock_transfer_items_transfer_id_inventory_unit_id_key" UNIQUE (transfer_id, inventory_unit_id)
);

ALTER TABLE "public"."stock_transfer_items"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."stock_transfers" (
  "id"                      uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "shop_id"                 uuid                     NOT NULL,
  "source_location_id"      uuid                     NOT NULL,
  "destination_location_id" uuid                     NOT NULL,
  "requested_by_user_id"    uuid                     NOT NULL,
  "received_by_user_id"     uuid,
  "status"                  text                     NOT NULL DEFAULT 'pending'::text,
  "notes"                   text,
  "dispute_reason"          text,
  "requested_at"            timestamp with time zone NOT NULL DEFAULT now(),
  "confirmed_at"            timestamp with time zone,
  "updated_at"              timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "stock_transfers_check" CHECK ((source_location_id <> destination_location_id)),
  CONSTRAINT "stock_transfers_pkey" PRIMARY KEY (id),
  CONSTRAINT "stock_transfers_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'disputed'::text, 'cancelled'::text])))
);

ALTER TABLE "public"."stock_transfers"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON SEQUENCE "public"."audit_logs_id_seq" FROM "anon";

REVOKE ALL ON SEQUENCE "public"."audit_logs_id_seq" FROM "authenticated";

REVOKE ALL ON SEQUENCE "public"."audit_logs_id_seq" FROM "service_role";

CREATE OR REPLACE FUNCTION public.adjust_serialized_stock_status (
  p_shop_id           uuid,
  p_inventory_unit_id uuid,
  p_new_status        text,
  p_reason            text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
    v_user_id uuid;
    v_old_status text;
    v_product_id uuid;
    v_serial_number text;
    v_quantity integer;
    v_movement_type text;
    v_quantity_delta integer := 0;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'You must be logged in.';
    END IF;

    IF NOT public.has_shop_role(
        p_shop_id,
        ARRAY['shop_admin', 'inventory_manager']::text[]
    ) THEN
        RAISE EXCEPTION 'You do not have permission to adjust stock.';
    END IF;

    IF p_reason IS NULL OR length(trim(p_reason)) < 3 THEN
        RAISE EXCEPTION 'Please provide a reason of at least 3 characters.';
    END IF;

    IF p_new_status NOT IN (
        'in_stock',
        'quarantined',
        'under_repair',
        'written_off'
    ) THEN
        RAISE EXCEPTION 'Invalid stock status.';
    END IF;

    SELECT
        iu.status,
        iu.product_id,
        iu.serial_number
    INTO
        v_old_status,
        v_product_id,
        v_serial_number
    FROM public.inventory_units iu
    WHERE iu.id = p_inventory_unit_id
      AND iu.shop_id = p_shop_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Stock unit not found in this shop.';
    END IF;

    IF v_old_status = 'sold' THEN
        RAISE EXCEPTION 'Sold laptops must be handled through the sales workflow.';
    END IF;

    IF v_old_status = 'reserved' THEN
        RAISE EXCEPTION 'Release the reservation before adjusting this laptop.';
    END IF;

    IF v_old_status = 'written_off'
       AND p_new_status <> 'in_stock' THEN
        RAISE EXCEPTION 'A written-off laptop can only return through an approved stock restoration.';
    END IF;

    IF v_old_status = p_new_status THEN
        RAISE EXCEPTION 'The laptop already has this status.';
    END IF;

    IF v_old_status NOT IN (
        'in_stock',
        'quarantined',
        'under_repair',
        'returned',
        'written_off'
    ) THEN
        RAISE EXCEPTION 'This status transition is not permitted.';
    END IF;

    IF p_new_status = 'written_off' THEN
        v_movement_type := 'write_off';
        v_quantity_delta := -1;
    ELSIF v_old_status = 'written_off'
       AND p_new_status = 'in_stock' THEN
        v_movement_type := 'adjustment_in';
        v_quantity_delta := 1;
    END IF;

    IF v_quantity_delta <> 0 THEN
        SELECT i.quantity_on_hand
        INTO v_quantity
        FROM public.inventory i
        WHERE i.shop_id = p_shop_id
          AND i.product_id = v_product_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Inventory record not found.';
        END IF;

        IF v_quantity + v_quantity_delta < 0 THEN
            RAISE EXCEPTION 'Insufficient stock quantity for this adjustment.';
        END IF;

        UPDATE public.inventory
        SET quantity_on_hand = quantity_on_hand + v_quantity_delta
        WHERE shop_id = p_shop_id
          AND product_id = v_product_id;

        INSERT INTO public.stock_movements (
            shop_id,
            product_id,
            inventory_unit_id,
            movement_type,
            quantity_delta,
            reason,
            performed_by_user_id
        )
        VALUES (
            p_shop_id,
            v_product_id,
            p_inventory_unit_id,
            v_movement_type,
            v_quantity_delta,
            trim(p_reason),
            v_user_id
        );
    END IF;

    UPDATE public.inventory_units
    SET status = p_new_status
    WHERE id = p_inventory_unit_id
      AND shop_id = p_shop_id;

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
        'stock_status_changed',
        'inventory_unit',
        p_inventory_unit_id::text,
        jsonb_build_object(
            'serial_number', v_serial_number,
            'previous_status', v_old_status,
            'new_status', p_new_status,
            'reason', trim(p_reason),
            'quantity_delta', v_quantity_delta
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'serial_number', v_serial_number,
        'previous_status', v_old_status,
        'new_status', p_new_status,
        'quantity_delta', v_quantity_delta
    );
END;
$function$;

REVOKE ALL ON FUNCTION "public"."adjust_serialized_stock_status"(uuid, uuid, text, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.cancel_stock_transfer (
  p_transfer_id uuid,
  p_reason      text DEFAULT NULL::text
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_transfer public.stock_transfers%ROWTYPE;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'You must be logged in.';
    END IF;

    SELECT *
    INTO v_transfer
    FROM public.stock_transfers
    WHERE id = p_transfer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transfer not found.';
    END IF;

    IF v_transfer.status <> 'pending' THEN
        RAISE EXCEPTION 'Only pending transfers can be cancelled.';
    END IF;

    IF NOT public.is_shop_member(v_transfer.shop_id) THEN
        RAISE EXCEPTION 'You are not an active member of this shop.';
    END IF;

    IF v_transfer.requested_by_user_id <> v_user_id
       AND NOT public.has_shop_role(
           v_transfer.shop_id,
           ARRAY['owner', 'shop_admin', 'manager']
       ) THEN
        RAISE EXCEPTION 'Only the sender, Owner or Manager can cancel this transfer.';
    END IF;

    UPDATE public.stock_transfers
    SET status = 'cancelled',
        updated_at = now(),
        notes = concat_ws(
            E'\n',
            NULLIF(notes, ''),
            CASE
                WHEN NULLIF(trim(p_reason), '') IS NOT NULL
                THEN 'Cancellation reason: ' || trim(p_reason)
                ELSE NULL
            END
        )
    WHERE id = p_transfer_id;

    INSERT INTO public.audit_logs (
        shop_id,
        actor_user_id,
        action,
        entity_type,
        entity_id,
        details
    )
    VALUES (
        v_transfer.shop_id,
        v_user_id,
        'stock_transfer_cancelled',
        'stock_transfer',
        p_transfer_id::text,
        jsonb_build_object(
            'reason', NULLIF(trim(p_reason), ''),
            'original_sender', v_transfer.requested_by_user_id
        )
    );
END;
$function$;

REVOKE ALL ON FUNCTION "public"."cancel_stock_transfer"(uuid, text) FROM "anon", "service_role";

CREATE OR REPLACE FUNCTION public.checkout_stagyon_sale (
  p_items              jsonb,
  p_payment_method     text,
  p_payment_amount_ugx bigint,
  p_tax_rate           numeric,
  p_discount_ugx       bigint  DEFAULT 0,
  p_customer_id        uuid    DEFAULT NULL::uuid,
  p_notes              text    DEFAULT NULL::text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
    v_user_id uuid;
    v_shop_id uuid;
    v_sale_id uuid;
    v_sale_number text;
    v_item jsonb;
    v_product record;
    v_unit record;
    v_inventory record;

    v_quantity integer;
    v_unit_price bigint;
    v_line_discount bigint;
    v_line_total bigint;
    v_subtotal bigint := 0;
    v_tax bigint := 0;
    v_total bigint := 0;
    v_confirmed_payment bigint := 0;
    v_sale_status text;
    v_payment_status text;
    v_inventory_unit_id uuid;
    v_serial_number text;
    v_item_count integer := 0;
    v_today_prefix text;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'You must be signed in.';
    END IF;

    IF jsonb_typeof(p_items) <> 'array'
       OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Your cart is empty.';
    END IF;

    IF p_payment_method NOT IN (
        'cash',
        'mobile_money',
        'bank_transfer'
    ) THEN
        RAISE EXCEPTION 'Invalid payment method.';
    END IF;

    IF p_payment_amount_ugx IS NULL
       OR p_payment_amount_ugx <= 0 THEN
        RAISE EXCEPTION 'Enter a valid payment amount.';
    END IF;

    IF p_tax_rate IS NULL OR p_tax_rate < 0 OR p_tax_rate > 100 THEN
        RAISE EXCEPTION 'Tax rate must be between 0 and 100.';
    END IF;

    IF p_discount_ugx IS NULL OR p_discount_ugx < 0 THEN
        RAISE EXCEPTION 'Invalid sale discount.';
    END IF;

    SELECT id
    INTO v_shop_id
    FROM public.shops
    WHERE code = 'STAGYON'
      AND is_active = true
    LIMIT 1;

    IF v_shop_id IS NULL THEN
        RAISE EXCEPTION 'The Stagyon shop was not found or is inactive.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.shop_memberships sm
        WHERE sm.shop_id = v_shop_id
          AND sm.user_id = v_user_id
          AND sm.is_active = true
          AND sm.role IN ('shop_admin', 'owner', 'accountant')
    ) THEN
        RAISE EXCEPTION 'You do not have permission to process sales.';
    END IF;

    -- Validate and calculate every cart line.
    FOR v_item IN
        SELECT value FROM jsonb_array_elements(p_items)
    LOOP
        v_item_count := v_item_count + 1;

        IF COALESCE(v_item->>'product_id', '') = '' THEN
            RAISE EXCEPTION 'A cart item is missing its product ID.';
        END IF;

        v_quantity := (v_item->>'quantity')::integer;
        v_unit_price := (v_item->>'unit_price_ugx')::bigint;
        v_line_discount := COALESCE(
            (v_item->>'discount_ugx')::bigint,
            0
        );

        IF v_quantity <= 0 OR v_unit_price < 0 OR v_line_discount < 0 THEN
            RAISE EXCEPTION 'Invalid quantity, price or discount.';
        END IF;

        IF v_line_discount > v_unit_price * v_quantity THEN
            RAISE EXCEPTION 'A line discount exceeds its line value.';
        END IF;

        SELECT id, title, sku, warranty_days, is_serialized, is_active
        INTO v_product
        FROM public.products
        WHERE id = (v_item->>'product_id')::uuid
        FOR SHARE;

        IF NOT FOUND OR v_product.is_active IS NOT TRUE THEN
            RAISE EXCEPTION 'A product in your cart is unavailable.';
        END IF;

        IF v_product.is_serialized THEN
            IF v_quantity <> 1 THEN
                RAISE EXCEPTION
                    'Serialized products must be added one serial number at a time.';
            END IF;

            IF COALESCE(v_item->>'inventory_unit_id', '') = '' THEN
                RAISE EXCEPTION
                    'Select a serial number for each serialized product.';
            END IF;

            v_inventory_unit_id :=
                (v_item->>'inventory_unit_id')::uuid;

            SELECT id, serial_number, status
            INTO v_unit
            FROM public.inventory_units
            WHERE id = v_inventory_unit_id
              AND shop_id = v_shop_id
              AND product_id = v_product.id
            FOR UPDATE;

            IF NOT FOUND OR v_unit.status <> 'in_stock' THEN
                RAISE EXCEPTION
                    'A selected serial number is no longer available.';
            END IF;
        ELSE
            IF COALESCE(v_item->>'inventory_unit_id', '') <> '' THEN
                RAISE EXCEPTION
                    'Quantity-based products must not include a serial number.';
            END IF;

            SELECT quantity_on_hand, quantity_reserved
            INTO v_inventory
            FROM public.inventory
            WHERE shop_id = v_shop_id
              AND product_id = v_product.id
            FOR UPDATE;

            IF NOT FOUND THEN
                RAISE EXCEPTION
                    'No inventory record exists for a cart product.';
            END IF;

            IF v_inventory.quantity_on_hand
               - v_inventory.quantity_reserved < v_quantity THEN
                RAISE EXCEPTION
                    'Insufficient stock for %.',
                    v_product.title;
            END IF;
        END IF;

        v_line_total :=
            (v_unit_price * v_quantity) - v_line_discount;

        v_subtotal := v_subtotal + v_line_total;
    END LOOP;

    IF p_discount_ugx > v_subtotal THEN
        RAISE EXCEPTION 'Sale discount exceeds the subtotal.';
    END IF;

    v_tax := ROUND(
        ((v_subtotal - p_discount_ugx) * p_tax_rate) / 100
    );

    v_total := v_subtotal - p_discount_ugx + v_tax;

    IF p_payment_amount_ugx > v_total THEN
        RAISE EXCEPTION 'Payment amount exceeds the sale total.';
    END IF;

    IF p_payment_method = 'cash' THEN
        v_confirmed_payment := p_payment_amount_ugx;
        v_payment_status := 'confirmed';
    ELSE
        v_confirmed_payment := 0;
        v_payment_status := 'pending';
    END IF;

    IF v_confirmed_payment >= v_total THEN
        v_sale_status := 'completed';
    ELSIF v_confirmed_payment > 0 THEN
        v_sale_status := 'partially_paid';
    ELSE
        v_sale_status := 'pending_payment';
    END IF;

    v_today_prefix := TO_CHAR(CURRENT_DATE, 'YYYYMMDD');

    v_sale_number :=
        'STG-' || v_today_prefix || '-' ||
        LPAD(
            NEXTVAL('public.stagyon_sale_number_seq')::text,
            6,
            '0'
        );

    INSERT INTO public.sales (
        sale_number,
        shop_id,
        cashier_user_id,
        customer_id,
        channel,
        status,
        subtotal_ugx,
        discount_ugx,
        tax_rate,
        tax_ugx,
        total_ugx,
        amount_paid_ugx,
        notes
    )
    VALUES (
        v_sale_number,
        v_shop_id,
        v_user_id,
        p_customer_id,
        'pos',
        v_sale_status,
        v_subtotal,
        p_discount_ugx,
        p_tax_rate,
        v_tax,
        v_total,
        v_confirmed_payment,
        p_notes
    )
    RETURNING id INTO v_sale_id;

    -- Save sale lines and deduct stock.
    FOR v_item IN
        SELECT value FROM jsonb_array_elements(p_items)
    LOOP
        v_quantity := (v_item->>'quantity')::integer;
        v_unit_price := (v_item->>'unit_price_ugx')::bigint;
        v_line_discount := COALESCE(
            (v_item->>'discount_ugx')::bigint,
            0
        );

        SELECT id, title, sku, warranty_days, is_serialized
        INTO v_product
        FROM public.products
        WHERE id = (v_item->>'product_id')::uuid;

        v_line_total :=
            (v_unit_price * v_quantity) - v_line_discount;

        v_inventory_unit_id := NULL;
        v_serial_number := NULL;

        IF v_product.is_serialized THEN
            v_inventory_unit_id :=
                (v_item->>'inventory_unit_id')::uuid;

            SELECT serial_number
            INTO v_serial_number
            FROM public.inventory_units
            WHERE id = v_inventory_unit_id
              AND shop_id = v_shop_id
            FOR UPDATE;

            UPDATE public.inventory_units
            SET status = 'sold',
                updated_at = now()
            WHERE id = v_inventory_unit_id
              AND status = 'in_stock';

            IF NOT FOUND THEN
                RAISE EXCEPTION
                    'A selected laptop serial number is no longer available.';
            END IF;

            INSERT INTO public.stock_movements (
                shop_id,
                product_id,
                inventory_unit_id,
                movement_type,
                quantity_delta,
                sale_id,
                reference,
                reason,
                performed_by_user_id
            )
            VALUES (
                v_shop_id,
                v_product.id,
                v_inventory_unit_id,
                'sale',
                -1,
                v_sale_id,
                v_sale_number,
                'POS sale',
                v_user_id
            );
        ELSE
            UPDATE public.inventory
            SET quantity_on_hand = quantity_on_hand - v_quantity,
                updated_at = now()
            WHERE shop_id = v_shop_id
              AND product_id = v_product.id
              AND quantity_on_hand - quantity_reserved >= v_quantity;

            IF NOT FOUND THEN
                RAISE EXCEPTION
                    'Insufficient stock for %.',
                    v_product.title;
            END IF;

            INSERT INTO public.stock_movements (
                shop_id,
                product_id,
                movement_type,
                quantity_delta,
                sale_id,
                reference,
                reason,
                performed_by_user_id
            )
            VALUES (
                v_shop_id,
                v_product.id,
                'sale',
                -v_quantity,
                v_sale_id,
                v_sale_number,
                'POS sale',
                v_user_id
            );
        END IF;

        INSERT INTO public.sale_items (
            sale_id,
            product_id,
            inventory_unit_id,
            product_title_snapshot,
            sku_snapshot,
            quantity,
            unit_price_ugx,
            discount_ugx,
            line_total_ugx,
            warranty_days_snapshot,
            serial_number_snapshot
        )
        VALUES (
            v_sale_id,
            v_product.id,
            v_inventory_unit_id,
            v_product.title,
            COALESCE(v_product.sku, v_product.id::text),
            v_quantity,
            v_unit_price,
            v_line_discount,
            v_line_total,
            COALESCE(v_product.warranty_days, 0),
            v_serial_number
        );
    END LOOP;

    INSERT INTO public.payments (
        sale_id,
        shop_id,
        method,
        status,
        amount_ugx,
        received_by_user_id,
        received_at,
        reference,
        notes
    )
    VALUES (
        v_sale_id,
        v_shop_id,
        p_payment_method,
        v_payment_status,
        p_payment_amount_ugx,
        CASE
            WHEN v_payment_status = 'confirmed' THEN v_user_id
            ELSE NULL
        END,
        CASE
            WHEN v_payment_status = 'confirmed' THEN now()
            ELSE NULL
        END,
        NULL,
        p_notes
    );

    INSERT INTO public.audit_logs (
        shop_id,
        actor_user_id,
        action,
        entity_type,
        entity_id,
        details
    )
    VALUES (
        v_shop_id,
        v_user_id,
        'sale_created',
        'sale',
        v_sale_id::text,
        jsonb_build_object(
            'sale_number', v_sale_number,
            'sale_status', v_sale_status,
            'subtotal_ugx', v_subtotal,
            'discount_ugx', p_discount_ugx,
            'tax_ugx', v_tax,
            'total_ugx', v_total,
            'payment_method', p_payment_method,
            'payment_status', v_payment_status,
            'payment_amount_ugx', p_payment_amount_ugx,
            'item_count', v_item_count
        )
    );

    INSERT INTO public.audit_logs (
        shop_id,
        actor_user_id,
        action,
        entity_type,
        entity_id,
        details
    )
    VALUES (
        v_shop_id,
        v_user_id,
        'sale_created',
        'sale',
        v_sale_id::text,
        jsonb_build_object(
            'sale_number', v_sale_number,
            'sale_status', v_sale_status,
            'subtotal_ugx', v_subtotal,
            'discount_ugx', p_discount_ugx,
            'tax_ugx', v_tax,
            'total_ugx', v_total,
            'payment_method', p_payment_method,
            'payment_status', v_payment_status,
            'payment_amount_ugx', p_payment_amount_ugx,
            'item_count', v_item_count
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'sale_id', v_sale_id,
        'sale_number', v_sale_number,
        'subtotal_ugx', v_subtotal,
        'discount_ugx', p_discount_ugx,
        'tax_rate', p_tax_rate,
        'tax_ugx', v_tax,
        'total_ugx', v_total,
        'payment_amount_ugx', p_payment_amount_ugx,
        'payment_method', p_payment_method,
        'payment_status', v_payment_status,
        'sale_status', v_sale_status
    );
END;
$function$;

REVOKE ALL ON FUNCTION "public"."checkout_stagyon_sale"(jsonb, text, bigint, numeric, bigint, uuid, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.checkout_stagyon_sale (
  p_items              jsonb,
  p_payment_method     text,
  p_payment_amount_ugx bigint,
  p_tax_rate           numeric,
  p_discount_ugx       bigint,
  p_customer_id        uuid,
  p_notes              text,
  p_customer_name      text,
  p_customer_phone     text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
    v_result jsonb;
    v_sale_id uuid;
BEGIN
    v_result := public.checkout_stagyon_sale(
        p_items,
        p_payment_method,
        p_payment_amount_ugx,
        p_tax_rate,
        p_discount_ugx,
        p_customer_id,
        p_notes
    );

    IF COALESCE((v_result->>'success')::boolean, false) IS NOT TRUE THEN
        RAISE EXCEPTION 'Checkout failed.';
    END IF;

    v_sale_id := (v_result->>'sale_id')::uuid;

    UPDATE public.sales
    SET
        customer_name = NULLIF(TRIM(p_customer_name), ''),
        customer_phone = NULLIF(TRIM(p_customer_phone), '')
    WHERE id = v_sale_id;

    RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."checkout_stagyon_sale"(jsonb, text, bigint, numeric, bigint, uuid, text, text, text) FROM "anon", "service_role";

CREATE OR REPLACE FUNCTION public.complete_repair (
  p_shop_id         uuid,
  p_repair_id       uuid,
  p_repair_cost_ugx bigint,
  p_final_condition text,
  p_repair_work     text,
  p_final_status    text,
  p_notes           text   DEFAULT NULL::text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare
  v_user_id uuid := auth.uid();
  v_repair public.repairs%rowtype;
  v_unit public.inventory_units%rowtype;
begin
  if v_user_id is null then
    raise exception 'You must be logged in.';
  end if;

  if not public.has_shop_role(
    p_shop_id,
    array['owner', 'shop_admin', 'manager', 'technician']
  ) then
    raise exception 'You do not have permission to complete repairs.';
  end if;

  if p_repair_cost_ugx < 0 then
    raise exception 'Repair cost cannot be negative.';
  end if;

  if coalesce(trim(p_final_condition), '') = '' then
    raise exception 'Final condition is required.';
  end if;

  if coalesce(trim(p_repair_work), '') = '' then
    raise exception 'Describe the repair work completed.';
  end if;

  if p_final_status not in ('available', 'damaged', 'retired') then
    raise exception 'Invalid final laptop status.';
  end if;

  select *
  into v_repair
  from public.repairs
  where id = p_repair_id
    and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'Repair record was not found.';
  end if;

  if v_repair.status in ('completed', 'cancelled') then
    raise exception 'This repair is already closed.';
  end if;

  select *
  into v_unit
  from public.inventory_units
  where id = v_repair.inventory_unit_id
  for update;

  if not found then
    raise exception 'Laptop inventory record was not found.';
  end if;

  update public.repairs
  set
    status = 'completed',
    repair_cost_ugx = p_repair_cost_ugx,
    final_condition = trim(p_final_condition),
    repair_work = trim(p_repair_work),
    notes = coalesce(
      nullif(trim(coalesce(p_notes, '')), ''),
      notes
    ),
    completed_at = now(),
    updated_at = now()
  where id = p_repair_id;

  update public.inventory_units
  set
    status = p_final_status,
    condition = trim(p_final_condition),
    updated_at = now()
  where id = v_unit.id;

  insert into public.stock_movements (
    shop_id,
    product_id,
    inventory_unit_id,
    movement_type,
    quantity_delta,
    reference,
    reason,
    performed_by_user_id
  )
  values (
    p_shop_id,
    v_unit.product_id,
    v_unit.id,
    'repair_completed',
    0,
    v_repair.repair_number,
    trim(p_repair_work),
    v_user_id
  );

  insert into public.audit_logs (
    shop_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    details
  )
  values (
    p_shop_id,
    v_user_id,
    'repair_completed',
    'inventory_unit',
    v_unit.id::text,
    jsonb_build_object(
      'repair_id', p_repair_id,
      'repair_number', v_repair.repair_number,
      'serial_number', v_unit.serial_number,
      'previous_laptop_status', v_unit.status,
      'new_laptop_status', p_final_status,
      'final_condition', trim(p_final_condition),
      'repair_cost_ugx', p_repair_cost_ugx,
      'repair_work', trim(p_repair_work)
    )
  );

  return jsonb_build_object(
    'success', true,
    'repair_id', p_repair_id,
    'repair_number', v_repair.repair_number,
    'inventory_unit_id', v_unit.id,
    'serial_number', v_unit.serial_number,
    'repair_status', 'completed',
    'laptop_status', p_final_status
  );
end;
$function$;

REVOKE ALL ON FUNCTION "public"."complete_repair"(uuid, uuid, bigint, text, text, text, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.confirm_stock_transfer (
  p_transfer_id uuid
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_transfer public.stock_transfers%ROWTYPE;
    v_source_name text;
    v_destination_name text;
    v_item_count integer;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'You must be logged in.';
    END IF;

    SELECT *
    INTO v_transfer
    FROM public.stock_transfers
    WHERE id = p_transfer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transfer not found.';
    END IF;

    IF v_transfer.status <> 'pending' THEN
        RAISE EXCEPTION 'Only pending transfers can be confirmed.';
    END IF;

    IF v_transfer.requested_by_user_id = v_user_id THEN
        RAISE EXCEPTION 'You cannot confirm your own transfer.';
    END IF;

    SELECT name INTO v_source_name
    FROM public.shop_locations
    WHERE id = v_transfer.source_location_id
      AND shop_id = v_transfer.shop_id;

    SELECT name INTO v_destination_name
    FROM public.shop_locations
    WHERE id = v_transfer.destination_location_id
      AND shop_id = v_transfer.shop_id;

    IF v_source_name IS NULL OR v_destination_name IS NULL THEN
        RAISE EXCEPTION 'Transfer location is invalid.';
    END IF;

    IF v_destination_name = 'Front Store' THEN
        IF NOT (
            public.has_shop_role(
                v_transfer.shop_id,
                ARRAY['owner', 'shop_admin', 'accountant', 'inventory_manager']
            )
        ) THEN
            RAISE EXCEPTION 'You are not authorised to receive stock at Front Store.';
        END IF;
    ELSIF v_destination_name = 'Workshop' THEN
        IF NOT (
            public.has_shop_role(
                v_transfer.shop_id,
                ARRAY['owner', 'shop_admin', 'technician']
            )
        ) THEN
            RAISE EXCEPTION 'You are not authorised to receive stock at Workshop.';
        END IF;
    ELSE
        RAISE EXCEPTION 'Unsupported destination location.';
    END IF;

    SELECT count(*) INTO v_item_count
    FROM public.stock_transfer_items
    WHERE transfer_id = p_transfer_id;

    IF v_item_count = 0 THEN
        RAISE EXCEPTION 'This transfer has no laptops.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.stock_transfer_items i
        JOIN public.inventory_units u
          ON u.id = i.inventory_unit_id
        WHERE i.transfer_id = p_transfer_id
          AND (
              u.shop_id <> v_transfer.shop_id
              OR u.location_id <> v_transfer.source_location_id
              OR u.status <> 'in_stock'
          )
    ) THEN
        RAISE EXCEPTION 'One or more laptops are no longer available at the source location.';
    END IF;

    -- Move laptops only after receiver confirmation.
    UPDATE public.inventory_units u
    SET location_id = v_transfer.destination_location_id,
        updated_at = now()
    FROM public.stock_transfer_items i
    WHERE i.transfer_id = p_transfer_id
      AND i.inventory_unit_id = u.id;

    -- Record stock leaving the source location.
    INSERT INTO public.stock_movements (
        shop_id,
        product_id,
        inventory_unit_id,
        movement_type,
        quantity_delta,
        reference,
        reason,
        performed_by_user_id
    )
    SELECT
        u.shop_id,
        u.product_id,
        u.id,
        'transfer_out',
        -1,
        p_transfer_id::text,
        'Transfer to ' || v_destination_name,
        v_user_id
    FROM public.stock_transfer_items i
    JOIN public.inventory_units u
      ON u.id = i.inventory_unit_id
    WHERE i.transfer_id = p_transfer_id;

    -- Record stock entering the destination location.
    INSERT INTO public.stock_movements (
        shop_id,
        product_id,
        inventory_unit_id,
        movement_type,
        quantity_delta,
        reference,
        reason,
        performed_by_user_id
    )
    SELECT
        u.shop_id,
        u.product_id,
        u.id,
        'transfer_in',
        1,
        p_transfer_id::text,
        'Transfer from ' || v_source_name,
        v_user_id
    FROM public.stock_transfer_items i
    JOIN public.inventory_units u
      ON u.id = i.inventory_unit_id
    WHERE i.transfer_id = p_transfer_id;

    UPDATE public.stock_transfers
    SET status = 'confirmed',
        received_by_user_id = v_user_id,
        confirmed_at = now(),
        updated_at = now()
    WHERE id = p_transfer_id;

    INSERT INTO public.audit_logs (
        shop_id,
        actor_user_id,
        action,
        entity_type,
        entity_id,
        details
    )
    VALUES (
        v_transfer.shop_id,
        v_user_id,
        'stock_transfer_confirmed',
        'stock_transfer',
        p_transfer_id::text,
        jsonb_build_object(
            'source_location', v_source_name,
            'destination_location', v_destination_name,
            'laptop_count', v_item_count
        )
    );
END;
$function$;

REVOKE ALL ON FUNCTION "public"."confirm_stock_transfer"(uuid) FROM "anon", "service_role";

CREATE OR REPLACE FUNCTION public.correct_sale_payment (
  p_shop_id        uuid,
  p_payment_id     uuid,
  p_new_amount_ugx bigint,
  p_reason         text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare
  v_user_id uuid := auth.uid();
  v_payment public.payments%rowtype;
  v_sale public.sales%rowtype;
  v_old_amount bigint;
  v_total_paid bigint;
  v_balance bigint;
  v_new_status text;
begin
  if v_user_id is null then
    raise exception 'You must be logged in.';
  end if;

  if not public.has_shop_role(
    p_shop_id,
    array['owner', 'shop_admin', 'manager', 'accountant']
  ) then
    raise exception 'You do not have permission to correct payments.';
  end if;

  if p_new_amount_ugx <= 0 then
    raise exception 'Corrected amount must be greater than zero.';
  end if;

  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'Enter a reason for the correction.';
  end if;

  select *
  into v_payment
  from public.payments
  where id = p_payment_id
    and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'Payment was not found.';
  end if;

  if v_payment.status <> 'confirmed' then
    raise exception 'Only confirmed payments can be corrected.';
  end if;

  select *
  into v_sale
  from public.sales
  where id = v_payment.sale_id
    and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'The related sale was not found.';
  end if;

  v_old_amount := v_payment.amount_ugx;

  update public.payments
  set
    amount_ugx = p_new_amount_ugx,
    notes = concat(
      coalesce(notes, ''),
      case
        when notes is null or notes = '' then ''
        else ' | '
      end,
      'CORRECTED: ',
      trim(p_reason)
    ),
    updated_at = now()
  where id = p_payment_id;

  select coalesce(sum(amount_ugx), 0)
  into v_total_paid
  from public.payments
  where sale_id = v_payment.sale_id
    and status = 'confirmed';

  v_balance := greatest(v_sale.total_ugx - v_total_paid, 0);

  if v_total_paid >= v_sale.total_ugx then
    v_new_status := 'completed';
  elsif v_total_paid > 0 then
    v_new_status := 'partially_paid';
  else
    v_new_status := 'pending';
  end if;

  update public.sales
  set
    amount_paid_ugx = v_total_paid,
    status = v_new_status,
    completed_at = case
      when v_new_status = 'completed'
        then coalesce(completed_at, now())
      else null
    end,
    updated_at = now()
  where id = v_payment.sale_id;

  insert into public.audit_logs (
    shop_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    details
  )
  values (
    p_shop_id,
    v_user_id,
    'payment_corrected',
    'payment',
    p_payment_id::text,
    jsonb_build_object(
      'sale_id', v_payment.sale_id,
      'sale_number', v_sale.sale_number,
      'old_amount_ugx', v_old_amount,
      'new_amount_ugx', p_new_amount_ugx,
      'difference_ugx', p_new_amount_ugx - v_old_amount,
      'reason', trim(p_reason),
      'total_paid_ugx', v_total_paid,
      'sale_total_ugx', v_sale.total_ugx,
      'balance_ugx', v_balance,
      'new_sale_status', v_new_status
    )
  );

  return jsonb_build_object(
    'success', true,
    'payment_id', p_payment_id,
    'sale_id', v_payment.sale_id,
    'sale_number', v_sale.sale_number,
    'old_amount_ugx', v_old_amount,
    'new_amount_ugx', p_new_amount_ugx,
    'total_paid_ugx', v_total_paid,
    'sale_total_ugx', v_sale.total_ugx,
    'balance_ugx', v_balance,
    'status', v_new_status
  );
end;
$function$;

REVOKE ALL ON FUNCTION "public"."correct_sale_payment"(uuid, uuid, bigint, text) FROM "anon", "service_role";

CREATE OR REPLACE FUNCTION public.deduct_quantity_stock (
  p_shop_id    uuid,
  p_product_id uuid,
  p_quantity   integer,
  p_reason     text,
  p_reference  text    DEFAULT NULL::text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_inventory public.inventory%ROWTYPE;
  v_user_id uuid;
  v_new_balance integer;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in.';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Enter a valid quantity.';
  END IF;

  IF length(trim(coalesce(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Enter a reason for the deduction.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.shop_memberships sm
    WHERE sm.shop_id = p_shop_id
      AND sm.user_id = v_user_id
      AND sm.is_active = true
      AND sm.role IN ('shop_admin', 'inventory_manager', 'owner', 'accountant')
  ) THEN
    RAISE EXCEPTION 'You do not have permission to adjust stock.';
  END IF;

  SELECT *
  INTO v_inventory
  FROM public.inventory
  WHERE shop_id = p_shop_id
    AND product_id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No inventory record exists for this product.';
  END IF;

  IF v_inventory.quantity_on_hand - v_inventory.quantity_reserved < p_quantity THEN
    RAISE EXCEPTION
      'Insufficient available stock. Available quantity: %.',
      GREATEST(
        0,
        v_inventory.quantity_on_hand - v_inventory.quantity_reserved
      );
  END IF;

  v_new_balance := v_inventory.quantity_on_hand - p_quantity;

  UPDATE public.inventory
  SET
    quantity_on_hand = v_new_balance,
    updated_at = now()
  WHERE id = v_inventory.id;

  INSERT INTO public.stock_movements (
    shop_id,
    product_id,
    movement_type,
    quantity_delta,
    reference,
    reason,
    performed_by_user_id
  )
  VALUES (
    p_shop_id,
    p_product_id,
    'adjustment_out',
    -p_quantity,
    NULLIF(trim(p_reference), ''),
    trim(p_reason),
    v_user_id
  );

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
      'quantity_stock_deducted',
      'inventory',
      v_inventory.id::text,
      jsonb_build_object(
        'product_id', p_product_id,
        'quantity_deducted', p_quantity,
        'previous_quantity', v_inventory.quantity_on_hand,
        'new_quantity', v_new_balance,
        'reason', trim(p_reason),
        'reference', NULLIF(trim(p_reference), '')
      )
    );

  RETURN jsonb_build_object(
    'success', true,
    'quantity_deducted', p_quantity,
    'quantity_on_hand', v_new_balance
  );
END;
$function$;

REVOKE ALL ON FUNCTION "public"."deduct_quantity_stock"(uuid, uuid, integer, text, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.dispute_stock_transfer (
  p_transfer_id    uuid,
  p_dispute_reason text
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_transfer public.stock_transfers%ROWTYPE;
    v_destination_name text;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'You must be logged in.';
    END IF;

    IF p_dispute_reason IS NULL
       OR length(trim(p_dispute_reason)) < 5 THEN
        RAISE EXCEPTION 'Enter a clear reason for the dispute.';
    END IF;

    SELECT *
    INTO v_transfer
    FROM public.stock_transfers
    WHERE id = p_transfer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transfer not found.';
    END IF;

    IF v_transfer.status <> 'pending' THEN
        RAISE EXCEPTION 'Only pending transfers can be disputed.';
    END IF;

    IF v_transfer.requested_by_user_id = v_user_id THEN
        RAISE EXCEPTION 'The sender cannot dispute their own transfer.';
    END IF;

    SELECT name INTO v_destination_name
    FROM public.shop_locations
    WHERE id = v_transfer.destination_location_id
      AND shop_id = v_transfer.shop_id;

    IF v_destination_name = 'Front Store' THEN
        IF NOT public.has_shop_role(
            v_transfer.shop_id,
            ARRAY['owner', 'shop_admin', 'accountant', 'inventory_manager']
        ) THEN
            RAISE EXCEPTION 'You are not authorised to dispute this transfer.';
        END IF;
    ELSIF v_destination_name = 'Workshop' THEN
        IF NOT public.has_shop_role(
            v_transfer.shop_id,
            ARRAY['owner', 'shop_admin', 'technician']
        ) THEN
            RAISE EXCEPTION 'You are not authorised to dispute this transfer.';
        END IF;
    ELSE
        RAISE EXCEPTION 'Unsupported destination location.';
    END IF;

    UPDATE public.stock_transfers
    SET status = 'disputed',
        received_by_user_id = v_user_id,
        dispute_reason = trim(p_dispute_reason),
        updated_at = now()
    WHERE id = p_transfer_id;

    INSERT INTO public.audit_logs (
        shop_id,
        actor_user_id,
        action,
        entity_type,
        entity_id,
        details
    )
    VALUES (
        v_transfer.shop_id,
        v_user_id,
        'stock_transfer_disputed',
        'stock_transfer',
        p_transfer_id::text,
        jsonb_build_object(
            'reason', trim(p_dispute_reason),
            'destination_location', v_destination_name
        )
    );
END;
$function$;

REVOKE ALL ON FUNCTION "public"."dispute_stock_transfer"(uuid, text) FROM "anon", "service_role";

CREATE OR REPLACE FUNCTION public.get_laptop_history (
  p_shop_id       uuid,
  p_serial_number text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare
  v_user_id uuid := auth.uid();
  v_unit public.inventory_units%rowtype;
begin
  if v_user_id is null then
    raise exception 'You must be logged in.';
  end if;

  if not public.has_shop_role(
    p_shop_id,
    array[
      'owner',
      'shop_admin',
      'manager',
      'technician',
      'inventory_manager',
      'salesperson',
      'accountant'
    ]
  ) then
    raise exception 'You do not have permission to view laptop history.';
  end if;

  select *
  into v_unit
  from public.inventory_units
  where shop_id = p_shop_id
    and lower(serial_number) = lower(trim(p_serial_number))
  limit 1;

  if not found then
    raise exception 'No laptop was found with this serial number.';
  end if;

  return jsonb_build_object(
    'laptop',
    jsonb_build_object(
      'id', v_unit.id,
      'serial_number', v_unit.serial_number,
      'asset_tag', v_unit.asset_tag,
      'product_id', v_unit.product_id,
      'condition', v_unit.condition,
      'status', v_unit.status,
      'received_at', v_unit.received_at,
      'notes', v_unit.notes
    ),

    'returns',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'return_id', r.id,
            'return_number', r.return_number,
            'status', r.status,
            'reason', r.reason,
            'refund_method', r.refund_method,
            'refund_amount_ugx', r.refund_amount_ugx,
            'outcome', ri.outcome,
            'processed_at', r.processed_at,
            'created_at', r.created_at
          )
          order by r.created_at desc
        )
        from public.return_items ri
        join public.returns r on r.id = ri.return_id
        where ri.inventory_unit_id = v_unit.id
      ),
      '[]'::jsonb
    ),

    'repairs',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'repair_id', rp.id,
            'repair_number', rp.repair_number,
            'status', rp.status,
            'issue_description', rp.issue_description,
            'diagnosis', rp.diagnosis,
            'repair_work', rp.repair_work,
            'repair_cost_ugx', rp.repair_cost_ugx,
            'final_condition', rp.final_condition,
            'opened_at', rp.opened_at,
            'completed_at', rp.completed_at
          )
          order by rp.created_at desc
        )
        from public.repairs rp
        where rp.inventory_unit_id = v_unit.id
      ),
      '[]'::jsonb
    ),

    'stock_movements',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', sm.id,
            'movement_type', sm.movement_type,
            'quantity_delta', sm.quantity_delta,
            'reference', sm.reference,
            'reason', sm.reason,
            'created_at', sm.created_at
          )
          order by sm.created_at desc
        )
        from public.stock_movements sm
        where sm.inventory_unit_id = v_unit.id
      ),
      '[]'::jsonb
    ),

    'audit_events',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'action', al.action,
            'entity_type', al.entity_type,
            'details', al.details,
            'created_at', al.created_at
          )
          order by al.created_at desc
        )
        from public.audit_logs al
        where al.shop_id = p_shop_id
          and (
            al.entity_id = v_unit.id::text
            or al.details->>'serial_number' = v_unit.serial_number
          )
      ),
      '[]'::jsonb
    )
  );
end;
$function$;

REVOKE ALL ON FUNCTION "public"."get_laptop_history"(uuid, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.get_shop_employees (
  target_shop_id uuid
)
  RETURNS TABLE (
    user_id   uuid,
    full_name text,
    phone     text,
    role      text,
    is_active boolean,
    joined_at timestamp with time zone
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
    SELECT
        sm.user_id,
        p.full_name,
        p.phone,
        sm.role,
        sm.is_active,
        sm.created_at
    FROM public.shop_memberships sm
    JOIN public.profiles p
        ON p.id = sm.user_id
    WHERE sm.shop_id = target_shop_id
      AND public.has_shop_role(
          target_shop_id,
          ARRAY['owner', 'manager', 'shop_admin']::text[]
      )
    ORDER BY p.full_name ASC;
$function$;

REVOKE ALL ON FUNCTION "public"."get_shop_employees"(uuid) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.has_shop_role (
  target_shop_id uuid,
  allowed_roles  text[]
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.shop_memberships sm
        WHERE sm.shop_id = target_shop_id
          AND sm.user_id = (SELECT auth.uid())
          AND sm.is_active = true
          AND (
              sm.role = 'owner'
              OR sm.role = ANY(allowed_roles)
              OR (
                  sm.role = 'accountant'
                  AND allowed_roles && ARRAY[
                      'accountant',
                      'inventory_manager'
                  ]::text[]
              )
          )
    );
$function$;

REVOKE ALL ON FUNCTION "public"."has_shop_role"(uuid, text[]) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.is_shop_member (
  target_shop_id uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select exists (
    select 1 from public.shop_memberships sm
    where sm.shop_id = target_shop_id
      and sm.user_id = (select auth.uid())
      and sm.is_active = true
  );
$function$;

REVOKE ALL ON FUNCTION "public"."is_shop_member"(uuid) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.manage_shop_employee (
  target_shop_id uuid,
  target_user_id uuid,
  new_role       text,
  new_active     boolean
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
    caller_id uuid;
    caller_role text;
    old_role text;
    old_active boolean;
    employee_exists boolean;
BEGIN
    caller_id := (SELECT auth.uid());

    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF new_role NOT IN (
        'owner',
        'manager',
        'accountant',
        'technician',
        'salesperson',
        'inventory_manager'
    ) THEN
        RAISE EXCEPTION 'Invalid employee role';
    END IF;

    SELECT sm.role
    INTO caller_role
    FROM public.shop_memberships sm
    WHERE sm.shop_id = target_shop_id
      AND sm.user_id = caller_id
      AND sm.is_active = true;

    IF caller_role IS NULL THEN
        RAISE EXCEPTION 'You are not an active shop member';
    END IF;

    IF caller_role NOT IN ('owner', 'shop_admin', 'manager') THEN
        RAISE EXCEPTION 'You do not have employee management permission';
    END IF;

    IF target_user_id = caller_id THEN
        RAISE EXCEPTION 'You cannot modify your own account here';
    END IF;

    IF caller_role = 'manager'
       AND new_role NOT IN ('manager', 'accountant', 'technician') THEN
        RAISE EXCEPTION 'Managers can only assign Manager, Accountant or Technician roles';
    END IF;

    IF caller_role = 'shop_admin' AND new_role = 'owner' THEN
        RAISE EXCEPTION 'Only an Owner can assign the Owner role';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = target_user_id
    ) THEN
        RAISE EXCEPTION 'Employee profile does not exist';
    END IF;

    SELECT sm.role, sm.is_active
    INTO old_role, old_active
    FROM public.shop_memberships sm
    WHERE sm.shop_id = target_shop_id
      AND sm.user_id = target_user_id;

    employee_exists := FOUND;

    IF employee_exists AND old_role IN ('owner', 'shop_admin')
       AND caller_role <> 'owner' THEN
        RAISE EXCEPTION 'Only an Owner can modify an Owner or Shop Admin';
    END IF;

    IF employee_exists THEN
        UPDATE public.shop_memberships
        SET role = new_role,
            is_active = new_active
        WHERE shop_id = target_shop_id
          AND user_id = target_user_id;
    ELSE
        INSERT INTO public.shop_memberships (
            shop_id,
            user_id,
            role,
            is_active
        )
        VALUES (
            target_shop_id,
            target_user_id,
            new_role,
            new_active
        );
    END IF;

    INSERT INTO public.audit_logs (
        shop_id,
        actor_user_id,
        action,
        entity_type,
        entity_id,
        details
    )
    VALUES (
        target_shop_id,
        caller_id,
        CASE
            WHEN employee_exists THEN 'employee_updated'
            ELSE 'employee_created'
        END,
        'shop_membership',
        target_user_id::text,
        jsonb_build_object(
            'previous_values',
            jsonb_build_object(
                'role', old_role,
                'is_active', old_active
            ),
            'new_values',
            jsonb_build_object(
                'role', new_role,
                'is_active', new_active
            )
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'user_id', target_user_id,
        'role', new_role,
        'is_active', new_active
    );
END;
$function$;

REVOKE ALL ON FUNCTION "public"."manage_shop_employee"(uuid, uuid, text, boolean) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.open_repair (
  p_shop_id            uuid,
  p_inventory_unit_id  uuid,
  p_issue_description  text,
  p_technician_user_id uuid DEFAULT NULL::uuid,
  p_notes              text DEFAULT NULL::text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare
  v_user_id uuid := auth.uid();
  v_unit public.inventory_units%rowtype;
  v_repair_id uuid;
  v_repair_number text;
begin
  if v_user_id is null then
    raise exception 'You must be logged in.';
  end if;

  if not public.has_shop_role(
    p_shop_id,
    array['owner', 'shop_admin', 'manager', 'technician']
  ) then
    raise exception 'You do not have permission to open a repair.';
  end if;

  if coalesce(trim(p_issue_description), '') = '' then
    raise exception 'Describe the issue before opening a repair.';
  end if;

  select *
  into v_unit
  from public.inventory_units
  where id = p_inventory_unit_id
    and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'Laptop inventory record was not found.';
  end if;

  if v_unit.status = 'under_repair' then
    raise exception 'This laptop already has repair status.';
  end if;

  v_repair_number :=
    'REP-' ||
    to_char(now(), 'YYYYMMDD') ||
    '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.repairs (
    shop_id,
    inventory_unit_id,
    repair_number,
    status,
    issue_description,
    technician_user_id,
    opened_by_user_id,
    notes
  )
  values (
    p_shop_id,
    v_unit.id,
    v_repair_number,
    'open',
    trim(p_issue_description),
    p_technician_user_id,
    v_user_id,
    nullif(trim(coalesce(p_notes, '')), '')
  )
  returning id into v_repair_id;

  update public.inventory_units
  set
    status = 'under_repair',
    updated_at = now()
  where id = v_unit.id;

  insert into public.stock_movements (
    shop_id,
    product_id,
    inventory_unit_id,
    movement_type,
    quantity_delta,
    reference,
    reason,
    performed_by_user_id
  )
  values (
    p_shop_id,
    v_unit.product_id,
    v_unit.id,
    'sent_for_repair',
    0,
    v_repair_number,
    trim(p_issue_description),
    v_user_id
  );

  insert into public.audit_logs (
    shop_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    details
  )
  values (
    p_shop_id,
    v_user_id,
    'repair_opened',
    'inventory_unit',
    v_unit.id::text,
    jsonb_build_object(
      'repair_id', v_repair_id,
      'repair_number', v_repair_number,
      'serial_number', v_unit.serial_number,
      'previous_status', v_unit.status,
      'new_status', 'under_repair',
      'issue_description', trim(p_issue_description),
      'technician_user_id', p_technician_user_id
    )
  );

  return jsonb_build_object(
    'success', true,
    'repair_id', v_repair_id,
    'repair_number', v_repair_number,
    'inventory_unit_id', v_unit.id,
    'serial_number', v_unit.serial_number,
    'status', 'open'
  );
end;
$function$;

REVOKE ALL ON FUNCTION "public"."open_repair"(uuid, uuid, text, uuid, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.process_serialized_return (
  p_shop_id           uuid,
  p_sale_id           uuid,
  p_inventory_unit_id uuid,
  p_outcome           text,
  p_refund_method     text,
  p_refund_amount_ugx bigint,
  p_reason            text,
  p_notes             text   DEFAULT NULL::text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare
  v_user_id uuid := auth.uid();
  v_unit public.inventory_units%rowtype;
  v_sale public.sales%rowtype;
  v_return_id uuid;
  v_return_number text;
  v_new_status text;
begin
  if v_user_id is null then
    raise exception 'You must be logged in.';
  end if;

  if not public.has_shop_role(
    p_shop_id,
    array['owner', 'shop_admin', 'manager', 'salesperson']
  ) then
    raise exception 'You do not have permission to process returns.';
  end if;

  if p_outcome not in ('return_to_stock', 'damaged', 'under_repair') then
    raise exception 'Invalid return outcome.';
  end if;

  if p_refund_method is not null
     and p_refund_method not in ('cash', 'mobile_money', 'bank') then
    raise exception 'Invalid refund method.';
  end if;

  if p_refund_amount_ugx < 0 then
    raise exception 'Refund amount cannot be negative.';
  end if;

  if coalesce(trim(p_reason), '') = '' then
    raise exception 'A return reason is required.';
  end if;

  select *
  into v_unit
  from public.inventory_units
  where id = p_inventory_unit_id
    and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'Laptop inventory record was not found.';
  end if;

  select *
  into v_sale
  from public.sales
  where id = p_sale_id
    and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'Original sale was not found.';
  end if;

  if v_unit.status <> 'sold' then
    raise exception 'This laptop is not currently marked as sold.';
  end if;

  v_return_number :=
    'RET-' ||
    to_char(now(), 'YYYYMMDD') ||
    '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  v_new_status := case
    when p_outcome = 'return_to_stock' then 'available'
    when p_outcome = 'damaged' then 'damaged'
    when p_outcome = 'under_repair' then 'under_repair'
  end;

  insert into public.returns (
    shop_id,
    sale_id,
    customer_id,
    return_number,
    status,
    refund_method,
    refund_amount_ugx,
    reason,
    processed_by_user_id,
    processed_at,
    notes
  )
  values (
    p_shop_id,
    p_sale_id,
    v_sale.customer_id,
    v_return_number,
    'completed',
    p_refund_method,
    p_refund_amount_ugx,
    trim(p_reason),
    v_user_id,
    now(),
    nullif(trim(coalesce(p_notes, '')), '')
  )
  returning id into v_return_id;

  insert into public.return_items (
    return_id,
    product_id,
    inventory_unit_id,
    quantity,
    unit_price_ugx,
    refund_amount_ugx,
    outcome,
    reason
  )
  values (
    v_return_id,
    v_unit.product_id,
    v_unit.id,
    1,
    p_refund_amount_ugx,
    p_refund_amount_ugx,
    p_outcome,
    trim(p_reason)
  );

  update public.inventory_units
  set
    status = v_new_status,
    updated_at = now()
  where id = v_unit.id;

  insert into public.stock_movements (
    shop_id,
    product_id,
    inventory_unit_id,
    movement_type,
    quantity_delta,
    sale_id,
    reference,
    reason,
    performed_by_user_id
  )
  values (
    p_shop_id,
    v_unit.product_id,
    v_unit.id,
    'return',
    0,
    p_sale_id,
    v_return_number,
    trim(p_reason),
    v_user_id
  );

  insert into public.audit_logs (
    shop_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    details
  )
  values (
    p_shop_id,
    v_user_id,
    'laptop_return_processed',
    'inventory_unit',
    v_unit.id::text,
    jsonb_build_object(
      'serial_number', v_unit.serial_number,
      'return_id', v_return_id,
      'return_number', v_return_number,
      'original_sale_id', p_sale_id,
      'outcome', p_outcome,
      'previous_status', v_unit.status,
      'new_status', v_new_status,
      'refund_method', p_refund_method,
      'refund_amount_ugx', p_refund_amount_ugx,
      'reason', trim(p_reason)
    )
  );

  return jsonb_build_object(
    'success', true,
    'return_id', v_return_id,
    'return_number', v_return_number,
    'inventory_unit_id', v_unit.id,
    'serial_number', v_unit.serial_number,
    'new_status', v_new_status
  );
end;
$function$;

REVOKE ALL ON FUNCTION "public"."process_serialized_return"(uuid, uuid, uuid, text, text, bigint, text, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.receive_quantity_stock (
  p_shop_id       uuid,
  p_product_id    uuid,
  p_quantity      integer,
  p_unit_cost_ugx bigint  DEFAULT NULL::bigint,
  p_reason        text    DEFAULT NULL::text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
    v_user_id uuid;
    v_product_title text;
    v_product_sku text;
    v_quantity_on_hand integer;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'You must be logged in.';
    END IF;

    IF NOT public.has_shop_role(
        p_shop_id,
        ARRAY['shop_admin', 'inventory_manager']::text[]
    ) THEN
        RAISE EXCEPTION 'You do not have permission to receive stock.';
    END IF;

    IF p_quantity IS NULL OR p_quantity <= 0 THEN
        RAISE EXCEPTION 'Quantity received must be a whole number greater than zero.';
    END IF;

    IF p_unit_cost_ugx IS NOT NULL AND p_unit_cost_ugx < 0 THEN
        RAISE EXCEPTION 'Purchase cost cannot be negative.';
    END IF;

    IF p_reason IS NULL OR length(trim(p_reason)) < 3 THEN
        RAISE EXCEPTION 'Enter a supplier reference or receipt reason with at least 3 characters.';
    END IF;

    -- Lock the shop row to serialize concurrent receiving operations for this shop.
    PERFORM 1
    FROM public.shops s
    WHERE s.id = p_shop_id
      AND s.is_active = true
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Active shop not found.';
    END IF;

    -- Only active, non-serialized products use quantity receiving.
    SELECT p.title, p.sku
    INTO v_product_title, v_product_sku
    FROM public.products p
    WHERE p.id = p_product_id
      AND p.is_active = true
      AND p.is_serialized = false
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Select an active quantity-tracked product.';
    END IF;

    INSERT INTO public.inventory (
        shop_id,
        product_id,
        quantity_on_hand,
        quantity_reserved,
        reorder_level
    )
    VALUES (
        p_shop_id,
        p_product_id,
        0,
        0,
        0
    )
    ON CONFLICT (shop_id, product_id) DO NOTHING;

    SELECT i.quantity_on_hand
    INTO v_quantity_on_hand
    FROM public.inventory i
    WHERE i.shop_id = p_shop_id
      AND i.product_id = p_product_id
    FOR UPDATE;

    UPDATE public.inventory
    SET quantity_on_hand = quantity_on_hand + p_quantity
    WHERE shop_id = p_shop_id
      AND product_id = p_product_id
    RETURNING quantity_on_hand INTO v_quantity_on_hand;

    INSERT INTO public.stock_movements (
        shop_id,
        product_id,
        movement_type,
        quantity_delta,
        reference,
        reason,
        performed_by_user_id
    )
    VALUES (
        p_shop_id,
        p_product_id,
        'received',
        p_quantity,
        trim(p_reason),
        trim(p_reason),
        v_user_id
    );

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
        'quantity_stock_received',
        'inventory',
        p_product_id::text,
        jsonb_build_object(
            'product_title', v_product_title,
            'sku', v_product_sku,
            'quantity_received', p_quantity,
            'quantity_on_hand_after', v_quantity_on_hand,
            'unit_cost_ugx', p_unit_cost_ugx,
            'reference_or_reason', trim(p_reason)
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'product_id', p_product_id,
        'product_title', v_product_title,
        'sku', v_product_sku,
        'quantity_received', p_quantity,
        'quantity_on_hand', v_quantity_on_hand
    );
END;
$function$;

REVOKE ALL ON FUNCTION "public"."receive_quantity_stock"(uuid, uuid, integer, bigint, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.receive_serialized_stock (
  p_shop_code      text,
  p_product_id     uuid,
  p_serial_numbers text[],
  p_condition      text   DEFAULT 'used'::text,
  p_unit_cost_ugx  bigint DEFAULT NULL::bigint,
  p_notes          text   DEFAULT NULL::text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_shop_id uuid;
  v_product public.products%rowtype;
  v_quantity integer;
  v_serial text;
  v_unit_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'You must be signed in to receive stock.';
  end if;

  if p_shop_code is null or btrim(p_shop_code) = '' then
    raise exception 'Shop code is required.';
  end if;

  select s.id into v_shop_id
  from public.shops s
  where s.code = upper(btrim(p_shop_code))
    and s.is_active = true;

  if v_shop_id is null then
    raise exception 'Active shop not found.';
  end if;

  if not public.has_shop_role(
    v_shop_id,
    array['shop_admin','inventory_manager']::text[]
  ) then
    raise exception 'You do not have permission to receive stock for this shop.';
  end if;

  select p.* into v_product
  from public.products p
  where p.id = p_product_id
    and p.is_active = true
  for share;

  if not found then
    raise exception 'Active product not found.';
  end if;

  if v_product.is_serialized is distinct from true then
    raise exception 'This function is for serialized products only.';
  end if;

  if p_condition not in ('new','used','refurbished','open_box') then
    raise exception 'Condition must be new, used, refurbished, or open_box.';
  end if;

  if p_unit_cost_ugx is not null and p_unit_cost_ugx < 0 then
    raise exception 'Unit cost cannot be negative.';
  end if;

  if p_serial_numbers is null or cardinality(p_serial_numbers) < 1 then
    raise exception 'Enter at least one actual serial number.';
  end if;

  v_quantity := cardinality(p_serial_numbers);

  if exists (
    select 1
    from unnest(p_serial_numbers) as serial_value
    where serial_value is null or btrim(serial_value) = ''
  ) then
    raise exception 'Serial numbers cannot be empty.';
  end if;

  if (
    select count(distinct upper(btrim(serial_value)))
    from unnest(p_serial_numbers) as serial_value
  ) <> v_quantity then
    raise exception 'The submitted serial numbers contain duplicates.';
  end if;

  -- Lock/create the stock summary row before updating it.
  insert into public.inventory (shop_id, product_id, quantity_on_hand, quantity_reserved, reorder_level)
  values (v_shop_id, v_product.id, 0, 0, 0)
  on conflict (shop_id, product_id) do nothing;

  perform 1
  from public.inventory i
  where i.shop_id = v_shop_id and i.product_id = v_product.id
  for update;

  -- Insert each real physical unit. The unique constraint rejects serials already recorded at this shop.
  foreach v_serial in array p_serial_numbers loop
    insert into public.inventory_units (
      shop_id, product_id, serial_number, condition, status,
      purchase_cost_ugx, notes
    )
    values (
      v_shop_id, v_product.id, btrim(v_serial), p_condition, 'in_stock',
      p_unit_cost_ugx, p_notes
    )
    returning id into v_unit_id;
  end loop;

  update public.inventory
  set quantity_on_hand = quantity_on_hand + v_quantity,
      updated_at = now()
  where shop_id = v_shop_id and product_id = v_product.id;

  insert into public.stock_movements (
    shop_id, product_id, movement_type, quantity_delta,
    reference, reason, performed_by_user_id
  )
  values (
    v_shop_id, v_product.id, 'received', v_quantity,
    'STOCK-RECEIPT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
    coalesce(p_notes, 'Stock received with serial numbers recorded'),
    (select auth.uid())
  );

  insert into public.audit_logs (
    shop_id, actor_user_id, action, entity_type, entity_id, details
  )
  values (
    v_shop_id, (select auth.uid()), 'stock_received', 'product', v_product.id::text,
    jsonb_build_object(
      'product_sku', v_product.sku,
      'quantity', v_quantity,
      'condition', p_condition,
      'serial_numbers', to_jsonb(p_serial_numbers)
    )
  );

  return jsonb_build_object(
    'success', true,
    'shop_code', upper(btrim(p_shop_code)),
    'product_id', v_product.id,
    'sku', v_product.sku,
    'product_title', v_product.title,
    'quantity_received', v_quantity,
    'condition', p_condition
  );
end;
$function$;

REVOKE ALL ON FUNCTION "public"."receive_serialized_stock"(text, uuid, text[], text, bigint, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.record_sale_payment (
  p_shop_id                 uuid,
  p_sale_id                 uuid,
  p_method                  text,
  p_amount_ugx              bigint,
  p_reference               text   DEFAULT NULL::text,
  p_notes                   text   DEFAULT NULL::text,
  p_provider                text   DEFAULT NULL::text,
  p_provider_transaction_id text   DEFAULT NULL::text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare
  v_user_id uuid := auth.uid();
  v_sale public.sales%rowtype;
  v_payment_id uuid;
  v_total_paid bigint;
  v_balance bigint;
  v_new_status text;
begin
  if v_user_id is null then
    raise exception 'You must be logged in.';
  end if;

  if not public.has_shop_role(
    p_shop_id,
    array['owner', 'shop_admin', 'manager', 'accountant']
  ) then
    raise exception 'You do not have permission to record payments.';
  end if;

  if p_amount_ugx <= 0 then
    raise exception 'Payment amount must be greater than zero.';
  end if;

  if p_method not in ('cash', 'mobile_money', 'bank') then
    raise exception 'Invalid payment method.';
  end if;

  select *
  into v_sale
  from public.sales
  where id = p_sale_id
    and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'Sale was not found.';
  end if;

  if v_sale.status in ('cancelled', 'voided') then
    raise exception 'You cannot add a payment to a cancelled or voided sale.';
  end if;

  insert into public.payments (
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
  values (
    p_sale_id,
    p_shop_id,
    p_method,
    'confirmed',
    p_amount_ugx,
    nullif(trim(coalesce(p_provider, '')), ''),
    nullif(trim(coalesce(p_provider_transaction_id, '')), ''),
    v_user_id,
    now(),
    nullif(trim(coalesce(p_reference, '')), ''),
    nullif(trim(coalesce(p_notes, '')), '')
  )
  returning id into v_payment_id;

  select coalesce(sum(amount_ugx), 0)
  into v_total_paid
  from public.payments
  where sale_id = p_sale_id
    and status = 'confirmed';

  v_balance := greatest(v_sale.total_ugx - v_total_paid, 0);

  if v_total_paid >= v_sale.total_ugx then
    v_new_status := 'completed';
  elsif v_total_paid > 0 then
    v_new_status := 'partially_paid';
  else
    v_new_status := 'pending';
  end if;

  update public.sales
  set
    amount_paid_ugx = v_total_paid,
    status = v_new_status,
    completed_at = case
      when v_new_status = 'completed' then coalesce(completed_at, now())
      else null
    end,
    updated_at = now()
  where id = p_sale_id;

  insert into public.audit_logs (
    shop_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    details
  )
  values (
    p_shop_id,
    v_user_id,
    'payment_recorded',
    'sale',
    p_sale_id::text,
    jsonb_build_object(
      'payment_id', v_payment_id,
      'sale_number', v_sale.sale_number,
      'method', p_method,
      'amount_ugx', p_amount_ugx,
      'total_paid_ugx', v_total_paid,
      'sale_total_ugx', v_sale.total_ugx,
      'balance_ugx', v_balance,
      'new_sale_status', v_new_status
    )
  );

  return jsonb_build_object(
    'success', true,
    'payment_id', v_payment_id,
    'sale_id', p_sale_id,
    'sale_number', v_sale.sale_number,
    'payment_amount_ugx', p_amount_ugx,
    'total_paid_ugx', v_total_paid,
    'sale_total_ugx', v_sale.total_ugx,
    'balance_ugx', v_balance,
    'status', v_new_status
  );
end;
$function$;

REVOKE ALL ON FUNCTION "public"."record_sale_payment"(uuid, uuid, text, bigint, text, text, text, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.request_stock_transfer (
  p_shop_id                 uuid,
  p_source_location_id      uuid,
  p_destination_location_id uuid,
  p_inventory_unit_ids      uuid[],
  p_notes                   text   DEFAULT NULL::text
)
  RETURNS uuid
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_source_name text;
    v_destination_name text;
    v_transfer_id uuid;
    v_item_count integer;
    v_valid_count integer;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'You must be logged in.';
    END IF;

    IF NOT public.is_shop_member(p_shop_id) THEN
        RAISE EXCEPTION 'You are not an active member of this shop.';
    END IF;

    IF p_inventory_unit_ids IS NULL
       OR cardinality(p_inventory_unit_ids) = 0 THEN
        RAISE EXCEPTION 'Select at least one laptop.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM unnest(p_inventory_unit_ids) AS x(id)
        GROUP BY x.id
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Duplicate laptop selections are not allowed.';
    END IF;

    SELECT name INTO v_source_name
    FROM public.shop_locations
    WHERE id = p_source_location_id
      AND shop_id = p_shop_id;

    SELECT name INTO v_destination_name
    FROM public.shop_locations
    WHERE id = p_destination_location_id
      AND shop_id = p_shop_id;

    IF v_source_name IS NULL OR v_destination_name IS NULL THEN
        RAISE EXCEPTION 'Invalid transfer locations.';
    END IF;

    IF p_source_location_id = p_destination_location_id THEN
        RAISE EXCEPTION 'Choose two different locations.';
    END IF;

    IF NOT (
        public.has_shop_role(p_shop_id, ARRAY['owner', 'shop_admin', 'manager'])
        OR (
            v_source_name = 'Front Store'
            AND public.has_shop_role(
                p_shop_id,
                ARRAY['accountant', 'inventory_manager']
            )
        )
        OR (
            v_source_name = 'Workshop'
            AND public.has_shop_role(p_shop_id, ARRAY['technician'])
        )
    ) THEN
        RAISE EXCEPTION 'You are not authorised to send stock from this location.';
    END IF;

    SELECT count(*) INTO v_item_count
    FROM unnest(p_inventory_unit_ids);

    SELECT count(*) INTO v_valid_count
    FROM public.inventory_units u
    WHERE u.id = ANY(p_inventory_unit_ids)
      AND u.shop_id = p_shop_id
      AND u.location_id = p_source_location_id
      AND u.status = 'in_stock';

    IF v_valid_count <> v_item_count THEN
        RAISE EXCEPTION 'One or more laptops are not available at the source location.';
    END IF;

    INSERT INTO public.stock_transfers (
        shop_id,
        source_location_id,
        destination_location_id,
        requested_by_user_id,
        notes
    )
    VALUES (
        p_shop_id,
        p_source_location_id,
        p_destination_location_id,
        v_user_id,
        p_notes
    )
    RETURNING id INTO v_transfer_id;

    INSERT INTO public.stock_transfer_items (
        transfer_id,
        inventory_unit_id
    )
    SELECT v_transfer_id, x.id
    FROM unnest(p_inventory_unit_ids) AS x(id);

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
        'stock_transfer_requested',
        'stock_transfer',
        v_transfer_id::text,
        jsonb_build_object(
            'source_location', v_source_name,
            'destination_location', v_destination_name,
            'laptop_count', v_item_count,
            'notes', p_notes
        )
    );

    RETURN v_transfer_id;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."request_stock_transfer"(uuid, uuid, uuid, uuid[], text) FROM "anon", "service_role";

CREATE OR REPLACE FUNCTION public.reverse_sale_payment (
  p_shop_id    uuid,
  p_payment_id uuid,
  p_reason     text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare
  v_user_id uuid := auth.uid();
  v_payment public.payments%rowtype;
  v_sale public.sales%rowtype;
  v_total_paid bigint;
  v_balance bigint;
  v_new_status text;
begin
  if v_user_id is null then
    raise exception 'You must be logged in.';
  end if;

  if not public.has_shop_role(
    p_shop_id,
    array['owner', 'shop_admin', 'manager', 'accountant']
  ) then
    raise exception 'You do not have permission to reverse payments.';
  end if;

  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'Enter a reason for the reversal.';
  end if;

  select *
  into v_payment
  from public.payments
  where id = p_payment_id
    and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'Payment was not found.';
  end if;

  if v_payment.status <> 'confirmed' then
    raise exception 'Only confirmed payments can be reversed.';
  end if;

  select *
  into v_sale
  from public.sales
  where id = v_payment.sale_id
    and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'The related sale was not found.';
  end if;

  update public.payments
  set
    status = 'reversed',
    notes = concat(
      coalesce(notes, ''),
      case when notes is null or notes = '' then '' else ' | ' end,
      'REVERSED: ', p_reason
    ),
    updated_at = now()
  where id = p_payment_id;

  select coalesce(sum(amount_ugx), 0)
  into v_total_paid
  from public.payments
  where sale_id = v_payment.sale_id
    and status = 'confirmed';

  v_balance := greatest(v_sale.total_ugx - v_total_paid, 0);

  if v_total_paid >= v_sale.total_ugx then
    v_new_status := 'completed';
  elsif v_total_paid > 0 then
    v_new_status := 'partially_paid';
  else
    v_new_status := 'pending';
  end if;

  update public.sales
  set
    amount_paid_ugx = v_total_paid,
    status = v_new_status,
    completed_at = case
      when v_new_status = 'completed' then coalesce(completed_at, now())
      else null
    end,
    updated_at = now()
  where id = v_payment.sale_id;

  insert into public.audit_logs (
    shop_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    details
  )
  values (
    p_shop_id,
    v_user_id,
    'payment_reversed',
    'payment',
    p_payment_id::text,
    jsonb_build_object(
      'sale_id', v_payment.sale_id,
      'reversed_amount_ugx', v_payment.amount_ugx,
      'reason', p_reason,
      'total_paid_ugx', v_total_paid,
      'sale_total_ugx', v_sale.total_ugx,
      'balance_ugx', v_balance,
      'new_sale_status', v_new_status
    )
  );

  return jsonb_build_object(
    'success', true,
    'payment_id', p_payment_id,
    'sale_id', v_payment.sale_id,
    'reversed_amount_ugx', v_payment.amount_ugx,
    'total_paid_ugx', v_total_paid,
    'sale_total_ugx', v_sale.total_ugx,
    'balance_ugx', v_balance,
    'status', v_new_status
  );
end;
$function$;

REVOKE ALL ON FUNCTION "public"."reverse_sale_payment"(uuid, uuid, text) FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
  RETURNS event_trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'pg_catalog'
  AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."rls_auto_enable"() FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.set_updated_at()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."set_updated_at"() FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.update_repair_status (
  p_shop_id     uuid,
  p_repair_id   uuid,
  p_new_status  text,
  p_diagnosis   text DEFAULT NULL::text,
  p_repair_work text DEFAULT NULL::text,
  p_notes       text DEFAULT NULL::text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare
  v_user_id uuid := auth.uid();
  v_repair public.repairs%rowtype;
  v_unit public.inventory_units%rowtype;
begin
  if v_user_id is null then
    raise exception 'You must be logged in.';
  end if;

  if not public.has_shop_role(
    p_shop_id,
    array['owner', 'shop_admin', 'manager', 'technician']
  ) then
    raise exception 'You do not have permission to update repairs.';
  end if;

  if p_new_status not in (
    'open',
    'diagnosing',
    'in_progress',
    'waiting_for_parts',
    'completed',
    'cancelled'
  ) then
    raise exception 'Invalid repair status.';
  end if;

  select *
  into v_repair
  from public.repairs
  where id = p_repair_id
    and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'Repair record was not found.';
  end if;

  select *
  into v_unit
  from public.inventory_units
  where id = v_repair.inventory_unit_id
  for update;

  if not found then
    raise exception 'Laptop inventory record was not found.';
  end if;

  if v_repair.status in ('completed', 'cancelled') then
    raise exception 'This repair is already closed.';
  end if;

  update public.repairs
  set
    status = p_new_status,
    diagnosis = coalesce(
      nullif(trim(coalesce(p_diagnosis, '')), ''),
      diagnosis
    ),
    repair_work = coalesce(
      nullif(trim(coalesce(p_repair_work, '')), ''),
      repair_work
    ),
    notes = coalesce(
      nullif(trim(coalesce(p_notes, '')), ''),
      notes
    ),
    updated_at = now()
  where id = p_repair_id;

  insert into public.audit_logs (
    shop_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    details
  )
  values (
    p_shop_id,
    v_user_id,
    'repair_status_updated',
    'repair',
    p_repair_id::text,
    jsonb_build_object(
      'repair_number', v_repair.repair_number,
      'serial_number', v_unit.serial_number,
      'previous_status', v_repair.status,
      'new_status', p_new_status,
      'diagnosis', nullif(trim(coalesce(p_diagnosis, '')), ''),
      'repair_work', nullif(trim(coalesce(p_repair_work, '')), '')
    )
  );

  return jsonb_build_object(
    'success', true,
    'repair_id', p_repair_id,
    'repair_number', v_repair.repair_number,
    'previous_status', v_repair.status,
    'new_status', p_new_status
  );
end;
$function$;

REVOKE ALL ON FUNCTION "public"."update_repair_status"(uuid, uuid, text, text, text, text) FROM PUBLIC, "anon", "service_role";

ALTER TABLE "public"."customers"
  ADD CONSTRAINT "customers_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id);

ALTER TABLE "public"."inventory"
  ADD CONSTRAINT "inventory_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;

ALTER TABLE "public"."inventory_units"
  ADD CONSTRAINT "inventory_units_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."audit_logs"
  ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY (actor_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."payments"
  ADD CONSTRAINT "payments_received_by_user_id_fkey" FOREIGN KEY (received_by_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."receipts"
  ADD CONSTRAINT "receipts_issued_by_user_id_fkey" FOREIGN KEY (issued_by_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."repairs"
  ADD CONSTRAINT "repairs_inventory_unit_id_fkey" FOREIGN KEY (inventory_unit_id) REFERENCES public.inventory_units(id) ON DELETE RESTRICT;

ALTER TABLE "public"."repairs"
  ADD CONSTRAINT "repairs_opened_by_user_id_fkey" FOREIGN KEY (opened_by_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."repairs"
  ADD CONSTRAINT "repairs_technician_user_id_fkey" FOREIGN KEY (technician_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."return_items"
  ADD CONSTRAINT "return_items_inventory_unit_id_fkey" FOREIGN KEY (inventory_unit_id) REFERENCES public.inventory_units(id) ON DELETE RESTRICT;

ALTER TABLE "public"."return_items"
  ADD CONSTRAINT "return_items_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;

ALTER TABLE "public"."returns"
  ADD CONSTRAINT "returns_customer_id_fkey" FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE "public"."return_items"
  ADD CONSTRAINT "return_items_return_id_fkey" FOREIGN KEY (return_id) REFERENCES public.returns(id) ON DELETE CASCADE;

ALTER TABLE "public"."returns"
  ADD CONSTRAINT "returns_processed_by_user_id_fkey" FOREIGN KEY (processed_by_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."sale_items"
  ADD CONSTRAINT "sale_items_inventory_unit_id_fkey" FOREIGN KEY (inventory_unit_id) REFERENCES public.inventory_units(id) ON DELETE RESTRICT;

ALTER TABLE "public"."sale_items"
  ADD CONSTRAINT "sale_items_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;

ALTER TABLE "public"."sales"
  ADD CONSTRAINT "sales_cashier_user_id_fkey" FOREIGN KEY (cashier_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."sales"
  ADD CONSTRAINT "sales_customer_id_fkey" FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE "public"."payments"
  ADD CONSTRAINT "payments_sale_id_fkey" FOREIGN KEY (sale_id) REFERENCES public.sales(id) ON DELETE RESTRICT;

ALTER TABLE "public"."receipts"
  ADD CONSTRAINT "receipts_sale_id_fkey" FOREIGN KEY (sale_id) REFERENCES public.sales(id) ON DELETE RESTRICT;

ALTER TABLE "public"."returns"
  ADD CONSTRAINT "returns_sale_id_fkey" FOREIGN KEY (sale_id) REFERENCES public.sales(id) ON DELETE RESTRICT;

ALTER TABLE "public"."sale_items"
  ADD CONSTRAINT "sale_items_sale_id_fkey" FOREIGN KEY (sale_id) REFERENCES public.sales(id) ON DELETE RESTRICT;

ALTER TABLE "public"."inventory_units"
  ADD CONSTRAINT "inventory_units_location_id_fkey" FOREIGN KEY (location_id) REFERENCES public.shop_locations(id);

ALTER TABLE "public"."shop_memberships"
  ADD CONSTRAINT "shop_memberships_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."audit_logs"
  ADD CONSTRAINT "audit_logs_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE RESTRICT;

ALTER TABLE "public"."customers"
  ADD CONSTRAINT "customers_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE CASCADE;

ALTER TABLE "public"."inventory"
  ADD CONSTRAINT "inventory_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE RESTRICT;

ALTER TABLE "public"."inventory_units"
  ADD CONSTRAINT "inventory_units_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE RESTRICT;

ALTER TABLE "public"."payments"
  ADD CONSTRAINT "payments_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE RESTRICT;

ALTER TABLE "public"."repairs"
  ADD CONSTRAINT "repairs_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE RESTRICT;

ALTER TABLE "public"."returns"
  ADD CONSTRAINT "returns_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE RESTRICT;

ALTER TABLE "public"."sales"
  ADD CONSTRAINT "sales_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE RESTRICT;

ALTER TABLE "public"."shop_locations"
  ADD CONSTRAINT "shop_locations_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES public.shops(id);

ALTER TABLE "public"."shop_memberships"
  ADD CONSTRAINT "shop_memberships_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE RESTRICT;

ALTER TABLE "public"."stock_movements"
  ADD CONSTRAINT "stock_movements_inventory_unit_id_fkey" FOREIGN KEY (inventory_unit_id) REFERENCES public.inventory_units(id) ON DELETE RESTRICT;

ALTER TABLE "public"."stock_movements"
  ADD CONSTRAINT "stock_movements_performed_by_user_id_fkey" FOREIGN KEY (performed_by_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."stock_movements"
  ADD CONSTRAINT "stock_movements_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;

ALTER TABLE "public"."stock_movements"
  ADD CONSTRAINT "stock_movements_sale_id_fkey" FOREIGN KEY (sale_id) REFERENCES public.sales(id) ON DELETE RESTRICT;

ALTER TABLE "public"."stock_movements"
  ADD CONSTRAINT "stock_movements_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE RESTRICT;

ALTER TABLE "public"."stock_transfer_items"
  ADD CONSTRAINT "stock_transfer_items_inventory_unit_id_fkey" FOREIGN KEY (inventory_unit_id) REFERENCES public.inventory_units(id);

ALTER TABLE "public"."stock_transfers"
  ADD CONSTRAINT "stock_transfers_destination_location_id_fkey" FOREIGN KEY (destination_location_id) REFERENCES public.shop_locations(id);

ALTER TABLE "public"."stock_transfer_items"
  ADD CONSTRAINT "stock_transfer_items_transfer_id_fkey" FOREIGN KEY (transfer_id) REFERENCES public.stock_transfers(id) ON DELETE CASCADE;

ALTER TABLE "public"."stock_transfers"
  ADD CONSTRAINT "stock_transfers_received_by_user_id_fkey" FOREIGN KEY (received_by_user_id) REFERENCES auth.users(id);

ALTER TABLE "public"."stock_transfers"
  ADD CONSTRAINT "stock_transfers_requested_by_user_id_fkey" FOREIGN KEY (requested_by_user_id) REFERENCES auth.users(id);

ALTER TABLE "public"."stock_transfers"
  ADD CONSTRAINT "stock_transfers_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES public.shops(id);

ALTER TABLE "public"."stock_transfers"
  ADD CONSTRAINT "stock_transfers_source_location_id_fkey" FOREIGN KEY (source_location_id) REFERENCES public.shop_locations(id);

CREATE INDEX customers_phone_idx ON public.customers USING btree (shop_id, phone);

CREATE INDEX customers_shop_id_idx ON public.customers USING btree (shop_id);

CREATE INDEX idx_audit_logs_shop_created ON public.audit_logs USING btree (shop_id, created_at DESC);

CREATE INDEX idx_inventory_shop_product ON public.inventory USING btree (shop_id, product_id);

CREATE INDEX idx_payments_sale ON public.payments USING btree (sale_id);

CREATE INDEX idx_products_published ON public.products USING btree (is_published, is_active, category);

CREATE INDEX idx_sale_items_sale ON public.sale_items USING btree (sale_id);

CREATE INDEX idx_sales_shop_created ON public.sales USING btree (shop_id, created_at DESC);

CREATE INDEX idx_sales_status ON public.sales USING btree (status);

CREATE INDEX idx_stock_movements_shop_created ON public.stock_movements USING btree (shop_id, created_at DESC);

CREATE INDEX idx_units_shop_status ON public.inventory_units USING btree (shop_id, status);

CREATE INDEX repairs_inventory_unit_id_idx ON public.repairs USING btree (inventory_unit_id);

CREATE INDEX repairs_shop_id_idx ON public.repairs USING btree (shop_id);

CREATE INDEX repairs_status_idx ON public.repairs USING btree (status);

CREATE INDEX return_items_inventory_unit_id_idx ON public.return_items USING btree (inventory_unit_id);

CREATE INDEX return_items_product_id_idx ON public.return_items USING btree (product_id);

CREATE INDEX return_items_return_id_idx ON public.return_items USING btree (return_id);

CREATE INDEX returns_sale_id_idx ON public.returns USING btree (sale_id);

CREATE INDEX returns_shop_id_idx ON public.returns USING btree (shop_id);

CREATE INDEX stock_transfer_items_transfer_idx ON public.stock_transfer_items USING btree (transfer_id);

CREATE INDEX stock_transfers_shop_status_idx ON public.stock_transfers USING btree (shop_id, status);

CREATE TRIGGER on_auth_user_created_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.inventory
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.inventory_units
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.sales
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.shops
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "audit_logs_member_read" ON "public"."audit_logs"
  FOR SELECT
  TO "authenticated"
  USING (((shop_id IS NOT NULL) AND public.has_shop_role(shop_id, ARRAY['shop_admin'::text, 'accountant'::text, 'manager'::text])));

CREATE POLICY "Shop members can add customers" ON "public"."customers"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((public.is_shop_member(shop_id) AND ((created_by IS NULL) OR (created_by = auth.uid()))));

CREATE POLICY "Shop members can update customers" ON "public"."customers"
  FOR UPDATE
  TO "authenticated"
  USING (public.is_shop_member(shop_id))
  WITH CHECK (public.is_shop_member(shop_id));

CREATE POLICY "Shop members can view customers" ON "public"."customers"
  FOR SELECT
  TO "authenticated"
  USING (public.is_shop_member(shop_id));

CREATE POLICY "Members can view their shop inventory" ON "public"."inventory"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.shop_memberships sm
  WHERE ((sm.shop_id = inventory.shop_id) AND (sm.user_id = ( SELECT auth.uid() AS uid)) AND (sm.is_active = true)))));

CREATE POLICY "inventory_member_read" ON "public"."inventory"
  FOR SELECT
  TO "authenticated"
  USING (public.is_shop_member(shop_id));

CREATE POLICY "Shop members can view inventory units" ON "public"."inventory_units"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.shop_memberships sm
  WHERE ((sm.shop_id = inventory_units.shop_id) AND (sm.user_id = ( SELECT auth.uid() AS uid)) AND (sm.is_active = true)))));

CREATE POLICY "units_member_read" ON "public"."inventory_units"
  FOR SELECT
  TO "authenticated"
  USING (public.is_shop_member(shop_id));

CREATE POLICY "payments_member_read" ON "public"."payments"
  FOR SELECT
  TO "authenticated"
  USING (public.is_shop_member(shop_id));

CREATE POLICY "Stagyon staff can insert products" ON "public"."products"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((EXISTS ( SELECT 1
   FROM (public.shop_memberships sm
     JOIN public.shops s ON ((s.id = sm.shop_id)))
  WHERE ((sm.user_id = auth.uid()) AND (sm.is_active = true) AND (s.code = 'STAGYON'::text)))));

CREATE POLICY "products_public_read" ON "public"."products"
  FOR SELECT
  TO "anon", "authenticated"
  USING (((is_published = true) AND (is_active = true)));

CREATE POLICY "products_staff_read" ON "public"."products"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.shop_memberships sm
  WHERE ((sm.user_id = ( SELECT auth.uid() AS uid)) AND (sm.is_active = true)))));

CREATE POLICY "profiles_self_read" ON "public"."profiles"
  FOR SELECT
  TO "authenticated"
  USING ((id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "receipts_member_read" ON "public"."receipts"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.sales s
  WHERE ((s.id = receipts.sale_id) AND public.is_shop_member(s.shop_id)))));

CREATE POLICY "sale_items_member_read" ON "public"."sale_items"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.sales s
  WHERE ((s.id = sale_items.sale_id) AND public.is_shop_member(s.shop_id)))));

CREATE POLICY "Shop members can view sales" ON "public"."sales"
  FOR SELECT
  TO "authenticated"
  USING (public.is_shop_member(shop_id));

CREATE POLICY "sales_member_read" ON "public"."sales"
  FOR SELECT
  TO "authenticated"
  USING (public.is_shop_member(shop_id));

CREATE POLICY "shop_members_view_locations" ON "public"."shop_locations"
  FOR SELECT
  TO "authenticated"
  USING (public.is_shop_member(shop_id));

CREATE POLICY "Users can read their own shop memberships" ON "public"."shop_memberships"
  FOR SELECT
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "memberships_self_read" ON "public"."shop_memberships"
  FOR SELECT
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Members can read their assigned shops" ON "public"."shops"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.shop_memberships sm
  WHERE ((sm.shop_id = shops.id) AND (sm.user_id = ( SELECT auth.uid() AS uid)) AND (sm.is_active = true)))));

CREATE POLICY "shops_member_read" ON "public"."shops"
  FOR SELECT
  TO "authenticated"
  USING (public.is_shop_member(id));

CREATE POLICY "Shop members can view stock movements" ON "public"."stock_movements"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.shop_memberships sm
  WHERE ((sm.shop_id = stock_movements.shop_id) AND (sm.user_id = ( SELECT auth.uid() AS uid)) AND (sm.is_active = true)))));

CREATE POLICY "stock_movements_member_read" ON "public"."stock_movements"
  FOR SELECT
  TO "authenticated"
  USING (public.is_shop_member(shop_id));

CREATE POLICY "shop_members_view_transfer_items" ON "public"."stock_transfer_items"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.stock_transfers t
  WHERE ((t.id = stock_transfer_items.transfer_id) AND public.is_shop_member(t.shop_id)))));

CREATE POLICY "shop_members_view_transfers" ON "public"."stock_transfers"
  FOR SELECT
  TO "authenticated"
  USING (public.is_shop_member(shop_id));

CREATE EVENT TRIGGER "ensure_rls"
  ON ddl_command_end
  WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  EXECUTE FUNCTION "public"."rls_auto_enable"();

GRANT EXECUTE ON FUNCTION "public"."adjust_serialized_stock_status"(uuid, uuid, text, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."adjust_serialized_stock_status"(uuid, uuid, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."adjust_serialized_stock_status"(uuid, uuid, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."cancel_stock_transfer"(uuid, text) TO PUBLIC, "authenticated";

REVOKE ALL ON FUNCTION "public"."cancel_stock_transfer"(uuid, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."cancel_stock_transfer"(uuid, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."checkout_stagyon_sale"(jsonb, text, bigint, numeric, bigint, uuid, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."checkout_stagyon_sale"(jsonb, text, bigint, numeric, bigint, uuid, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."checkout_stagyon_sale"(jsonb, text, bigint, numeric, bigint, uuid, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."checkout_stagyon_sale"(jsonb, text, bigint, numeric, bigint, uuid, text, text, text) TO PUBLIC, "authenticated";

REVOKE ALL ON FUNCTION "public"."checkout_stagyon_sale"(jsonb, text, bigint, numeric, bigint, uuid, text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."checkout_stagyon_sale"(jsonb, text, bigint, numeric, bigint, uuid, text, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."complete_repair"(uuid, uuid, bigint, text, text, text, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."complete_repair"(uuid, uuid, bigint, text, text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."complete_repair"(uuid, uuid, bigint, text, text, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."confirm_stock_transfer"(uuid) TO PUBLIC, "authenticated";

REVOKE ALL ON FUNCTION "public"."confirm_stock_transfer"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."confirm_stock_transfer"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."correct_sale_payment"(uuid, uuid, bigint, text) TO PUBLIC, "authenticated";

REVOKE ALL ON FUNCTION "public"."correct_sale_payment"(uuid, uuid, bigint, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."correct_sale_payment"(uuid, uuid, bigint, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."deduct_quantity_stock"(uuid, uuid, integer, text, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."deduct_quantity_stock"(uuid, uuid, integer, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."deduct_quantity_stock"(uuid, uuid, integer, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."dispute_stock_transfer"(uuid, text) TO PUBLIC, "authenticated";

REVOKE ALL ON FUNCTION "public"."dispute_stock_transfer"(uuid, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."dispute_stock_transfer"(uuid, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_laptop_history"(uuid, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."get_laptop_history"(uuid, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_laptop_history"(uuid, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_shop_employees"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."get_shop_employees"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_shop_employees"(uuid) TO "postgres";

REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."has_shop_role"(uuid, text[]) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."has_shop_role"(uuid, text[]) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."has_shop_role"(uuid, text[]) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_shop_member"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."is_shop_member"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_shop_member"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."manage_shop_employee"(uuid, uuid, text, boolean) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."manage_shop_employee"(uuid, uuid, text, boolean) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."manage_shop_employee"(uuid, uuid, text, boolean) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."open_repair"(uuid, uuid, text, uuid, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."open_repair"(uuid, uuid, text, uuid, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."open_repair"(uuid, uuid, text, uuid, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."process_serialized_return"(uuid, uuid, uuid, text, text, bigint, text, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."process_serialized_return"(uuid, uuid, uuid, text, text, bigint, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."process_serialized_return"(uuid, uuid, uuid, text, text, bigint, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."receive_quantity_stock"(uuid, uuid, integer, bigint, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."receive_quantity_stock"(uuid, uuid, integer, bigint, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."receive_quantity_stock"(uuid, uuid, integer, bigint, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."receive_serialized_stock"(text, uuid, text[], text, bigint, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."receive_serialized_stock"(text, uuid, text[], text, bigint, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."receive_serialized_stock"(text, uuid, text[], text, bigint, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."record_sale_payment"(uuid, uuid, text, bigint, text, text, text, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."record_sale_payment"(uuid, uuid, text, bigint, text, text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."record_sale_payment"(uuid, uuid, text, bigint, text, text, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."request_stock_transfer"(uuid, uuid, uuid, uuid[], text) TO PUBLIC, "authenticated";

REVOKE ALL ON FUNCTION "public"."request_stock_transfer"(uuid, uuid, uuid, uuid[], text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."request_stock_transfer"(uuid, uuid, uuid, uuid[], text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."reverse_sale_payment"(uuid, uuid, text) TO PUBLIC;

REVOKE ALL ON FUNCTION "public"."reverse_sale_payment"(uuid, uuid, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."reverse_sale_payment"(uuid, uuid, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."rls_auto_enable"() TO PUBLIC;

REVOKE ALL ON FUNCTION "public"."rls_auto_enable"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."rls_auto_enable"() TO "postgres";

REVOKE ALL ON FUNCTION "public"."set_updated_at"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_updated_at"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."update_repair_status"(uuid, uuid, text, text, text, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."update_repair_status"(uuid, uuid, text, text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."update_repair_status"(uuid, uuid, text, text, text, text) TO "postgres";

REVOKE ALL ON TABLE "public"."audit_logs" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."audit_logs" TO "anon";

REVOKE ALL ON TABLE "public"."audit_logs" FROM "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."audit_logs" TO "authenticated";

REVOKE ALL ON TABLE "public"."audit_logs" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."audit_logs" TO "postgres";

REVOKE ALL ON TABLE "public"."audit_logs" FROM "service_role";

GRANT INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."audit_logs" TO "service_role";

REVOKE ALL ON TABLE "public"."customers" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."customers" TO "anon";

REVOKE ALL ON TABLE "public"."customers" FROM "authenticated";

GRANT INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."customers" TO "authenticated";

REVOKE ALL ON TABLE "public"."customers" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."customers" TO "postgres";

REVOKE ALL ON TABLE "public"."customers" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."customers" TO "service_role";

REVOKE ALL ON TABLE "public"."inventory" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."inventory" TO "anon";

REVOKE ALL ON TABLE "public"."inventory" FROM "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."inventory" TO "authenticated";

REVOKE ALL ON TABLE "public"."inventory" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."inventory" TO "postgres";

REVOKE ALL ON TABLE "public"."inventory" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."inventory" TO "service_role";

REVOKE ALL ON TABLE "public"."inventory_units" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."inventory_units" TO "anon";

REVOKE ALL ON TABLE "public"."inventory_units" FROM "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."inventory_units" TO "authenticated";

REVOKE ALL ON TABLE "public"."inventory_units" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."inventory_units" TO "postgres";

REVOKE ALL ON TABLE "public"."inventory_units" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."inventory_units" TO "service_role";

REVOKE ALL ON TABLE "public"."payments" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."payments" TO "anon";

REVOKE ALL ON TABLE "public"."payments" FROM "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."payments" TO "authenticated";

REVOKE ALL ON TABLE "public"."payments" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."payments" TO "postgres";

REVOKE ALL ON TABLE "public"."payments" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."payments" TO "service_role";

REVOKE ALL ON TABLE "public"."products" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."products" TO "anon";

REVOKE ALL ON TABLE "public"."products" FROM "authenticated";

GRANT INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."products" TO "authenticated";

REVOKE ALL ON TABLE "public"."products" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."products" TO "postgres";

REVOKE ALL ON TABLE "public"."products" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."products" TO "service_role";

REVOKE ALL ON TABLE "public"."profiles" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."profiles" TO "anon";

REVOKE ALL ON TABLE "public"."profiles" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."profiles" TO "authenticated";

REVOKE ALL ON TABLE "public"."profiles" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "service_role";

REVOKE ALL ON TABLE "public"."receipts" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."receipts" TO "anon";

REVOKE ALL ON TABLE "public"."receipts" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."receipts" TO "authenticated";

REVOKE ALL ON TABLE "public"."receipts" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."receipts" TO "postgres";

REVOKE ALL ON TABLE "public"."receipts" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."receipts" TO "service_role";

REVOKE ALL ON TABLE "public"."repairs" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."repairs" TO "anon";

REVOKE ALL ON TABLE "public"."repairs" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."repairs" TO "authenticated";

REVOKE ALL ON TABLE "public"."repairs" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."repairs" TO "postgres";

REVOKE ALL ON TABLE "public"."repairs" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."repairs" TO "service_role";

REVOKE ALL ON TABLE "public"."return_items" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."return_items" TO "anon";

REVOKE ALL ON TABLE "public"."return_items" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."return_items" TO "authenticated";

REVOKE ALL ON TABLE "public"."return_items" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."return_items" TO "postgres";

REVOKE ALL ON TABLE "public"."return_items" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."return_items" TO "service_role";

REVOKE ALL ON TABLE "public"."returns" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."returns" TO "anon";

REVOKE ALL ON TABLE "public"."returns" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."returns" TO "authenticated";

REVOKE ALL ON TABLE "public"."returns" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."returns" TO "postgres";

REVOKE ALL ON TABLE "public"."returns" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."returns" TO "service_role";

REVOKE ALL ON TABLE "public"."sale_items" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."sale_items" TO "anon";

REVOKE ALL ON TABLE "public"."sale_items" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."sale_items" TO "authenticated";

REVOKE ALL ON TABLE "public"."sale_items" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."sale_items" TO "postgres";

REVOKE ALL ON TABLE "public"."sale_items" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."sale_items" TO "service_role";

REVOKE ALL ON TABLE "public"."sales" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."sales" TO "anon";

REVOKE ALL ON TABLE "public"."sales" FROM "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."sales" TO "authenticated";

REVOKE ALL ON TABLE "public"."sales" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."sales" TO "postgres";

REVOKE ALL ON TABLE "public"."sales" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."sales" TO "service_role";

REVOKE ALL ON TABLE "public"."shop_locations" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."shop_locations" TO "anon";

REVOKE ALL ON TABLE "public"."shop_locations" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."shop_locations" TO "authenticated";

REVOKE ALL ON TABLE "public"."shop_locations" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."shop_locations" TO "postgres";

REVOKE ALL ON TABLE "public"."shop_locations" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."shop_locations" TO "service_role";

REVOKE ALL ON TABLE "public"."shop_memberships" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."shop_memberships" TO "anon";

REVOKE ALL ON TABLE "public"."shop_memberships" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."shop_memberships" TO "authenticated";

REVOKE ALL ON TABLE "public"."shop_memberships" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."shop_memberships" TO "postgres";

REVOKE ALL ON TABLE "public"."shop_memberships" FROM "service_role";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."shop_memberships" TO "service_role";

REVOKE ALL ON TABLE "public"."shops" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."shops" TO "anon";

REVOKE ALL ON TABLE "public"."shops" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."shops" TO "authenticated";

REVOKE ALL ON TABLE "public"."shops" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."shops" TO "postgres";

REVOKE ALL ON TABLE "public"."shops" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."shops" TO "service_role";

REVOKE ALL ON TABLE "public"."stock_movements" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."stock_movements" TO "anon";

REVOKE ALL ON TABLE "public"."stock_movements" FROM "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."stock_movements" TO "authenticated";

REVOKE ALL ON TABLE "public"."stock_movements" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."stock_movements" TO "postgres";

REVOKE ALL ON TABLE "public"."stock_movements" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."stock_movements" TO "service_role";

REVOKE ALL ON TABLE "public"."stock_transfer_items" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."stock_transfer_items" TO "anon";

REVOKE ALL ON TABLE "public"."stock_transfer_items" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."stock_transfer_items" TO "authenticated";

REVOKE ALL ON TABLE "public"."stock_transfer_items" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."stock_transfer_items" TO "postgres";

REVOKE ALL ON TABLE "public"."stock_transfer_items" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."stock_transfer_items" TO "service_role";

REVOKE ALL ON TABLE "public"."stock_transfers" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."stock_transfers" TO "anon";

REVOKE ALL ON TABLE "public"."stock_transfers" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."stock_transfers" TO "authenticated";

REVOKE ALL ON TABLE "public"."stock_transfers" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."stock_transfers" TO "postgres";

REVOKE ALL ON TABLE "public"."stock_transfers" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."stock_transfers" TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLES TO "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLES TO "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLES TO "service_role";

