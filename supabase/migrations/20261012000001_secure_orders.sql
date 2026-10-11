-- ==============================================================================
-- TOHFEY — SECURE ORDER CREATION  (fixes: customers could forge price/status)
-- ==============================================================================
-- Before: the browser INSERTed straight into public.orders with whatever price,
--         total and status it wanted (policy: WITH CHECK (true) for `anon`).
-- Now:    anonymous users can NOT touch the table. They call create_order(),
--         which re-reads the real price from public.products, validates every
--         field, rate-limits abuse, forces status = 'pending' and issues the id.
-- Safe to run more than once.
-- ==============================================================================

-- 1. Indexes used by the rate limiter ------------------------------------------
CREATE INDEX IF NOT EXISTS orders_created_at_idx
    ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS orders_customer_phone_idx
    ON public.orders (customer_phone, created_at DESC);

-- 2. Data-integrity constraints -----------------------------------------------
-- NOT VALID = enforced for every new/updated row, existing rows are left alone.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_status_valid') THEN
        ALTER TABLE public.orders ADD CONSTRAINT orders_status_valid
            CHECK (status IN ('pending','confirmed','preparing','shipped','delivered','cancelled')) NOT VALID;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_quantity_valid') THEN
        ALTER TABLE public.orders ADD CONSTRAINT orders_quantity_valid
            CHECK (quantity BETWEEN 1 AND 50) NOT VALID;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_payment_valid') THEN
        ALTER TABLE public.orders ADD CONSTRAINT orders_payment_valid
            CHECK (payment_method IN ('cod','online')) NOT VALID;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_amounts_valid') THEN
        ALTER TABLE public.orders ADD CONSTRAINT orders_amounts_valid
            CHECK (product_price >= 0 AND total_amount >= 0) NOT VALID;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_text_limits') THEN
        ALTER TABLE public.orders ADD CONSTRAINT orders_text_limits
            CHECK (
                char_length(customer_name)        <= 100  AND
                char_length(customer_phone)       <= 20   AND
                char_length(customer_email)       <= 254  AND
                char_length(delivery_address)     <= 500  AND
                char_length(delivery_city)        <= 100  AND
                char_length(special_instructions) <= 2000 AND
                char_length(product_name)         <= 200  AND
                char_length(admin_notes)          <= 10000
            ) NOT VALID;
    END IF;
END $$;

-- 3. Lock the table: no more direct public inserts ----------------------------
DROP POLICY IF EXISTS "Public Insert Orders" ON public.orders;
REVOKE INSERT, UPDATE, DELETE, SELECT ON public.orders FROM anon;

-- 4. The only way for customers to create an order ----------------------------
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
    v_qty          int;
    v_product_id   text;

    v_product      public.products%ROWTYPE;
    v_prod_name    text;
    v_price        numeric(10, 2);
    v_category     text;
    v_total        numeric(10, 2);

    v_id           text;
    v_attempt      int := 0;
BEGIN
    IF payload IS NULL OR jsonb_typeof(payload) <> 'object' THEN
        RAISE EXCEPTION 'Invalid order request.';
    END IF;

    -- ---- read + trim (prices / totals / status / id from the client are IGNORED) ----
    v_name       := btrim(coalesce(payload->>'customer_name', ''));
    v_phone      := btrim(coalesce(payload->>'customer_phone', ''));
    v_email      := btrim(coalesce(payload->>'customer_email', ''));
    v_address    := btrim(coalesce(payload->>'delivery_address', ''));
    v_city       := btrim(coalesce(payload->>'delivery_city', ''));
    v_date_txt   := btrim(coalesce(payload->>'delivery_date', ''));
    v_notes      := btrim(coalesce(payload->>'special_instructions', ''));
    v_payment    := lower(btrim(coalesce(payload->>'payment_method', 'cod')));
    v_product_id := nullif(btrim(coalesce(payload->>'product_id', '')), '');

    -- ---- customer details ----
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
    -- one day of slack so customers in earlier time zones are not rejected
    IF v_date < v_today - 1 OR v_date > v_today + 365 THEN
        RAISE EXCEPTION 'Delivery date must be today or later, within the next year.';
    END IF;

    -- ---- payment method ----
    IF v_payment NOT IN ('cod', 'online') THEN
        v_payment := 'cod';
    END IF;

    -- ---- product, price and quantity: decided HERE, never by the browser ----
    IF v_product_id IS NOT NULL THEN
        SELECT * INTO v_product FROM public.products WHERE id = v_product_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Sorry, this item is no longer available. Please refresh the page and try again.';
        END IF;

        -- catalog orders need an email (confirmation) and a street address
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
    ELSE
        -- Bespoke / custom request: always a free "consultation" (price 0, qty 1).
        -- The name is built by the server so a client cannot disguise a custom
        -- request as a real product.
        v_category  := left(btrim(coalesce(payload->>'product_category', '')), 100);
        v_prod_name := 'Bespoke Tohfa (' || coalesce(nullif(v_category, ''), 'Custom') || ')';
        v_price     := 0;
        v_qty       := 1;
    END IF;

    v_total := v_price * v_qty;

    -- ---- abuse protection (database-level rate limits) ----
    IF (
        SELECT count(*) FROM public.orders
        WHERE created_at > v_now - interval '1 hour'
          AND regexp_replace(customer_phone, '\D', '', 'g') = v_phone_digits
    ) >= 5 THEN
        RAISE EXCEPTION 'Too many orders from this phone number. Please contact us on WhatsApp to place more orders.';
    END IF;

    IF (
        SELECT count(*) FROM public.orders
        WHERE created_at > v_now - interval '1 minute'
    ) >= 20 THEN
        RAISE EXCEPTION 'We are receiving a lot of requests right now. Please try again in a minute.';
    END IF;

    -- ---- insert (server-issued id, forced status) ----
    LOOP
        v_attempt := v_attempt + 1;
        v_id := 'TF-' || to_char(v_now AT TIME ZONE 'Asia/Kolkata', 'YYMMDD') || '-' ||
                upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
        BEGIN
            INSERT INTO public.orders (
                id, customer_name, customer_phone, customer_email,
                delivery_address, delivery_city, delivery_date, special_instructions,
                payment_method, product_id, product_name, product_price, product_category,
                quantity, total_amount, status, admin_notes, status_history,
                created_at, updated_at
            ) VALUES (
                v_id, v_name, v_phone, v_email,
                v_address, v_city, v_date::text, v_notes,
                v_payment, v_product_id, v_prod_name, v_price, v_category,
                v_qty, v_total, 'pending', '',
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

    -- Return only what the customer needs (no other customers' data is ever exposed)
    RETURN jsonb_build_object(
        'id',               v_id,
        'product_name',     v_prod_name,
        'product_price',    v_price,
        'product_category', v_category,
        'quantity',         v_qty,
        'total_amount',     v_total,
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

-- Make PostgREST pick up the new function immediately
NOTIFY pgrst, 'reload schema';
