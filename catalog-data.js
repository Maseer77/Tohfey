// ==========================================================================
// TOHFEY — Catalog & Data Layer
// Manages Categories, Products, Supabase Cloud Persistence & Realtime Sync
// ==========================================================================

import { getSupabase, isSupabaseConfigured } from './supabaseClient.js';

const STORAGE_KEY_PRODUCTS = 'tohfey_catalog_products';
const STORAGE_KEY_CATEGORIES = 'tohfey_catalog_categories';
export const STORAGE_KEY_HIGHLIGHT_CONFIG = 'tohfey_highlight_belt_config';

export const DEFAULT_VIDEO_STORIES = [
  {
    id: "story-royal-unboxing",
    title: "Royal Velvet & Gold",
    caption: "Midnight velvet chest unboxed with 18K gold pendant, artisanal candle, and eternal botanicals.",
    badge: "Unboxing",
    video_url: "/videos/story-1.mp4",
    poster_url: "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=600&q=80",
    product_id: "hamper-signature-noir",
    product_name: "The Royal Velvet & Gold Hamper",
    product_price: 3899,
    cta_text: "Order This Tohfa",
    is_active: true,
    sort_order: 1,
    created_at: "2026-10-16T12:00:00.000Z"
  },
  {
    id: "story-blush-romance",
    title: "Blush Champagne Box",
    caption: "Exquisite blush silk gift chest loaded with artisan chocolates and photo accordion card.",
    badge: "Craft",
    video_url: "/videos/story-2.mp4",
    poster_url: "https://images.unsplash.com/photo-1512909006721-3d6018887383?auto=format&fit=crop&w=600&q=80",
    product_id: "hamper-blush-romance",
    product_name: "Blush & Champagne Celebration Box",
    product_price: 3250,
    cta_text: "Order This Tohfa",
    is_active: true,
    sort_order: 2,
    created_at: "2026-10-16T13:00:00.000Z"
  },
  {
    id: "story-nikahnama-craft",
    title: "Hand-Gilded Nikahnama",
    caption: "Artisan gold leaf foil pressed onto heavy textured keepsake parchment in royal velvet folio.",
    badge: "Signature",
    video_url: "/videos/story-3.mp4",
    poster_url: "https://images.unsplash.com/photo-1513201099705-a9742e15a5ab?auto=format&fit=crop&w=600&q=80",
    product_id: "nikah-royal-emerald",
    product_name: "Grand Ottoman Gold-Foil Nikahnama",
    product_price: 4899,
    cta_text: "Order This Tohfa",
    is_active: true,
    sort_order: 3,
    created_at: "2026-10-16T14:00:00.000Z"
  }
];

export const DEFAULT_HIGHLIGHT_CONFIG = {
  enabled: true,
  title: "Curated Moments",
  subtitle: "Artisanal keepsakes and unboxing reels.",
  badge: "Spotlight",
  speed: "normal",
  stories: DEFAULT_VIDEO_STORIES
};

// Initial High-End Seed Categories
export const DEFAULT_CATEGORIES = [
  { id: 'hampers', name: 'Hampers', icon: '🎁', description: 'Curated bespoke gift boxes for every memorable celebration', sort_order: 1 },
  { id: 'bouquets', name: 'Bouquets', icon: '💐', description: 'Artisanal everlasting blooms and handcrafted luxury floral creations', sort_order: 2 },
  { id: 'nikahnama', name: 'Nikahnama', icon: '📜', description: 'Custom Islamic marriage contracts with gold leaf foil & velvet cases', sort_order: 3 },
  { id: 'keepsakes', name: 'Keepsakes', icon: '✨', description: 'Personalized memory capsules, polaroid folios, and engraved treasures', sort_order: 4 }
];

