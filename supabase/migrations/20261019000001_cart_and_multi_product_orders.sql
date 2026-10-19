-- ==============================================================================
-- TOHFEY — Cart System & Multi-Product Orders Support
-- ==============================================================================
-- Enables customers to order multiple products in a single checkout.
-- 1. Adds `items` JSONB column to public.orders.
-- 2. Upgrades `create_order(payload)` to validate and process multiple items
--    directly from the cart while maintaining 100% backward compatibility
--    with single-product and bespoke requests.
-- 3. Upgrades `track_order(p_order_id)` to include itemized product details.
-- ==============================================================================

-- 1. Add items column to orders if not present
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]'::jsonb;

-- 2. Adjust constraints for multi-item orders
DO $$
BEGIN
    -- Drop old quantity constraint if it was capped at 50
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_quantity_valid') THEN
        ALTER TABLE public.orders DROP CONSTRAINT orders_quantity_valid;
    END IF;
    ALTER TABLE public.orders ADD CONSTRAINT orders_quantity_valid
        CHECK (quantity BETWEEN 1 AND 250) NOT VALID;

    -- Adjust text limit constraint for product_name to allow multi-item summaries
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_text_limits') THEN
        ALTER TABLE public.orders DROP CONSTRAINT orders_text_limits;
    END IF;
    ALTER TABLE public.orders ADD CONSTRAINT orders_text_limits
        CHECK (
            char_length(customer_name)        <= 100  AND
            char_length(customer_phone)       <= 20   AND
            char_length(customer_email)       <= 254  AND
            char_length(delivery_address)     <= 500  AND
            char_length(delivery_city)        <= 100  AND
            char_length(special_instructions) <= 2000 AND
            char_length(product_name)         <= 1000 AND
            char_length(admin_notes)          <= 10000
        ) NOT VALID;
END $$;

