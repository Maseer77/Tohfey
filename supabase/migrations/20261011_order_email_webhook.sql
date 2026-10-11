-- ==============================================================================
-- TOHFEY — Database Webhook for Order Confirmation Emails
-- ==============================================================================
-- Run this in Supabase SQL Editor AFTER deploying the Edge Function.
-- This creates a webhook trigger that fires on every new order INSERT,
-- calling the send-order-email Edge Function automatically.
-- ==============================================================================

-- Enable the pg_net extension (for making HTTP calls from PostgreSQL)
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Enable the supabase_functions schema hook (for database webhooks)
CREATE EXTENSION IF NOT EXISTS http WITH SCHEMA extensions;

-- Create or replace the trigger function
CREATE OR REPLACE FUNCTION public.notify_order_email()
RETURNS TRIGGER AS $$
DECLARE
  payload JSONB;
  edge_function_url TEXT;
  service_role_key TEXT;
BEGIN
  -- Build the webhook payload matching Supabase webhook format
  payload := jsonb_build_object(
    'type', 'INSERT',
    'table', 'orders',
    'schema', 'public',
    'record', row_to_json(NEW)::jsonb,
    'old_record', NULL
  );

  -- Get your Supabase project URL from the config
  -- Replace YOUR_PROJECT_REF with your actual project reference (e.g., jkscxwmiftidokiwbuzu)
  edge_function_url := 'https://jkscxwmiftidokiwbuzu.supabase.co/functions/v1/send-order-email';

  -- Get the service role key from vault (or hardcode for testing ONLY)
  -- In production, store this in Supabase Vault: 
  --   SELECT vault.create_secret('your-service-role-key', 'service_role_key');
  service_role_key := current_setting('app.settings.service_role_key', true);

  -- Make async HTTP POST to the Edge Function
  PERFORM extensions.http_post(
    edge_function_url,
    payload::text,
    'application/json'
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS on_order_created_send_email ON public.orders;

-- Create the trigger — fires AFTER INSERT on every new order
CREATE TRIGGER on_order_created_send_email
  AFTER INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_order_email();