// Initial Seed Products with Multiple Images & Video Demonstration
export const DEFAULT_PRODUCTS = [
  // HAMPERS
  {
    id: 'hamper-signature-noir',
    name: 'The Royal Velvet & Gold Hamper',
    category: 'Hampers',
    price: 3899,
    original_price: 4499,
    discount_percent: 13,
    discount_badge: '13% OFF',
    badge: 'Best Seller',
    is_highlighted: false,
    highlight_badge: '',
    description: 'A lavish midnight velvet chest containing an 18K gold pendant, artisanal lavender soy candle, gold-trimmed thermal tumbler, hand-tied eternal botanicals, and bespoke embossed letter cards.',
    media: [
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=1000&q=80',
        caption: 'Royal Velvet Hamper Overview'
      },
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1513201099705-a9742e15a5ab?auto=format&fit=crop&w=1000&q=80',
        caption: 'Handcrafted Packaging Detail'
      },
      {
        type: 'video',
        url: 'https://assets.mixkit.co/videos/preview/mixkit-gift-wrapped-in-brown-paper-and-a-red-ribbon-42008-large.mp4',
        caption: 'Unboxing Teaser Video'
      }
    ]
  },
  {
    id: 'hamper-blush-romance',
    name: 'Blush & Champagne Celebration Box',
    category: 'Hampers',
    price: 3250,
    original_price: 3799,
    discount_percent: 14,
    discount_badge: '14% OFF',
    badge: 'Popular',
    description: 'Exquisite blush silk box loaded with hand-dipped chocolates, sparkling cider flute, rose quartz facial roller, and personalized photo accordion card.',
    media: [
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1512909006721-3d6018887383?auto=format&fit=crop&w=1000&q=80',
        caption: 'Blush Gift Box Presentation'
      },
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1528740561666-dc2479dc08ab?auto=format&fit=crop&w=1000&q=80',
        caption: 'Gourmet Delights Inside'
      }
    ]
  },
  {
    id: 'hamper-gentlemans-craft',
    name: 'The Executive Noir Grooming Hamper',
    category: 'Hampers',
    price: 4100,
    badge: 'Luxury',
    description: 'Sleek matte obsidian gift chest featuring personalized Italian leather wallet, Sandalwood & Cedar cologne, stainless watch holder, and dark roast artisanal beans.',
    media: [
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80',
        caption: 'Executive Hamper Suite'
      },
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1621607512022-6aecc4fed814?auto=format&fit=crop&w=1000&q=80',
        caption: 'Bespoke Leather Accessories'
      }
    ]
  },

  // BOUQUETS
  {
    id: 'bouquet-crimson-velvet',
    name: 'Eternal Crimson & Gold Preserved Bouquet',
    category: 'Bouquets',
    price: 2699,
    original_price: 3199,
    discount_percent: 16,
    discount_badge: '16% OFF',
    badge: 'Handcrafted',
    is_highlighted: false,
    highlight_badge: '',
    description: 'Hand-bundled Colombian preserved crimson roses surrounded by golden baby’s breath and Italian ruscus. Maintains natural vibrancy for up to 3 years without watering.',
    media: [
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1561181286-d3fee7d55364?auto=format&fit=crop&w=1000&q=80',
        caption: 'Preserved Roses in Tohfey Satin Wrap'
      },
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=1000&q=80',
        caption: 'Close-up of Golden Foliage'
      },
      {
        type: 'video',
        url: 'https://assets.mixkit.co/videos/preview/mixkit-hands-holding-a-bouquet-of-white-roses-42007-large.mp4',
        caption: 'Floral Handcrafted Showcase'
      }
    ]
  },
  {
    id: 'bouquet-meadow-whisper',
    name: 'Pastel Meadow Silk & Dried Blossom Cascade',
    category: 'Bouquets',
    price: 2199,
    badge: 'Eco-Luxury',
    description: 'Dreamy arrangement of dried lagurus (bunny tails), eucalyptus, champagne hydrangeas, and ivory gypsophila wrapped in textured Japanese cotton paper.',
    media: [
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1000&q=80',
        caption: 'Pastel Meadow Arrangement'
      },
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1582794543139-8ac9cb0f7b11?auto=format&fit=crop&w=1000&q=80',
        caption: 'Delicate Botanical Textures'
      }
    ]
  },

  // NIKAHNAMA
  {
    id: 'nikah-royal-emerald',
    name: 'Grand Ottoman Gold-Foil Nikahnama',
    category: 'Nikahnama',
    price: 4899,
    badge: 'Signature',
    is_highlighted: false,
    highlight_badge: '',
    description: 'Exquisite Islamic marriage certificate embossed on 350 GSM handmade archival deckle-edge cotton paper with genuine 24K gold foil calligraphy, enclosed inside an embroidered emerald green velvet folio.',
    media: [
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1584824486509-112e4181ff6b?auto=format&fit=crop&w=1000&q=80',
        caption: 'Ottoman Gold Leaf Calligraphy'
      },
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1000&q=80',
        caption: 'Embroidered Velvet Presentation Box'
      },
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1000&q=80',
        caption: 'Custom Signature Quill & Ink Pen'
      }
    ]
  },
  {
    id: 'nikah-minimalist-ivory',
    name: 'Minimalist Ivory & Blush Illuminated Contract',
    category: 'Nikahnama',
    price: 3600,
    badge: 'Bespoke',
    description: 'Contemporary Thuluth calligraphy bordered with subtle blush watercolored arabesques, personalized with bride & groom signatures, family witness seals, and a clear acrylic floating stand.',
    media: [
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1000&q=80',
        caption: 'Illuminated Arabesque Detailing'
      },
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1000&q=80',
        caption: 'Handmade Deckle-Edge Parchment'
      }
    ]
  },

  // KEEPSAKES
  {
    id: 'keepsake-polaroid-vault',
    name: 'Vintage Leatherette Polaroid Keepsake Album',
    category: 'Keepsakes',
    price: 1950,
    badge: 'Most Gifted',
    is_highlighted: false,
    highlight_badge: '',
    description: 'Supple vegan leather mini-album embossed with custom initials. Holds 24 custom-printed retro polaroids with handwritten captions and golden metallic corner protectors.',
    media: [
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=1000&q=80',
        caption: 'Vintage Polaroid Album & Prints'
      },
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=1000&q=80',
        caption: 'Custom Initial Embossing'
      }
    ]
  },
  {
    id: 'keepsake-glass-memory-capsule',
    name: 'Brass & Beveled Glass Memory Casket',
    category: 'Keepsakes',
    price: 2450,
    badge: 'Artisanal',
    is_highlighted: false,
    highlight_badge: '',
    description: 'Hand-soldered brass keepsake box with faceted beveled glass panels, velvet interior cushion, and custom brass engraved plaque for wedding rings, vows, or milestone memories.',
    media: [
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=1000&q=80',
        caption: 'Brass & Beveled Glass Casket'
      },
      {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1602751584552-8ba73aad10e1?auto=format&fit=crop&w=1000&q=80',
        caption: 'Custom Engraved Name Plaque'
      }
    ]
  }
];

