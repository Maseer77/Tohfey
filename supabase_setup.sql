-- ==============================================================================
-- TOHFEY — SUPABASE 1-CLICK CLOUD DATABASE & STORAGE SETUP
-- ==============================================================================
-- Instructions:
-- 1. Log in to your free Supabase Dashboard (https://supabase.com).
-- 2. Open the "SQL Editor" tab from the left sidebar.
-- 3. Click "New Query", paste this entire script, and click "Run".
-- ==============================================================================

-- 1. CATEGORIES TABLE
CREATE TABLE IF NOT EXISTS public.categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    icon TEXT DEFAULT '✨',
    description TEXT,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- Allow public read access to everyone
DROP POLICY IF EXISTS "Public Read Categories" ON public.categories;
CREATE POLICY "Public Read Categories" ON public.categories
    FOR SELECT USING (true);

-- Allow portal management (Insert, Update, Delete) — Authenticated users only
DROP POLICY IF EXISTS "Manage Categories" ON public.categories;
CREATE POLICY "Manage Categories" ON public.categories
    FOR ALL TO authenticated
    USING (true)
    WITH CHECK (true);


-- 2. PRODUCTS TABLE
CREATE TABLE IF NOT EXISTS public.products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price NUMERIC(10, 2) NOT NULL DEFAULT 0,
    badge TEXT,
    description TEXT,
    media JSONB DEFAULT '[]'::jsonb,
    is_highlighted BOOLEAN DEFAULT false,
    highlight_badge TEXT DEFAULT '',
    sort_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Ensure columns exist if table was already created
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_highlighted BOOLEAN DEFAULT false;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS highlight_badge TEXT DEFAULT '';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS original_price NUMERIC(10, 2) DEFAULT NULL;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS discount_percent INT DEFAULT NULL;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS discount_badge TEXT DEFAULT NULL;

-- Enable Row Level Security (RLS)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Allow public read access to everyone
DROP POLICY IF EXISTS "Public Read Products" ON public.products;
CREATE POLICY "Public Read Products" ON public.products
    FOR SELECT USING (true);

-- Allow portal management (Insert, Update, Delete) — Authenticated users only
DROP POLICY IF EXISTS "Manage Products" ON public.products;
CREATE POLICY "Manage Products" ON public.products
    FOR ALL TO authenticated
    USING (true)
    WITH CHECK (true);


-- 3. INITIAL SEED CATEGORIES
INSERT INTO public.categories (id, name, icon, description, sort_order)
VALUES
    ('hampers', 'Hampers', '🎁', 'Curated bespoke gift boxes for every memorable celebration', 1),
    ('bouquets', 'Bouquets', '💐', 'Artisanal everlasting blooms and handcrafted luxury floral creations', 2),
    ('nikahnama', 'Nikahnama', '📜', 'Custom Islamic marriage contracts with gold leaf foil & velvet cases', 3),
    ('keepsakes', 'Keepsakes', '✨', 'Personalized memory capsules, polaroid folios, and engraved treasures', 4)
ON CONFLICT (id) DO UPDATE 
SET name = EXCLUDED.name, icon = EXCLUDED.icon, description = EXCLUDED.description;


-- 4. INITIAL SEED PRODUCTS
INSERT INTO public.products (id, name, category, price, badge, description, media, sort_order)
VALUES
    (
        'hamper-signature-noir',
        'The Royal Velvet & Gold Hamper',
        'Hampers',
        3899,
        'Best Seller',
        'A lavish midnight velvet chest containing an 18K gold pendant, artisanal lavender soy candle, gold-trimmed thermal tumbler, hand-tied eternal botanicals, and bespoke embossed letter cards.',
        '[
            {"type": "image", "url": "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=1000&q=80", "caption": "Royal Velvet Hamper Overview"},
            {"type": "image", "url": "https://images.unsplash.com/photo-1513201099705-a9742e15a5ab?auto=format&fit=crop&w=1000&q=80", "caption": "Handcrafted Packaging Detail"},
            {"type": "video", "url": "https://assets.mixkit.co/videos/preview/mixkit-gift-wrapped-in-brown-paper-and-a-red-ribbon-42008-large.mp4", "caption": "Unboxing Teaser Video"}
        ]'::jsonb,
        1
    ),
    (
        'hamper-blush-romance',
        'Blush & Champagne Celebration Box',
        'Hampers',
        3250,
        'Popular',
        'Exquisite blush silk box loaded with hand-dipped chocolates, sparkling cider flute, rose quartz facial roller, and personalized photo accordion card.',
        '[
            {"type": "image", "url": "https://images.unsplash.com/photo-1512909006721-3d6018887383?auto=format&fit=crop&w=1000&q=80", "caption": "Blush Gift Box Presentation"},
            {"type": "image", "url": "https://images.unsplash.com/photo-1528740561666-dc2479dc08ab?auto=format&fit=crop&w=1000&q=80", "caption": "Gourmet Delights Inside"}
        ]'::jsonb,
        2
    ),
    (
        'hamper-gentlemans-craft',
        'The Executive Noir Grooming Hamper',
        'Hampers',
        4100,
        'Luxury',
        'Sleek matte obsidian gift chest featuring personalized Italian leather wallet, Sandalwood & Cedar cologne, stainless watch holder, and dark roast artisanal beans.',
        '[
            {"type": "image", "url": "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80", "caption": "Executive Hamper Suite"},
            {"type": "image", "url": "https://images.unsplash.com/photo-1621607512022-6aecc4fed814?auto=format&fit=crop&w=1000&q=80", "caption": "Bespoke Leather Accessories"}
        ]'::jsonb,
        3
    ),
    (
        'bouquet-crimson-velvet',
        'Eternal Crimson & Gold Preserved Bouquet',
        'Bouquets',
        2699,
        'Handcrafted',
        'Hand-bundled Colombian preserved crimson roses surrounded by golden baby’s breath and Italian ruscus. Maintains natural vibrancy for up to 3 years without watering.',
        '[
            {"type": "image", "url": "https://images.unsplash.com/photo-1561181286-d3fee7d55364?auto=format&fit=crop&w=1000&q=80", "caption": "Preserved Roses in Tohfey Satin Wrap"},
            {"type": "image", "url": "https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=1000&q=80", "caption": "Close-up of Golden Foliage"},
            {"type": "video", "url": "https://assets.mixkit.co/videos/preview/mixkit-hands-holding-a-bouquet-of-white-roses-42007-large.mp4", "caption": "Floral Handcrafted Showcase"}
        ]'::jsonb,
        4
    ),
    (
        'bouquet-meadow-whisper',
        'Pastel Meadow Silk & Dried Blossom Cascade',
        'Bouquets',
        2199,
        'Eco-Luxury',
        'Dreamy arrangement of dried lagurus (bunny tails), eucalyptus, champagne hydrangeas, and ivory gypsophila wrapped in textured Japanese cotton paper.',
        '[
            {"type": "image", "url": "https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1000&q=80", "caption": "Pastel Meadow Arrangement"},
            {"type": "image", "url": "https://images.unsplash.com/photo-1582794543139-8ac9cb0f7b11?auto=format&fit=crop&w=1000&q=80", "caption": "Delicate Botanical Textures"}
        ]'::jsonb,
        5
    ),
    (
        'nikah-royal-emerald',
        'Grand Ottoman Gold-Foil Nikahnama',
        'Nikahnama',
        4899,
        'Signature',
        'Exquisite Islamic marriage certificate embossed on 350 GSM handmade archival deckle-edge cotton paper with genuine 24K gold foil calligraphy, enclosed inside an embroidered emerald green velvet folio.',
        '[
            {"type": "image", "url": "https://images.unsplash.com/photo-1584824486509-112e4181ff6b?auto=format&fit=crop&w=1000&q=80", "caption": "Ottoman Gold Leaf Calligraphy"},
            {"type": "image", "url": "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1000&q=80", "caption": "Embroidered Velvet Presentation Box"},
            {"type": "image", "url": "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1000&q=80", "caption": "Custom Signature Quill & Ink Pen"}
        ]'::jsonb,
        6
    ),
    (
        'nikah-minimalist-ivory',
        'Minimalist Ivory & Blush Illuminated Contract',
        'Nikahnama',
        3600,
        'Bespoke',
        'Contemporary Thuluth calligraphy bordered with subtle blush watercolored arabesques, personalized with bride & groom signatures, family witness seals, and a clear acrylic floating stand.',
        '[
            {"type": "image", "url": "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1000&q=80", "caption": "Illuminated Arabesque Detailing"},
            {"type": "image", "url": "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1000&q=80", "caption": "Handmade Deckle-Edge Parchment"}
        ]'::jsonb,
        7
    ),
    (
        'keepsake-polaroid-vault',
        'Vintage Leatherette Polaroid Keepsake Album',
        'Keepsakes',
        1950,
        'Most Gifted',
        'Supple vegan leather mini-album embossed with custom initials. Holds 24 custom-printed retro polaroids with handwritten captions and golden metallic corner protectors.',
        '[
            {"type": "image", "url": "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=1000&q=80", "caption": "Vintage Polaroid Album & Prints"},
            {"type": "image", "url": "https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=1000&q=80", "caption": "Custom Initial Embossing"}
        ]'::jsonb,
        8
    ),
    (
        'keepsake-glass-memory-capsule',
        'Brass & Beveled Glass Memory Casket',
        'Keepsakes',
        2450,
        'Artisanal',
        'Hand-soldered brass keepsake box with faceted beveled glass panels, velvet interior cushion, and custom brass engraved plaque for wedding rings, vows, or milestone memories.',
        '[
            {"type": "image", "url": "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=1000&q=80", "caption": "Brass & Beveled Glass Casket"},
            {"type": "image", "url": "https://images.unsplash.com/photo-1602751584552-8ba73aad10e1?auto=format&fit=crop&w=1000&q=80", "caption": "Custom Engraved Name Plaque"}
        ]'::jsonb,
        9
    )
