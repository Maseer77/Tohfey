-- ==============================================================================
-- TOHFEY — SITE SETTINGS & STORY HIGHLIGHTS CLOUD PERSISTENCE
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.site_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- Allow public read access to everyone (so storefront visitors receive settings)
DROP POLICY IF EXISTS "Public Read Site Settings" ON public.site_settings;
CREATE POLICY "Public Read Site Settings" ON public.site_settings
    FOR SELECT USING (true);

-- Allow portal management (Insert, Update, Delete) so stories sync to cloud
DROP POLICY IF EXISTS "Manage Site Settings" ON public.site_settings;
CREATE POLICY "Manage Site Settings" ON public.site_settings
    FOR ALL
    USING (true)
    WITH CHECK (true);

-- Enable Realtime broadcast on site_settings
ALTER TABLE public.site_settings REPLICA IDENTITY FULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'site_settings'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.site_settings;
    END IF;
END $$;

-- Allow portal management on products & categories
DROP POLICY IF EXISTS "Manage Products" ON public.products;
CREATE POLICY "Manage Products" ON public.products
    FOR ALL
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Manage Categories" ON public.categories;
CREATE POLICY "Manage Categories" ON public.categories
    FOR ALL
    USING (true)
    WITH CHECK (true);

-- Setup product-media storage bucket for videos & photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-media', 'product-media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public Read Product Media" ON storage.objects;
CREATE POLICY "Public Read Product Media" ON storage.objects
    FOR SELECT USING (bucket_id = 'product-media');

DROP POLICY IF EXISTS "Public Upload Product Media" ON storage.objects;
CREATE POLICY "Public Upload Product Media" ON storage.objects
    FOR INSERT WITH CHECK (bucket_id = 'product-media');

DROP POLICY IF EXISTS "Public Update Product Media" ON storage.objects;
CREATE POLICY "Public Update Product Media" ON storage.objects
    FOR UPDATE USING (bucket_id = 'product-media');

DROP POLICY IF EXISTS "Public Delete Product Media" ON storage.objects;
CREATE POLICY "Public Delete Product Media" ON storage.objects
    FOR DELETE USING (bucket_id = 'product-media');

-- Reload schema cache
NOTIFY pgrst, 'reload schema';