// --------------------------------------------------------------------------
// Database & Cache State
// --------------------------------------------------------------------------

let inMemoryProducts = null;
let inMemoryCategories = null;
let inMemoryHighlightConfig = null;
let isRealtimeSubscribed = false;

// Setup Supabase Realtime Listener (Updates storefront live when admin edits)
function setupRealtimeListener() {
  const supabase = getSupabase();
  if (!supabase || isRealtimeSubscribed) return;

  try {
    supabase
      .channel('catalog_realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, async () => {
        await fetchFromSupabase(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, async () => {
        await fetchFromSupabase(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'site_settings' }, async () => {
        await fetchFromSupabase(true);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          isRealtimeSubscribed = true;
        }
      });
  } catch (err) {
    console.warn('Realtime subscription note:', err.message);
  }
}

// Fetch live data directly from Supabase Cloud (Authoritative Source)
export async function fetchFromSupabase(silent = false) {
  const supabase = getSupabase();
  if (!supabase) return null;

  try {
    const [catRes, prodRes, settingsRes] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('products').select('*').order('sort_order', { ascending: true }),
      supabase.from('site_settings').select('*').then(r => r, () => ({ data: null }))
    ]);

    if (catRes.error) throw catRes.error;
    if (prodRes.error) throw prodRes.error;

    if (Array.isArray(catRes.data)) {
      inMemoryCategories = catRes.data;
      try {
        localStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(catRes.data));
      } catch (_) {}
      fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categories: catRes.data })
      }).catch(() => {});
    }

    if (Array.isArray(prodRes.data)) {
      inMemoryProducts = prodRes.data;
      try {
        localStorage.setItem(STORAGE_KEY_PRODUCTS, JSON.stringify(prodRes.data));
      } catch (_) {}
      fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ products: prodRes.data })
      }).catch(() => {});
    }

    if (settingsRes && settingsRes.data && settingsRes.data.length > 0) {
      const beltSetting = settingsRes.data.find(s => s.key === 'highlight_belt_config');
      if (beltSetting && beltSetting.value) {
        inMemoryHighlightConfig = { ...DEFAULT_HIGHLIGHT_CONFIG, ...beltSetting.value };
        try {
          localStorage.setItem(STORAGE_KEY_HIGHLIGHT_CONFIG, JSON.stringify(inMemoryHighlightConfig));
        } catch (_) {}
        fetch('/api/highlight-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ highlightConfig: inMemoryHighlightConfig })
        }).catch(() => {});
      }
    }

    setupRealtimeListener();
    window.dispatchEvent(new CustomEvent('tohfey_catalog_updated'));
    return { products: inMemoryProducts, categories: inMemoryCategories, highlightConfig: inMemoryHighlightConfig };
  } catch (err) {
    if (!silent) console.warn('Supabase fetch error, falling back to cache:', err.message);
    return null;
  }
}

