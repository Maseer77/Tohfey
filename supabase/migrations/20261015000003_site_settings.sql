-- ==============================================================================
-- TOHFEY — SITE SETTINGS MIGRATION (CLOUD PERSISTENCE FOR BELT & BANNER CONFIGS)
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

-- Allow authenticated admins to insert/update settings
DROP POLICY IF EXISTS "Manage Site Settings" ON public.site_settings;
CREATE POLICY "Manage Site Settings" ON public.site_settings
    FOR ALL TO authenticated
    USING (true)
    WITH CHECK (true);

-- Insert default configuration for highlight belt if not present
INSERT INTO public.site_settings (key, value)
VALUES (
    'highlight_belt_config',
    '{
        "enabled": true,
        "title": "Curated Highlights & Specials",
        "subtitle": "Handcrafted keepsakes and limited-run artisanal creations, curated for unforgettable celebrations.",
        "badge": "ARTISANAL SPOTLIGHT",
        "speed": "normal"
    }'::jsonb
)
ON CONFLICT (key) DO NOTHING;
