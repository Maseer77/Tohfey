-- ==============================================================================
-- TOHFEY — PRODUCT DISCOUNTS & PROMOTIONAL OFFERS MIGRATION
-- Adds original_price, discount_percent, and discount_badge to public.products
-- ==============================================================================

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS original_price NUMERIC(10, 2) DEFAULT NULL;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS discount_percent INT DEFAULT NULL;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS discount_badge TEXT DEFAULT NULL;

-- Comment for documentation
COMMENT ON COLUMN public.products.original_price IS 'Regular / MRP compare-at price before discount';
COMMENT ON COLUMN public.products.discount_percent IS 'Calculated or configured discount percentage';
COMMENT ON COLUMN public.products.discount_badge IS 'Promotional discount badge/tag text (e.g. 15% OFF, Festive Offer)';