// Async function to sync database with Cloud or Local Server on startup
export async function syncCatalogWithServer() {
  // 1. Try Supabase Cloud Database first (Vercel & Multi-device ready)
  if (isSupabaseConfigured()) {
    const cloudData = await fetchFromSupabase();
    if (cloudData && Array.isArray(cloudData.products) && Array.isArray(cloudData.categories)) {
      return cloudData;
    }
  }

  // 2. Fallback: Local Vite Dev Server API ONLY when Supabase is not configured
  if (!isSupabaseConfigured()) {
    try {
      const res = await fetch('/api/catalog');
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.products) && Array.isArray(data.categories)) {
          inMemoryProducts = data.products;
          inMemoryCategories = data.categories;

          try {
            localStorage.setItem(STORAGE_KEY_PRODUCTS, JSON.stringify(data.products));
            localStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(data.categories));
            if (data.highlightConfig) {
              inMemoryHighlightConfig = { ...DEFAULT_HIGHLIGHT_CONFIG, ...data.highlightConfig };
              localStorage.setItem(STORAGE_KEY_HIGHLIGHT_CONFIG, JSON.stringify(inMemoryHighlightConfig));
            }
          } catch (_) {}

          window.dispatchEvent(new CustomEvent('tohfey_catalog_updated'));
          return { products: inMemoryProducts, categories: inMemoryCategories };
        }
      }
    } catch (_) {}
  }

  // 3. Fallback: Local Browser Storage or Seeds
  return { products: getProducts(), categories: getCategories() };
}

// Immediate initial sync
syncCatalogWithServer();

export function getCategories() {
  if (Array.isArray(inMemoryCategories)) return inMemoryCategories;

  try {
    const raw = localStorage.getItem(STORAGE_KEY_CATEGORIES);
    if (raw !== null) {
      inMemoryCategories = JSON.parse(raw);
      return inMemoryCategories;
    }
  } catch (_) {}

  inMemoryCategories = DEFAULT_CATEGORIES;
  return DEFAULT_CATEGORIES;
}

export async function saveCategories(categories) {
  inMemoryCategories = categories;

  // 1. Cache in browser
  try {
    localStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(categories));
  } catch (_) {}

  // 2. Persist to Supabase Cloud if configured
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { error } = await supabase.from('categories').upsert(categories);
      if (error) console.error('Supabase categories upsert error:', error);
    } catch (err) {
      console.error('Supabase saveCategories failed:', err);
    }
  }

  // 3. Persist to local dev server disk if available
  fetch('/api/categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ categories })
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent('tohfey_catalog_updated'));
  return true;
}

export function getProducts() {
  if (Array.isArray(inMemoryProducts)) return inMemoryProducts;

  try {
    const raw = localStorage.getItem(STORAGE_KEY_PRODUCTS);
    if (raw !== null) {
      inMemoryProducts = JSON.parse(raw);
      return inMemoryProducts;
    }
  } catch (_) {}

  inMemoryProducts = DEFAULT_PRODUCTS;
  return DEFAULT_PRODUCTS;
}

export async function saveProducts(products) {
  inMemoryProducts = products;

  // 1. Cache in browser
  try {
    localStorage.setItem(STORAGE_KEY_PRODUCTS, JSON.stringify(products));
  } catch (_) {}

  // 2. Persist to Supabase Cloud if configured
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { error } = await supabase.from('products').upsert(products);
      if (error) console.error('Supabase products upsert error:', error);
    } catch (err) {
      console.error('Supabase saveProducts failed:', err);
    }
  }

  // 3. Persist to local dev server disk if available
  fetch('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ products })
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent('tohfey_catalog_updated'));
  return true;
}

// --------------------------------------------------------------------------
// Highlights & Specials Belt Configuration and Management
// --------------------------------------------------------------------------

