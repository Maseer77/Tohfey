// ==========================================================================
// TOHFEY — Cart Management Data & State Layer
// Handles multi-product cart storage, quantity updates, and cross-tab sync
// ==========================================================================

const STORAGE_KEY_CART = 'tohfey_cart';

let inMemoryCart = null;

/**
 * Extract clean thumbnail URL from product media
 */
function extractProductThumbnail(product) {
  if (!product) return '';
  if (product.image) return product.image;
  if (Array.isArray(product.media) && product.media.length > 0) {
    const firstImg = product.media.find(m => m && m.type === 'image' && m.url);
    if (firstImg && firstImg.url) return firstImg.url;
    if (product.media[0] && product.media[0].url) return product.media[0].url;
  }
  return '';
}

/**
 * Retrieve all cart items (Memory -> localStorage)
 */
export function getCart() {
  if (Array.isArray(inMemoryCart)) {
    return inMemoryCart;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CART);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        inMemoryCart = parsed;
        return inMemoryCart;
      }
    }
  } catch (err) {
    console.warn('Error reading cart from localStorage:', err);
  }
  inMemoryCart = [];
  return inMemoryCart;
}

/**
 * Persist cart items and notify listeners
 */
export function saveCart(items) {
  inMemoryCart = Array.isArray(items) ? items : [];
  try {
    localStorage.setItem(STORAGE_KEY_CART, JSON.stringify(inMemoryCart));
  } catch (err) {
    console.error('Failed to save cart to localStorage:', err);
  }

  const detail = {
    items: inMemoryCart,
    count: getCartCount(),
    subtotal: getCartSubtotal(),
    savings: getCartSavings()
  };

  window.dispatchEvent(new CustomEvent('tohfey_cart_updated', { detail }));
  return inMemoryCart;
}

/**
 * Add a product to the cart
 * @param {Object} product
 * @param {number} quantity
 */
export function addToCart(product, quantity = 1) {
  if (!product || !product.id) return getCart();

  const cart = [...getCart()];
  const qtyToAdd = Math.max(1, parseInt(quantity, 10) || 1);
  const existingIdx = cart.findIndex(item => item.id === product.id);

  const price = parseFloat(product.price) || 0;
  const originalPrice = product.original_price ? parseFloat(product.original_price) : null;
  const discountPercent = product.discount_percent || (originalPrice && originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : null);

  if (existingIdx >= 0) {
    const newQty = Math.min(50, cart[existingIdx].quantity + qtyToAdd);
    cart[existingIdx] = {
      ...cart[existingIdx],
      quantity: newQty,
      price: price || cart[existingIdx].price,
      original_price: originalPrice ?? cart[existingIdx].original_price,
      discount_percent: discountPercent ?? cart[existingIdx].discount_percent
    };
  } else {
    cart.push({
      id: product.id,
      name: product.name || 'Artisanal Tohfa',
      category: product.category || product.category_name || 'Curated',
      price: price,
      original_price: originalPrice,
      discount_percent: discountPercent,
      image: extractProductThumbnail(product),
      quantity: Math.min(50, qtyToAdd)
    });
  }

  return saveCart(cart);
}

/**
 * Update the quantity of a specific cart item
 * @param {string} productId
 * @param {number} quantity
 */
export function updateCartQuantity(productId, quantity) {
  const cart = getCart();
  const targetQty = parseInt(quantity, 10);

  if (targetQty <= 0) {
    return removeFromCart(productId);
  }

  const nextCart = cart.map(item => {
    if (item.id === productId) {
      return { ...item, quantity: Math.min(50, Math.max(1, targetQty)) };
    }
    return item;
  });

  return saveCart(nextCart);
}

/**
 * Remove an item completely from the cart
 * @param {string} productId
 */
export function removeFromCart(productId) {
  const cart = getCart();
  const nextCart = cart.filter(item => item.id !== productId);
  return saveCart(nextCart);
}

/**
 * Clear all items from the cart
 */
export function clearCart() {
  return saveCart([]);
}

/**
 * Total number of units in cart
 */
export function getCartCount() {
  const cart = getCart();
  return cart.reduce((sum, item) => sum + (parseInt(item.quantity, 10) || 1), 0);
}

/**
 * Current subtotal amount (in Rupees)
 */
export function getCartSubtotal() {
  const cart = getCart();
  return cart.reduce((sum, item) => {
    const price = parseFloat(item.price) || 0;
    const qty = parseInt(item.quantity, 10) || 1;
    return sum + (price * qty);
  }, 0);
}

/**
 * Original subtotal amount (before discount)
 */
export function getCartOriginalSubtotal() {
  const cart = getCart();
  return cart.reduce((sum, item) => {
    const orig = item.original_price ? parseFloat(item.original_price) : (parseFloat(item.price) || 0);
    const qty = parseInt(item.quantity, 10) || 1;
    return sum + (orig * qty);
  }, 0);
}

/**
 * Total rupees saved from promotions/discounts
 */
export function getCartSavings() {
  const origSubtotal = getCartOriginalSubtotal();
  const currentSubtotal = getCartSubtotal();
  return Math.max(0, origSubtotal - currentSubtotal);
}

// Keep across-tab updates synchronized
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY_CART) {
      inMemoryCart = null;
      window.dispatchEvent(new CustomEvent('tohfey_cart_updated', {
        detail: {
          items: getCart(),
          count: getCartCount(),
          subtotal: getCartSubtotal(),
          savings: getCartSavings()
        }
      }));
    }
  });
}
