-- ==============================================================================
-- TOHFEY — Order e-mail webhook (FIXED)
-- ==============================================================================
-- What was wrong before
--   1. It called extensions.http_post(...) — that function does not exist, so
--      the trigger never sent anything (and could even break order inserts).
--   2. It sent NO authentication; the Edge Function was open to the internet
--      (verify_jwt = false), so anyone could make it e-mail anybody.
--   3. The project URL was hard-coded.
--
-- How it works now
--   INSERT on public.orders  ->  trigger  ->  pg_net (net.http_post)
--     -> Edge Function `send-order-email`, with header  x-webhook-secret
--   * The URL and the shared secret live in Supabase Vault (never in code).
--   * The Edge Function rejects every request whose secret does not match.
--   * If anything goes wrong the trigger only logs a WARNING — a customer's
--     order is NEVER lost because an e-mail failed.
--
-- ONE-TIME SETUP (run once in the SQL editor, with YOUR values):
--
--   select vault.create_secret('https://YOUR-PROJECT-REF.supabase.co', 'project_url');
--   select vault.create_secret('PASTE-A-LONG-RANDOM-STRING-HERE',      'order_webhook_secret');
--
--   (generate the random string with e.g.  openssl rand -hex 32 )
--   Then give the SAME string to the Edge Function — see SECURITY_FIXES.md.
--   To rotate later:  select vault.update_secret(id, 'new value') from
--   vault.secrets where name = 'order_webhook_secret';
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS supabase_vault;

-- Remove the old, broken trigger/function first
DROP TRIGGER IF EXISTS on_order_created_send_email ON public.orders;
DROP FUNCTION IF EXISTS public.notify_order_email();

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
    SELECT decrypted_secret INTO v_url
      FROM vault.decrypted_secrets WHERE name = 'project_url' LIMIT 1;
    SELECT decrypted_secret INTO v_secret
      FROM vault.decrypted_secrets WHERE name = 'order_webhook_secret' LIMIT 1;

    IF v_url IS NULL OR v_secret IS NULL THEN
        RAISE WARNING 'notify_order_email: Vault secrets "project_url" / "order_webhook_secret" are missing - no e-mail sent for order %', NEW.id;
        RETURN NEW;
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
                       'x-webhook-secret', v_secret
                   ),
        timeout_milliseconds := 5000
    );

    RETURN NEW;
EXCEPTION WHEN OTHERS THEN
    -- Never block or roll back an order because the e-mail could not be queued.
    RAISE WARNING 'notify_order_email failed for order %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

-- Trigger functions must never be callable by API users
REVOKE ALL ON FUNCTION public.notify_order_email() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_order_created_send_email
    AFTER INSERT ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.notify_order_email();