export function getHighlightBeltConfig() {
  if (inMemoryHighlightConfig) return inMemoryHighlightConfig;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HIGHLIGHT_CONFIG);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.stories)) {
        parsed.stories = parsed.stories.map((story, i) => {
          if (story.video_url && story.video_url.includes('assets.mixkit.co')) {
            story.video_url = `/videos/story-${(i % 3) + 1}.mp4`;
          }
          return story;
        });
      }
      inMemoryHighlightConfig = { ...DEFAULT_HIGHLIGHT_CONFIG, ...parsed };
      return inMemoryHighlightConfig;
    }
  } catch (_) {}
  return DEFAULT_HIGHLIGHT_CONFIG;
}

export async function saveHighlightBeltConfig(config) {
  const current = getHighlightBeltConfig();
  const merged = { ...current, ...config };
  inMemoryHighlightConfig = merged;

  try {
    localStorage.setItem(STORAGE_KEY_HIGHLIGHT_CONFIG, JSON.stringify(merged));
  } catch (_) {}

  // 1. Persist directly to Supabase Cloud Database (site_settings table)
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { error } = await supabase.from('site_settings').upsert({
        key: 'highlight_belt_config',
        value: merged,
        updated_at: new Date().toISOString()
      });
      if (error) console.warn('Supabase site_settings sync note:', error.message);
    } catch (err) {
      console.warn('Supabase saveHighlightBeltConfig failed:', err);
    }
  }

  // 2. Sync to local dev server disk
  fetch('/api/highlight-config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ highlightConfig: merged })
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent('tohfey_catalog_updated'));
  return true;
}

// --------------------------------------------------------------------------
// Video Stories Retrieval & CRUD Operations
// --------------------------------------------------------------------------

export function getVideoStories(activeOnly = true) {
  const config = getHighlightBeltConfig();
  const rawList = Array.isArray(config.stories) && config.stories.length > 0
    ? config.stories
    : DEFAULT_VIDEO_STORIES;

  if (activeOnly) {
    return rawList.filter(s => s.is_active !== false);
  }
  return rawList;
}

export function getAllVideoStories() {
  return getVideoStories(false);
}

export async function saveVideoStory(storyData) {
  const config = { ...getHighlightBeltConfig() };
  let stories = Array.isArray(config.stories) && config.stories.length > 0 
    ? [...config.stories] 
    : [...DEFAULT_VIDEO_STORIES];

  const id = storyData.id || `story-${Date.now()}`;
  const normalized = {
    id,
    title: storyData.title || 'Artisanal Video Story',
    caption: storyData.caption || '',
    badge: storyData.badge || 'EXCLUSIVE REEL',
    video_url: storyData.video_url || '',
    poster_url: storyData.poster_url || '',
    product_id: storyData.product_id || '',
    product_name: storyData.product_name || '',
    product_price: storyData.product_price ? Number(storyData.product_price) : null,
    cta_text: storyData.cta_text || 'Order This Tohfa',
    is_active: storyData.is_active !== false,
    sort_order: storyData.sort_order || stories.length + 1,
    created_at: storyData.created_at || new Date().toISOString()
  };

  const existingIdx = stories.findIndex(s => s.id === id);
  if (existingIdx >= 0) {
    stories[existingIdx] = { ...stories[existingIdx], ...normalized };
  } else {
    stories.unshift(normalized);
  }

  config.stories = stories;
  return await saveHighlightBeltConfig(config);
}

export async function deleteVideoStory(storyId) {
  const config = { ...getHighlightBeltConfig() };
  let stories = Array.isArray(config.stories) && config.stories.length > 0 
    ? [...config.stories] 
    : [...DEFAULT_VIDEO_STORIES];

  config.stories = stories.filter(s => s.id !== storyId);
  return await saveHighlightBeltConfig(config);
}

export async function toggleVideoStoryStatus(storyId, isActive) {
  const config = { ...getHighlightBeltConfig() };
  let stories = Array.isArray(config.stories) && config.stories.length > 0 
    ? [...config.stories] 
    : [...DEFAULT_VIDEO_STORIES];

  const idx = stories.findIndex(s => s.id === storyId);
  if (idx >= 0) {
    const current = stories[idx].is_active !== false;
    stories[idx].is_active = typeof isActive === 'boolean' ? isActive : !current;
    config.stories = stories;
    return await saveHighlightBeltConfig(config);
  }
  return false;
}