ON CONFLICT (id) DO UPDATE 
SET name = EXCLUDED.name, 
    category = EXCLUDED.category, 
    price = EXCLUDED.price, 
    badge = EXCLUDED.badge, 
    description = EXCLUDED.description, 
    media = EXCLUDED.media;


-- 5. ORDERS TABLE (Full Production Order System)
CREATE TABLE IF NOT EXISTS public.orders (
    id TEXT PRIMARY KEY,
    customer_name TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL DEFAULT '',
    customer_email TEXT DEFAULT '',
    delivery_address TEXT DEFAULT '',
    delivery_city TEXT DEFAULT '',
    delivery_date TEXT DEFAULT '',
    special_instructions TEXT DEFAULT '',
    payment_method TEXT DEFAULT 'cod',
    payment_proof_url TEXT DEFAULT '',
    product_id TEXT,
    product_name TEXT DEFAULT 'Custom Tohfa',
    product_price NUMERIC(10, 2) DEFAULT 0,
    product_category TEXT DEFAULT '',
    quantity INT DEFAULT 1,
    total_amount NUMERIC(10, 2) DEFAULT 0,
    items JSONB DEFAULT '[]'::jsonb,
    status TEXT DEFAULT 'pending',
    admin_notes TEXT DEFAULT '',
    status_history JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()),
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Allow public/customers to INSERT orders
DROP POLICY IF EXISTS "Public Insert Orders" ON public.orders;
CREATE POLICY "Public Insert Orders" ON public.orders
    FOR INSERT TO anon, authenticated
    WITH CHECK (true);

