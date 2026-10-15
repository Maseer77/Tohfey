-- ==============================================================================
-- TOHFEY — SECURE ORDER TRACKING RPC & ANONYMOUS LOOKUP
-- ==============================================================================
-- Allows customers to track their order status using their Order ID
-- without exposing private internal admin notes or sensitive credentials.
-- Safe to run more than once.
-- ==============================================================================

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

    -- Return order details safe for public tracking
    RETURN jsonb_build_object(
        'id',                   v_order.id,
        'customer_name',        v_order.customer_name,
        'delivery_city',        v_order.delivery_city,
        'delivery_date',        v_order.delivery_date,
        'product_name',         v_order.product_name,
        'product_category',     v_order.product_category,
        'quantity',             v_order.quantity,
        'total_amount',         v_order.total_amount,
        'payment_method',       v_order.payment_method,
        'status',               v_order.status,
        'status_history',       v_order.status_history,
        'created_at',           v_order.created_at,
        'updated_at',           v_order.updated_at
    );
END;
$$;

-- Grant execution to anon (customers) and authenticated (staff)
REVOKE ALL ON FUNCTION public.track_order(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_order(text) TO anon, authenticated;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