export function getHighlightedProducts() {
  const products = getProducts();
  // Return ONLY products explicitly featured by the merchant (no forced default fallback)
  return products.filter(p => p.is_highlighted === true);
}

export async function toggleProductHighlight(productId, isHighlighted, highlightBadge = '') {
  const products = [...getProducts()];
  const idx = products.findIndex(p => p.id === productId);
  if (idx >= 0) {
    const currentStatus = !!products[idx].is_highlighted;
    products[idx].is_highlighted = typeof isHighlighted === 'boolean' ? isHighlighted : !currentStatus;
    if (highlightBadge !== undefined && highlightBadge !== null && highlightBadge !== '') {
      products[idx].highlight_badge = highlightBadge;
    }
    return await saveProducts(products);
  }
  return false;
}

export async function updateProductHighlightBadge(productId, highlightBadge) {
  const products = [...getProducts()];
  const idx = products.findIndex(p => p.id === productId);
  if (idx >= 0) {
    products[idx].highlight_badge = highlightBadge;
    return await saveProducts(products);
  }
  return false;
}

// Upload Media File to Supabase Cloud Storage (or fallback to local disk)
export async function uploadMediaToServer(file) {
  const supabase = getSupabase();

  // 1. If Supabase Cloud Storage is configured, upload directly to the CDN bucket
  if (supabase) {
    try {
      const fileExt = file.name.split('.').pop() || 'jpg';
      const safeName = file.name.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 24);
      const filePath = `uploads/${Date.now()}_${safeName}.${fileExt}`;

      const { data, error } = await supabase.storage
        .from('product-media')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: true
        });

      if (error) throw error;

      const { data: publicData } = supabase.storage
        .from('product-media')
        .getPublicUrl(filePath);

      if (publicData && publicData.publicUrl) {
        return {
          type: file.type.startsWith('video') ? 'video' : 'image',
          url: publicData.publicUrl,
          caption: file.name
        };
      }
    } catch (storageErr) {
      console.warn('Supabase storage upload error, attempting local fallback:', storageErr.message);
    }
  }

  // 2. Fallback: Local dev server disk upload
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = async (e) => {
      try {
        const dataUrl = e.target.result;
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            dataUrl: dataUrl
          })
        });

        if (res.ok) {
          const json = await res.json();
          if (json.success && json.url) {
            return resolve({
              type: file.type.startsWith('video') ? 'video' : 'image',
              url: json.url,
              caption: file.name
            });
          }
        }
        // If neither Supabase nor local /api/upload worked, return compressed base64
        resolve({
          type: file.type.startsWith('video') ? 'video' : 'image',
          url: dataUrl,
          caption: file.name
        });
      } catch (uploadErr) {
        reject(uploadErr);
      }
    };
    reader.readAsDataURL(file);
  });
}

// Add or Update a Product
export async function upsertProduct(productData) {
  const products = [...getProducts()];
  const id = productData.id || 'prod-' + Date.now();
  const originalPrice = productData.original_price && Number(productData.original_price) > 0 ? parseFloat(productData.original_price) : null;
  const price = parseFloat(productData.price) || 0;
  let discountPercent = productData.discount_percent ? parseInt(productData.discount_percent, 10) : null;
  if (!discountPercent && originalPrice && originalPrice > price) {
    discountPercent = Math.round(((originalPrice - price) / originalPrice) * 100);
  }

  const normalized = { 
    ...productData, 
    id,
    price,
    original_price: originalPrice,
    discount_percent: discountPercent,
    discount_badge: productData.discount_badge || (discountPercent ? `${discountPercent}% OFF` : ''),
    is_highlighted: typeof productData.is_highlighted === 'boolean' ? productData.is_highlighted : (productData.is_highlighted === 'true' || !!productData.is_highlighted),
    highlight_badge: productData.highlight_badge || ''
  };

  const existingIdx = products.findIndex(p => p.id === id);
  if (existingIdx >= 0) {
    products[existingIdx] = { ...products[existingIdx], ...normalized };
  } else {
    products.unshift(normalized);
  }

  inMemoryProducts = products;
  try {
    localStorage.setItem(STORAGE_KEY_PRODUCTS, JSON.stringify(products));
  } catch (_) {}

  // Push directly to Supabase
  const supabase = getSupabase();
  if (supabase) {
    try {
      const payload = {
        id: normalized.id,
        name: normalized.name,
        category: normalized.category,
        price: normalized.price,
        original_price: normalized.original_price,
        discount_percent: normalized.discount_percent,
        discount_badge: normalized.discount_badge,
        badge: normalized.badge || '',
        description: normalized.description || '',
        media: normalized.media || []
      };
      if (typeof normalized.is_highlighted !== 'undefined') {
        payload.is_highlighted = normalized.is_highlighted;
      }
      if (normalized.highlight_badge) {
        payload.highlight_badge = normalized.highlight_badge;
      }

      const { error } = await supabase.from('products').upsert(payload);
      if (error) {
        // If discount columns don't exist yet in Supabase SQL, strip and retry safely
        if (error.message && (
          error.message.includes('original_price') ||
          error.message.includes('discount_percent') ||
          error.message.includes('discount_badge') ||
          error.message.includes('is_highlighted') ||
          error.message.includes('highlight_badge')
        )) {
          delete payload.original_price;
          delete payload.discount_percent;
          delete payload.discount_badge;
          delete payload.is_highlighted;
          delete payload.highlight_badge;
          await supabase.from('products').upsert(payload);
        } else {
          console.error('Error upserting product to Supabase:', error);
        }
      }
    } catch (err) {
      console.error('Supabase upsert error:', err);
    }
  }

  // Also push to local server if dev mode
  fetch('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ products })
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent('tohfey_catalog_updated'));
  return true;
}

