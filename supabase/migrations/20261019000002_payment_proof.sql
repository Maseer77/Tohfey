-- ============================================================================
-- TOHFEY — Migration: Add Payment Proof URL & Update create_order RPC
-- Date: 2026-10-19
-- ============================================================================

-- 1. Add payment_proof_url column to public.orders table
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_proof_url TEXT DEFAULT '';

-- 2. Update create_order RPC to support payment_proof_url
CREATE OR REPLACE FUNCTION public.create_order(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_name         text;
    v_phone        text;
    v_phone_digits text;
    v_email        text;
    v_address      text;
    v_city         text;
    v_date_txt     text;
    v_today        date := (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date;
    v_now          timestamptz := CURRENT_TIMESTAMP;
    v_date         date;
    v_notes        text;
    v_payment      text;
    v_proof        text;
    v_qty          int := 0;
    v_product_id   text;

    v_product      public.products%ROWTYPE;
    v_prod_name    text := '';
    v_price        numeric(10, 2) := 0;
    v_category     text := '';
    v_total        numeric(10, 2) := 0;

    v_items_in     jsonb;
    v_items_out    jsonb := '[]'::jsonb;
    v_item         jsonb;
    v_item_pid     text;
    v_item_qty     int;
    v_item_prod    public.products%ROWTYPE;
    v_item_price   numeric(10, 2);
    v_item_total   numeric(10, 2);
    v_names_array  text[] := ARRAY[]::text[];

    v_id           text;
    v_attempt      int := 0;
BEGIN
    IF payload IS NULL OR jsonb_typeof(payload) <> 'object' THEN
        RAISE EXCEPTION 'Invalid order request.';
    END IF;

    -- ---- read + trim common customer fields ----
    v_name       := btrim(coalesce(payload->>'customer_name', ''));
    v_phone      := btrim(coalesce(payload->>'customer_phone', ''));
    v_email      := btrim(coalesce(payload->>'customer_email', ''));
    v_address    := btrim(coalesce(payload->>'delivery_address', ''));
    v_city       := btrim(coalesce(payload->>'delivery_city', ''));
    v_date_txt   := btrim(coalesce(payload->>'delivery_date', ''));
    v_notes      := btrim(coalesce(payload->>'special_instructions', ''));
    v_payment    := lower(btrim(coalesce(payload->>'payment_method', 'cod')));
    v_proof      := btrim(coalesce(payload->>'payment_proof_url', ''));
    v_product_id := nullif(btrim(coalesce(payload->>'product_id', '')), '');
    v_items_in   := payload->'items';

    -- ---- customer details validation ----
    IF char_length(v_name) < 2 OR char_length(v_name) > 100 THEN
        RAISE EXCEPTION 'Please enter your full name (2-100 characters).';
    END IF;

    v_phone_digits := regexp_replace(v_phone, '\D', '', 'g');
    IF char_length(v_phone) > 20 OR char_length(v_phone_digits) NOT BETWEEN 10 AND 15 THEN
        RAISE EXCEPTION 'Please enter a valid phone number (10-15 digits).';
    END IF;

    IF v_email <> '' AND (
        char_length(v_email) > 254 OR
        v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    ) THEN
        RAISE EXCEPTION 'Please enter a valid email address.';
    END IF;

    IF char_length(v_city) < 2 OR char_length(v_city) > 100 THEN
        RAISE EXCEPTION 'Please enter your delivery city.';
    END IF;

    IF char_length(v_address) > 500 THEN
        RAISE EXCEPTION 'Delivery address is too long (max 500 characters).';
    END IF;

    IF char_length(v_notes) > 2000 THEN
        RAISE EXCEPTION 'Your notes are too long (max 2000 characters).';
    END IF;

    IF char_length(v_proof) > 10000 THEN
        RAISE EXCEPTION 'Payment proof reference is too long.';
    END IF;

    -- ---- delivery date: YYYY-MM-DD, not in the past, within one year ----
    IF v_date_txt !~ '^\d{4}-\d{2}-\d{2}$' THEN
        RAISE EXCEPTION 'Please choose a valid delivery date.';
    END IF;
    BEGIN
        v_date := v_date_txt::date;
    EXCEPTION WHEN others THEN
        RAISE EXCEPTION 'Please choose a valid delivery date.';
    END;
    IF v_date < v_today - 1 OR v_date > v_today + 365 THEN
        RAISE EXCEPTION 'Delivery date must be today or later, within the next year.';
    END IF;

    -- ---- payment method ----
    IF v_payment NOT IN ('cod', 'online') THEN
        v_payment := 'cod';
    END IF;

    -- ---- CASE A: MULTI-ITEM CART ORDER ----
    IF v_items_in IS NOT NULL AND jsonb_typeof(v_items_in) = 'array' AND jsonb_array_length(v_items_in) > 0 THEN
        IF v_email = '' THEN
            RAISE EXCEPTION 'Please enter your email address for order confirmation.';
        END IF;
        IF char_length(v_address) < 5 THEN
            RAISE EXCEPTION 'Please enter your full delivery address.';
        END IF;

        FOR v_item IN SELECT * FROM jsonb_array_elements(v_items_in)
        LOOP
            v_item_pid := nullif(btrim(coalesce(v_item->>'product_id', v_item->>'id', '')), '');
            IF v_item_pid IS NULL THEN
                CONTINUE;
            END IF;

            v_item_qty := coalesce((v_item->>'quantity')::int, 1);
            IF v_item_qty < 1 THEN
                v_item_qty := 1;
            ELSIF v_item_qty > 50 THEN
                v_item_qty := 50;
            END IF;

            SELECT * INTO v_item_prod FROM public.products WHERE id = v_item_pid;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'One of the items in your cart is no longer available.';
            END IF;

            v_item_price := coalesce(v_item_prod.price, 0);
            v_item_total := v_item_price * v_item_qty;
            v_qty        := v_qty + v_item_qty;
            v_total      := v_total + v_item_total;
            v_names_array := array_append(v_names_array, v_item_prod.name || ' (×' || v_item_qty || ')');

            v_items_out := v_items_out || jsonb_build_array(jsonb_build_object(
                'product_id',       v_item_prod.id,
                'product_name',     v_item_prod.name,
                'name',             v_item_prod.name,
                'product_price',    v_item_price,
                'price',            v_item_price,
                'product_category', coalesce(v_item_prod.category, ''),
                'category',         coalesce(v_item_prod.category, ''),
                'quantity',         v_item_qty,
                'total_amount',     v_item_total
            ));
        END LOOP;

        IF jsonb_array_length(v_items_out) = 0 THEN
            RAISE EXCEPTION 'Your order contains no valid products. Please select a product.';
        END IF;

        v_prod_name := array_to_string(v_names_array, ', ');
        v_category  := 'Curated Collection';
        v_price     := v_total;

    -- ---- CASE B: SINGLE-ITEM ORDER ----
    ELSE
        v_qty := coalesce((payload->>'quantity')::int, 1);
        IF v_qty < 1 THEN
            v_qty := 1;
        ELSIF v_qty > 50 THEN
            v_qty := 50;
        END IF;

        IF v_product_id IS NOT NULL THEN
            SELECT * INTO v_product FROM public.products WHERE id = v_product_id;
            IF NOT FOUND THEN
                v_prod_name := coalesce(nullif(btrim(coalesce(payload->>'product_name', '')), ''), 'Custom Tohfa');
                v_price     := 0;
                v_category  := coalesce(btrim(coalesce(payload->>'product_category', '')), '');
            ELSE
                v_prod_name := v_product.name;
                v_price     := coalesce(v_product.price, 0);
                v_category  := coalesce(v_product.category, '');
            END IF;
        ELSE
            v_prod_name := coalesce(nullif(btrim(coalesce(payload->>'product_name', '')), ''), 'Custom Tohfa');
            v_price     := 0;
            v_category  := coalesce(btrim(coalesce(payload->>'product_category', '')), '');
        END IF;

        IF char_length(v_prod_name) > 200 THEN
            v_prod_name := substr(v_prod_name, 1, 200);
        END IF;
        IF char_length(v_category) > 100 THEN
            v_category := substr(v_category, 1, 100);
        END IF;

        v_total := v_price * v_qty;

        v_items_out := jsonb_build_array(jsonb_build_object(
            'product_id',       v_product_id,
            'product_name',     v_prod_name,
            'name',             v_prod_name,
            'product_price',    v_price,
            'price',            v_price,
            'product_category', v_category,
            'category',         v_category,
            'quantity',         v_qty,
            'total_amount',     v_total
        ));
    END IF;

    -- ---- Rate Limiting Safeguard ----
    IF (
        SELECT count(*) FROM public.orders
        WHERE (customer_phone = v_phone OR (v_email <> '' AND customer_email = v_email))
          AND created_at > v_now - interval '1 hour'
    ) >= 5 THEN
        RAISE EXCEPTION 'You have reached the maximum number of orders for this hour. Please contact us directly if you need further assistance.';
    END IF;

    IF (
        SELECT count(*) FROM public.orders
        WHERE created_at > v_now - interval '1 minute'
    ) >= 30 THEN
        RAISE EXCEPTION 'We are receiving a lot of requests right now. Please try again in a minute.';
    END IF;

    -- ---- insert into public.orders ----
    LOOP
        v_attempt := v_attempt + 1;
        v_id := 'TF-' || to_char(v_now AT TIME ZONE 'Asia/Kolkata', 'YYMMDD') || '-' ||
                upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
        BEGIN
            INSERT INTO public.orders (
                id, customer_name, customer_phone, customer_email,
                delivery_address, delivery_city, delivery_date, special_instructions,
                payment_method, payment_proof_url, product_id, product_name, product_price, product_category,
                quantity, total_amount, items, status, admin_notes, status_history,
                created_at, updated_at
            ) VALUES (
                v_id, v_name, v_phone, v_email,
                v_address, v_city, v_date::text, v_notes,
                v_payment, v_proof, v_product_id, v_prod_name, v_price, v_category,
                v_qty, v_total, v_items_out, 'pending', '',
                jsonb_build_array(jsonb_build_object(
                    'status', 'pending',
                    'timestamp', v_now,
                    'note', 'Order placed by customer'
                )),
                v_now, v_now
            );
            EXIT;
        EXCEPTION WHEN unique_violation THEN
            IF v_attempt >= 5 THEN
                RAISE EXCEPTION 'Could not create your order. Please try again.';
            END IF;
        END;
    END LOOP;

    RETURN jsonb_build_object(
        'id',                 v_id,
        'product_name',       v_prod_name,
        'product_price',      v_price,
        'product_category',   v_category,
        'quantity',           v_qty,
        'total_amount',       v_total,
        'items',              v_items_out,
        'payment_method',     v_payment,
        'payment_proof_url',  v_proof,
        'delivery_city',      v_city,
        'delivery_date',      v_date::text,
        'status',             'pending',
        'created_at',         v_now
    );
END;
$$;

REVOKE ALL ON FUNCTION public.create_order(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order(jsonb) TO anon, authenticated;

-- 3. Upgrade track_order function to also return payment_proof_url
CREATE OR REPLACE FUNCTION public.track_order(p_order_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_order public.orders%ROWTYPE;
BEGIN
    IF p_order_id IS NULL OR btrim(p_order_id) = '' THEN
        RETURN NULL;
    END IF;

    SELECT * INTO v_order
    FROM public.orders
    WHERE upper(btrim(id)) = upper(btrim(p_order_id));

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    RETURN jsonb_build_object(
        'id',                   v_order.id,
        'status',               v_order.status,
        'product_name',         v_order.product_name,
        'product_price',        v_order.product_price,
        'quantity',             v_order.quantity,
        'total_amount',         v_order.total_amount,
        'items',                coalesce(v_order.items, '[]'::jsonb),
        'payment_method',       v_order.payment_method,
        'payment_proof_url',    coalesce(v_order.payment_proof_url, ''),
        'delivery_city',        v_order.delivery_city,
        'delivery_date',        v_order.delivery_date,
        'customer_name',        substr(v_order.customer_name, 1, 1) || '***',
        'status_history',       coalesce(v_order.status_history, '[]'::jsonb),
        'created_at',           v_order.created_at,
        'updated_at',           v_order.updated_at
    );
END;
$$;

REVOKE ALL ON FUNCTION public.track_order(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_order(text) TO anon, authenticated;
