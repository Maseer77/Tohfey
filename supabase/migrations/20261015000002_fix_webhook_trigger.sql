-- ==============================================================================
-- TOHFEY — RELIABLE ORDER EMAIL WEBHOOK TRIGGER
-- ==============================================================================
-- Ensures notify_order_email() always fires on new orders even if Vault secrets
-- are not yet configured, falling back to the project URL.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.notify_order_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, vault, pg_temp
AS $$
DECLARE
    v_url    text;
    v_secret text;
BEGIN
    BEGIN
        SELECT decrypted_secret INTO v_url
          FROM vault.decrypted_secrets WHERE name = 'project_url' LIMIT 1;
    EXCEPTION WHEN others THEN
        v_url := NULL;
    END;

    BEGIN
        SELECT decrypted_secret INTO v_secret
          FROM vault.decrypted_secrets WHERE name = 'order_webhook_secret' LIMIT 1;
    EXCEPTION WHEN others THEN
        v_secret := NULL;
    END;

    -- Fallback to the project URL if vault secret is not yet set
    IF v_url IS NULL OR btrim(v_url) = '' THEN
        v_url := 'https://jkscxwmiftidokiwbuzu.supabase.co';
    END IF;

    PERFORM net.http_post(
        url     := rtrim(v_url, '/') || '/functions/v1/send-order-email',
        body    := jsonb_build_object(
                       'type',       'INSERT',
                       'table',      'orders',
                       'schema',     'public',
                       'record',     to_jsonb(NEW),
                       'old_record', NULL
                   ),
        headers := jsonb_build_object(
                       'Content-Type',     'application/json',
                       'x-webhook-secret', coalesce(v_secret, '')
                   ),
        timeout_milliseconds := 5000
    );

    RETURN NEW;
EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_order_email failed for order %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

-- Trigger definition
DROP TRIGGER IF EXISTS on_order_created_send_email ON public.orders;

CREATE TRIGGER on_order_created_send_email
    AFTER INSERT ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.notify_order_email();