// Delete a Product
export async function deleteProduct(productId) {
  const products = getProducts().filter(p => p.id !== productId);
  inMemoryProducts = products;
  try {
    localStorage.setItem(STORAGE_KEY_PRODUCTS, JSON.stringify(products));
  } catch (_) {}

  const supabase = getSupabase();
  if (supabase) {
    try {
      const { error } = await supabase.from('products').delete().eq('id', productId);
      if (error) console.error('Error deleting product from Supabase:', error);
    } catch (err) {
      console.error('Supabase delete error:', err);
    }
  }

  fetch('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ products })
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent('tohfey_catalog_updated'));
  return true;
}

// Add a new Category
export async function addCategory(categoryName, icon = '✨', description = '') {
  const categories = [...getCategories()];
  const trimmed = categoryName.trim();
  if (!trimmed) return false;

  if (categories.some(c => c.name.toLowerCase() === trimmed.toLowerCase())) {
    return false;
  }

  const id = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '-');
  const newCat = { id, name: trimmed, icon, description, sort_order: categories.length + 1 };
  categories.push(newCat);

  inMemoryCategories = categories;
  try {
    localStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(categories));
  } catch (_) {}

  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase.from('categories').upsert(newCat);
    } catch (err) {
      console.error('Supabase addCategory error:', err);
    }
  }

  fetch('/api/categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ categories })
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent('tohfey_catalog_updated'));
  return true;
}

// Delete a Category
export async function deleteCategory(categoryName) {
  let categories = getCategories().filter(c => c.name.toLowerCase() !== categoryName.toLowerCase());
  inMemoryCategories = categories;
  try {
    localStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(categories));
  } catch (_) {}

  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase.from('categories').delete().ilike('name', categoryName);
    } catch (err) {
      console.error('Supabase deleteCategory error:', err);
    }
  }

  fetch('/api/categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ categories })
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent('tohfey_catalog_updated'));
  return true;
}

// Push local default seed data into Supabase Cloud
export async function pushSeedsToSupabase() {
  const supabase = getSupabase();
  if (!supabase) {
    return { success: false, message: 'Supabase is not configured yet.' };
  }

  try {
    const { error: catErr } = await supabase.from('categories').upsert(DEFAULT_CATEGORIES);
    if (catErr) throw catErr;

    const { error: prodErr } = await supabase.from('products').upsert(DEFAULT_PRODUCTS);
    if (prodErr) throw prodErr;

    await fetchFromSupabase(true);
    return { success: true, message: 'Successfully uploaded default luxury catalog to Supabase cloud!' };
  } catch (err) {
    return { success: false, message: err.message || 'Failed to push catalog to Supabase.' };
  }
}

// Reset to factory seed data
export function resetToDefaults() {
  inMemoryCategories = DEFAULT_CATEGORIES;
  inMemoryProducts = DEFAULT_PRODUCTS;

  saveCategories(DEFAULT_CATEGORIES);
  saveProducts(DEFAULT_PRODUCTS);
}