-- Allow authenticated staff/admin to manage all orders (View, Update, Delete)
DROP POLICY IF EXISTS "Public Read Orders" ON public.orders;
DROP POLICY IF EXISTS "Manage Orders" ON public.orders;
CREATE POLICY "Manage Orders" ON public.orders
    FOR ALL TO authenticated
    USING (true)
    WITH CHECK (true);


-- 6. STORAGE BUCKET FOR UPLOADED PRODUCT IMAGES
-- Creates a public bucket named 'product-media'
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-media', 'product-media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Allow public viewing of images in 'product-media'
DROP POLICY IF EXISTS "Public Read Product Media" ON storage.objects;
CREATE POLICY "Public Read Product Media" ON storage.objects
    FOR SELECT USING (bucket_id = 'product-media');

-- Allow uploading to 'product-media' — Authenticated users only
DROP POLICY IF EXISTS "Upload Product Media" ON storage.objects;
CREATE POLICY "Upload Product Media" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'product-media');

-- Allow deleting from 'product-media' — Authenticated users only
DROP POLICY IF EXISTS "Delete Product Media" ON storage.objects;
CREATE POLICY "Delete Product Media" ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'product-media');

-- 7. ENABLE REALTIME BROADCASTING
ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
ALTER PUBLICATION supabase_realtime ADD TABLE public.categories;
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;

-- 8. SECURE ORDER TRACKING RPC (For customer live tracking)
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


-- ==============================================================================
-- 7. SITE SETTINGS TABLE (Cloud sync for belt configs & banners)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.site_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW())
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read Site Settings" ON public.site_settings;
CREATE POLICY "Public Read Site Settings" ON public.site_settings
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Manage Site Settings" ON public.site_settings;
CREATE POLICY "Manage Site Settings" ON public.site_settings
    FOR ALL TO authenticated
    USING (true)
    WITH CHECK (true);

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