-- 3. Upgrade create_order function
CREATE OR REPLACE FUNCTION public.create_order(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_now          timestamptz := now();
    v_today        date        := (now() AT TIME ZONE 'Asia/Kolkata')::date;

    v_name         text;
    v_phone        text;
    v_phone_digits text;
    v_email        text;
    v_address      text;
    v_city         text;
    v_date_txt     text;
    v_date         date;
    v_notes        text;
    v_payment      text;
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
                RAISE EXCEPTION 'Invalid product in order.';
            END IF;

            SELECT * INTO v_item_prod FROM public.products WHERE id = v_item_pid;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'An item in your cart is no longer available. Please refresh and check your cart.';
            END IF;

            v_item_qty := CASE WHEN coalesce(v_item->>'quantity', '') ~ '^\d{1,3}$'
                               THEN (v_item->>'quantity')::int ELSE 1 END;
            IF v_item_qty < 1 OR v_item_qty > 50 THEN
                RAISE EXCEPTION 'Item quantity must be between 1 and 50.';
            END IF;

            v_item_price := coalesce(v_item_prod.price, 0);
            v_item_total := v_item_price * v_item_qty;

            v_qty   := v_qty + v_item_qty;
            v_total := v_total + v_item_total;
            v_names_array := array_append(v_names_array, v_item_prod.name || ' (×' || v_item_qty || ')');

            -- Save verified item
            v_items_out := v_items_out || jsonb_build_object(
                'product_id',       v_item_prod.id,
                'product_name',     v_item_prod.name,
                'name',             v_item_prod.name,
                'product_price',    v_item_price,
                'price',            v_item_price,
                'product_category', coalesce(v_item_prod.category, ''),
                'quantity',         v_item_qty,
                'total_amount',     v_item_total
            );
        END LOOP;

        IF jsonb_array_length(v_items_out) = 0 THEN
            RAISE EXCEPTION 'Cart cannot be empty.';
        END IF;

        v_product_id := (v_items_out->0->>'product_id');
        v_category   := coalesce(v_items_out->0->>'product_category', 'Curated');
        v_prod_name  := left(array_to_string(v_names_array, ', '), 990);
        v_price      := v_total;

    -- ---- CASE B: SINGLE CATALOG PRODUCT ORDER ----
    ELSIF v_product_id IS NOT NULL THEN
        SELECT * INTO v_product FROM public.products WHERE id = v_product_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Sorry, this item is no longer available. Please refresh the page and try again.';
        END IF;

        IF v_email = '' THEN
            RAISE EXCEPTION 'Please enter your email address for order confirmation.';
        END IF;
        IF char_length(v_address) < 5 THEN
            RAISE EXCEPTION 'Please enter your full delivery address.';
        END IF;

        v_prod_name := v_product.name;
        v_price     := coalesce(v_product.price, 0);
        v_category  := coalesce(v_product.category, '');

        v_qty := CASE WHEN coalesce(payload->>'quantity', '') ~ '^\d{1,3}$'
                      THEN (payload->>'quantity')::int ELSE 1 END;
        IF v_qty < 1 OR v_qty > 50 THEN
            RAISE EXCEPTION 'Quantity must be between 1 and 50.';
        END IF;

        v_total := v_price * v_qty;

        v_items_out := jsonb_build_array(jsonb_build_object(
            'product_id',       v_product.id,
            'product_name',     v_product.name,
            'name',             v_product.name,
            'product_price',    v_price,
            'price',            v_price,
            'product_category', v_category,
            'quantity',         v_qty,
            'total_amount',     v_total
        ));

    -- ---- CASE C: BESPOKE / CUSTOM CONSULTATION ----
    ELSE
        v_category  := left(btrim(coalesce(payload->>'product_category', '')), 100);
        v_prod_name := 'Bespoke Tohfa (' || coalesce(nullif(v_category, ''), 'Custom') || ')';
        v_price     := 0;
        v_qty       := 1;
        v_total     := 0;
        v_items_out := jsonb_build_array(jsonb_build_object(
            'product_id',       null,
            'product_name',     v_prod_name,
            'name',             v_prod_name,
            'product_price',    0,
            'price',            0,
            'product_category', v_category,
            'quantity',         1,
            'total_amount',     0
        ));
    END IF;

    -- ---- database-level rate limits ----
    IF (
        SELECT count(*) FROM public.orders
        WHERE created_at > v_now - interval '1 hour'
          AND regexp_replace(customer_phone, '\D', '', 'g') = v_phone_digits
    ) >= 8 THEN
        RAISE EXCEPTION 'Too many orders from this phone number. Please contact us on WhatsApp to place more orders.';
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
                payment_method, product_id, product_name, product_price, product_category,
                quantity, total_amount, items, status, admin_notes, status_history,
                created_at, updated_at
            ) VALUES (
                v_id, v_name, v_phone, v_email,
                v_address, v_city, v_date::text, v_notes,
                v_payment, v_product_id, v_prod_name, v_price, v_category,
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
        'id',               v_id,
        'product_name',     v_prod_name,
        'product_price',    v_price,
        'product_category', v_category,
        'quantity',         v_qty,
        'total_amount',     v_total,
        'items',            v_items_out,
        'payment_method',   v_payment,
        'delivery_city',    v_city,
        'delivery_date',    v_date::text,
        'status',           'pending',
        'created_at',       v_now
    );
END;
$$;

REVOKE ALL ON FUNCTION public.create_order(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order(jsonb) TO anon, authenticated;

-- 4. Upgrade track_order function to return items
CREATE OR REPLACE FUNCTION public.track_order(p_order_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_order public.orders%ROWTYPE;
    v_clean_id text;
BEGIN
    IF p_order_id IS NULL OR btrim(p_order_id) = '' THEN
        RETURN NULL;
    END IF;

    v_clean_id := upper(btrim(p_order_id));

    SELECT * INTO v_order 
    FROM public.orders 
    WHERE upper(btrim(id)) = v_clean_id;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    RETURN jsonb_build_object(
        'id',                   v_order.id,
        'customer_name',        v_order.customer_name,
        'delivery_city',        v_order.delivery_city,
        'delivery_date',        v_order.delivery_date,
        'product_name',         v_order.product_name,
        'product_category',     v_order.product_category,
        'quantity',             v_order.quantity,
        'total_amount',         v_order.total_amount,
        'items',                coalesce(v_order.items, '[]'::jsonb),
        'payment_method',       v_order.payment_method,
        'status',               v_order.status,
        'status_history',       v_order.status_history,
        'created_at',           v_order.created_at,
        'updated_at',           v_order.updated_at
    );
END;
$$;

REVOKE ALL ON FUNCTION public.track_order(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_order(text) TO anon, authenticated;

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';
