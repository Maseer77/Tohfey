// ==========================================================================
// TOHFEY — Order Management Data Layer
// Handles order creation, retrieval, status updates, and Supabase sync
// ==========================================================================

import { getSupabase, isSupabaseConfigured } from './supabaseClient.js';

const STORAGE_KEY_ORDERS = 'tohfey_orders';
let inMemoryOrders = null;
let isOrderRealtimeSubscribed = false;
let activeRealtimeChannel = null;
let autoSyncTimer = null;
let isVisibilityListenerAttached = false;

// --------------------------------------------------------------------------
// Order Status Pipeline
// --------------------------------------------------------------------------
export const ORDER_STATUSES = [
  { id: 'pending', label: 'Pending', icon: '🕐', color: '#E4A853' },
  { id: 'confirmed', label: 'Confirmed', icon: '✅', color: '#5BAE6A' },
  { id: 'preparing', label: 'Preparing', icon: '🎁', color: '#C59160' },
  { id: 'shipped', label: 'Shipped', icon: '🚚', color: '#6B8DD6' },
  { id: 'delivered', label: 'Delivered', icon: '🎉', color: '#4CAF50' },
  { id: 'cancelled', label: 'Cancelled', icon: '❌', color: '#CF5C5C' }
];

export function getStatusInfo(statusId) {
  return ORDER_STATUSES.find(s => s.id === statusId) || ORDER_STATUSES[0];
}

// --------------------------------------------------------------------------
// Generate unique order ID with readable prefix
// --------------------------------------------------------------------------
function generateOrderId() {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `TF-${y}${m}${d}-${rand}`;
}

// --------------------------------------------------------------------------
// Realtime Listener for Orders (Supports Authenticated Re-subscription)
// --------------------------------------------------------------------------
export function setupOrderRealtimeListener(force = false) {
  const supabase = getSupabase();
  if (!supabase) return;

  if (isOrderRealtimeSubscribed && !force) return;

  try {
    if (activeRealtimeChannel) {
      try {
        supabase.removeChannel(activeRealtimeChannel);
      } catch (_) {}
      activeRealtimeChannel = null;
    }

    isOrderRealtimeSubscribed = false;

    activeRealtimeChannel = supabase
      .channel(`orders_live_stream_${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, async (payload) => {
        console.log('⚡ Realtime database order event:', payload.eventType);
        await fetchOrdersFromSupabase(true);
      })
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          isOrderRealtimeSubscribed = true;
          console.log('✅ Supabase live orders realtime channel connected');
        } else if (status === 'CHANNEL_ERROR') {
          console.warn('Realtime channel error notice:', err || status);
          isOrderRealtimeSubscribed = false;
        }
      });
  } catch (err) {
    console.warn('Orders realtime subscription note:', err.message);
  }
}

// --------------------------------------------------------------------------
// Background Auto-Sync Polling (Dual-Sync: Realtime + Polling Fallback)
// --------------------------------------------------------------------------
export function startOrdersAutoSync(intervalMs = 8000) {
  stopOrdersAutoSync();

  // Run periodic background poll so new orders are NEVER missed even if WebSockets sleep
  autoSyncTimer = setInterval(async () => {
    if (document.hidden) return; // Save resources when tab is backgrounded
    await fetchOrdersFromSupabase(true);
  }, intervalMs);

  // Sync immediately when user refocuses the page or reconnects
  if (!isVisibilityListenerAttached) {
    isVisibilityListenerAttached = true;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        fetchOrdersFromSupabase(true);
      }
    });
    window.addEventListener('focus', () => {
      fetchOrdersFromSupabase(true);
    });
    window.addEventListener('online', () => {
      fetchOrdersFromSupabase(true);
    });
  }
}

export function stopOrdersAutoSync() {
  if (autoSyncTimer) {
    clearInterval(autoSyncTimer);
    autoSyncTimer = null;
  }
}

// --------------------------------------------------------------------------
// Fetch orders from Supabase (Authoritative Cloud Database)
// --------------------------------------------------------------------------
export async function fetchOrdersFromSupabase(silent = false) {
  const supabase = getSupabase();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    if (Array.isArray(data)) {
      const prevIds = new Set((inMemoryOrders || []).map(o => o.id));
      const hasNewOrder = inMemoryOrders !== null && data.some(o => !prevIds.has(o.id));
      const hasChanged = inMemoryOrders === null || JSON.stringify(inMemoryOrders) !== JSON.stringify(data);

      inMemoryOrders = data;
      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(data));
      } catch (_) {}

      // Keep dev server orders.json synchronized with Supabase so deleted orders never resurrect
      fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orders: data })
      }).catch(() => {});

      if (hasChanged) {
        window.dispatchEvent(new CustomEvent('tohfey_orders_updated', {
          detail: { hasNewOrder, count: data.length }
        }));
      }
    }

    setupOrderRealtimeListener();
    return inMemoryOrders;
  } catch (err) {
    if (!silent) console.warn('Supabase orders fetch error:', err.message);
    return null;
  }
}

// --------------------------------------------------------------------------
// Force Refresh orders directly from Supabase Cloud (bypasses stale cache)
// --------------------------------------------------------------------------
export async function forceRefreshOrdersFromCloud() {
  inMemoryOrders = null;
  try {
    localStorage.removeItem(STORAGE_KEY_ORDERS);
  } catch (_) {}
  return await fetchOrdersFromSupabase(false);
}

// --------------------------------------------------------------------------
// Get all orders (memory → localStorage → Supabase)
// --------------------------------------------------------------------------
export function getOrders() {
  if (Array.isArray(inMemoryOrders)) return inMemoryOrders;

  try {
    const raw = localStorage.getItem(STORAGE_KEY_ORDERS);
    if (raw !== null) {
      inMemoryOrders = JSON.parse(raw);
      return inMemoryOrders;
    }
  } catch (_) {}

  inMemoryOrders = [];
  return [];
}

// --------------------------------------------------------------------------
// Sync orders from Supabase on startup
// --------------------------------------------------------------------------
export async function syncOrdersWithServer(silent = false) {
  if (isSupabaseConfigured()) {
    const orders = await fetchOrdersFromSupabase(silent);
    if (orders !== null) return orders;
  }

  // Fallback ONLY when Supabase is NOT configured at all
  if (!isSupabaseConfigured()) {
    try {
      const res = await fetch('/api/orders');
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.orders)) {
          inMemoryOrders = data.orders;
          try {
            localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(data.orders));
          } catch (_) {}
          window.dispatchEvent(new CustomEvent('tohfey_orders_updated', {
            detail: { hasNewOrder: false, count: inMemoryOrders.length }
          }));
          return inMemoryOrders;
        }
      }
    } catch (_) {}
  }

  return getOrders();
}

// --------------------------------------------------------------------------
// Create a new order
// --------------------------------------------------------------------------
export async function createOrder(orderData) {
  const now = new Date().toISOString();

  // Build the payload for the server-side create_order RPC
  const payload = {
    customer_name: orderData.customer_name || '',
    customer_phone: orderData.customer_phone || '',
    customer_email: orderData.customer_email || '',
    delivery_address: orderData.delivery_address || '',
    delivery_city: orderData.delivery_city || '',
    delivery_date: orderData.delivery_date || '',
    special_instructions: orderData.special_instructions || '',
    payment_method: orderData.payment_method || 'cod',
    payment_proof_url: orderData.payment_proof_url || '',
    product_id: orderData.product_id || null,
    product_category: orderData.product_category || '',
    quantity: parseInt(orderData.quantity) || 1
  };

  // If payment proof is attached, ensure it's also embedded in special_instructions as a fallback
  if (payload.payment_proof_url && !payload.special_instructions.includes('[Payment Proof:')) {
    payload.special_instructions = (payload.special_instructions ? payload.special_instructions + '\n' : '') +
      `[Payment Proof: ${payload.payment_proof_url}]`;
  }

  // If multi-item order from cart, attach items
  if (Array.isArray(orderData.items) && orderData.items.length > 0) {
    payload.items = orderData.items.map(it => ({
      product_id: it.id || it.product_id,
      quantity: Math.max(1, parseInt(it.quantity, 10) || 1)
    }));
  }

  // ── Check if Supabase is configured (production) ──
  const supabaseConfigured = isSupabaseConfigured();
  const supabase = getSupabase();

  // CRITICAL: If Supabase IS configured but client failed to initialize,
  // do NOT silently fall back to local-only — the user must know the order failed.
  if (supabaseConfigured && !supabase) {
    console.error('Supabase is configured but client failed to initialize.');
    throw new Error(
      'We are experiencing a temporary connection issue. Your order could not be placed. Please try again in a moment.'
    );
  }

  // ── Server-side RPC path (production: Supabase is available) ──
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc('create_order', { payload });
      if (error) {
        console.error('Supabase create_order RPC error:', error);
        throw new Error(error.message || 'Failed to place order. Please try again.');
      }

      // Validate that the RPC returned a valid order with an ID
      if (!data || !data.id) {
        console.error('Supabase create_order RPC returned empty or invalid data:', data);
        throw new Error(
          'Order could not be confirmed by the server. Please try again or contact support.'
        );
      }

      // Server returns confirmed order details — use the server's values
      const serverOrder = {
        id: data.id,
        customer_name: payload.customer_name,
        customer_phone: payload.customer_phone,
        customer_email: payload.customer_email,
        delivery_address: payload.delivery_address,
        delivery_city: data.delivery_city || payload.delivery_city,
        delivery_date: data.delivery_date || payload.delivery_date,
        special_instructions: payload.special_instructions,
        payment_method: data.payment_method || payload.payment_method,
        payment_proof_url: data.payment_proof_url || payload.payment_proof_url || '',
        product_id: payload.product_id,
        product_name: data.product_name || orderData.product_name || 'Custom Tohfa',
        product_price: parseFloat(data.product_price) || 0,
        product_category: data.product_category || payload.product_category,
        quantity: parseInt(data.quantity) || 1,
        total_amount: parseFloat(data.total_amount) || 0,
        items: data.items || orderData.items || [],
        status: data.status || 'pending',
        admin_notes: '',
        status_history: JSON.stringify([
          { status: 'pending', timestamp: data.created_at || now, note: 'Order placed by customer' }
        ]),
        created_at: data.created_at || now,
        updated_at: data.created_at || now
      };

      // ── Verification: confirm the order actually exists in the database ──
      try {
        const { data: verifyData, error: verifyError } = await supabase
          .from('orders')
          .select('id')
          .eq('id', serverOrder.id)
          .maybeSingle();

        if (verifyError || !verifyData) {
          console.error('Order verification failed — order not found in database after RPC:', verifyError);
          throw new Error(
            'Your order was processed but could not be verified in our system. Please contact support with reference: ' + serverOrder.id
          );
        }
      } catch (verifyErr) {
        // If the verification query itself fails (network issue), log but still
        // treat the order as successful since the RPC did return a valid ID.
        // The RPC is the authoritative source; verification is a safety net.
        console.warn('Order verification query failed (RPC was successful):', verifyErr.message);
      }

      // Save server-confirmed order to local memory & localStorage
      const orders = getOrders();
      orders.unshift(serverOrder);
      inMemoryOrders = orders;
      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(orders));
      } catch (_) {}

      // Persist to local dev server
      fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orders })
      }).catch(() => {});

      window.dispatchEvent(new CustomEvent('tohfey_orders_updated'));
      return serverOrder;
    } catch (err) {
      // If RPC fails, surface the error to the user instead of silently falling back
      console.error('Supabase createOrder failed:', err);
      throw err;
    }
  }

  // ── Fallback: Local-only mode (dev/offline — Supabase NOT configured at all) ──
  console.warn('Order created in local-only mode (Supabase is not configured).');
  const fallbackId = generateOrderId();
  const hasItems = Array.isArray(orderData.items) && orderData.items.length > 0;
  const fallbackTotal = hasItems
    ? orderData.items.reduce((s, it) => s + ((parseFloat(it.price) || 0) * (parseInt(it.quantity, 10) || 1)), 0)
    : (parseFloat(orderData.product_price) || 0) * (parseInt(payload.quantity, 10) || 1);
  const fallbackQty = hasItems
    ? orderData.items.reduce((s, it) => s + (parseInt(it.quantity, 10) || 1), 0)
    : (parseInt(payload.quantity, 10) || 1);
  const fallbackName = hasItems
    ? orderData.items.map(it => `${it.name} (×${it.quantity})`).join(', ')
    : (orderData.product_name || 'Custom Tohfa');

  const fallbackOrder = {
    id: fallbackId,
    customer_name: payload.customer_name,
    customer_phone: payload.customer_phone,
    customer_email: payload.customer_email,
    delivery_address: payload.delivery_address,
    delivery_city: payload.delivery_city,
    delivery_date: payload.delivery_date,
    special_instructions: payload.special_instructions,
    payment_method: payload.payment_method,
    payment_proof_url: payload.payment_proof_url || '',
    product_id: payload.product_id,
    product_name: fallbackName,
    product_price: hasItems ? fallbackTotal : (parseFloat(orderData.product_price) || 0),
    product_category: payload.product_category,
    quantity: fallbackQty,
    total_amount: fallbackTotal,
    items: orderData.items || [],
    status: 'pending',
    admin_notes: '',
    status_history: JSON.stringify([
      { status: 'pending', timestamp: now, note: 'Order placed by customer' }
    ]),
    created_at: now,
    updated_at: now
  };

  const orders = getOrders();
  orders.unshift(fallbackOrder);
  inMemoryOrders = orders;
  try {
    localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(orders));
  } catch (_) {}

  fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orders })
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent('tohfey_orders_updated'));
  return fallbackOrder;
}

// --------------------------------------------------------------------------
// Update order status
// --------------------------------------------------------------------------
export async function updateOrderStatus(orderId, newStatus, note = '') {
  const orders = [...getOrders()];
  const idx = orders.findIndex(o => o.id === orderId);
  if (idx < 0) return false;

  const order = orders[idx];
  const now = new Date().toISOString();

  // Parse existing history
  let history = [];
  try {
    history = typeof order.status_history === 'string' 
      ? JSON.parse(order.status_history) 
      : (order.status_history || []);
  } catch (_) {
    history = [];
  }

  history.push({
    status: newStatus,
    timestamp: now,
    note: note || `Status updated to ${getStatusInfo(newStatus).label}`
  });

  order.status = newStatus;
  order.status_history = JSON.stringify(history);
  order.updated_at = now;

  orders[idx] = order;
  inMemoryOrders = orders;

  try {
    localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(orders));
  } catch (_) {}

  // Push to Supabase
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { error } = await supabase
        .from('orders')
        .update({
          status: newStatus,
          status_history: order.status_history,
          updated_at: now
        })
        .eq('id', orderId);

      if (error) console.error('Supabase order status update error:', error);
    } catch (err) {
      console.error('Supabase updateOrderStatus failed:', err);
    }
  }

  // Local dev server
  fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orders })
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent('tohfey_orders_updated'));
  return true;
}

// --------------------------------------------------------------------------
// Update admin notes on an order
// --------------------------------------------------------------------------
export async function updateOrderNotes(orderId, notes) {
  const orders = [...getOrders()];
  const idx = orders.findIndex(o => o.id === orderId);
  if (idx < 0) return false;

  const now = new Date().toISOString();
  orders[idx].admin_notes = notes;
  orders[idx].updated_at = now;

  inMemoryOrders = orders;
  try {
    localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(orders));
  } catch (_) {}

  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase
        .from('orders')
        .update({ admin_notes: notes, updated_at: now })
        .eq('id', orderId);
    } catch (err) {
      console.error('Supabase updateOrderNotes failed:', err);
    }
  }

  fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orders })
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent('tohfey_orders_updated'));
  return true;
}

// --------------------------------------------------------------------------
// Get a single order by ID
// --------------------------------------------------------------------------
export function getOrderById(orderId) {
  const orders = getOrders();
  return orders.find(o => o.id === orderId) || null;
}

// --------------------------------------------------------------------------
// Track Order (Used by customer tracking portal & email links)
// --------------------------------------------------------------------------
export async function trackOrder(orderId) {
  if (!orderId) return null;
  const cleanId = String(orderId).trim().toUpperCase();

  const supabase = getSupabase();
  if (supabase) {
    try {
      // 1. Try secure RPC function (safe for anonymous users even with strict RLS)
      const { data: rpcData, error: rpcError } = await supabase.rpc('track_order', {
        p_order_id: cleanId
      });

      if (!rpcError && rpcData) {
        if (typeof rpcData.status_history === 'string') {
          try { rpcData.status_history = JSON.parse(rpcData.status_history); } catch (_) { rpcData.status_history = []; }
        }
        return rpcData;
      }

      // 2. Fallback: Direct query on orders table
      const { data: directData, error: directError } = await supabase
        .from('orders')
        .select('*')
        .ilike('id', cleanId)
        .maybeSingle();

      if (!directError && directData) {
        if (typeof directData.status_history === 'string') {
          try { directData.status_history = JSON.parse(directData.status_history); } catch (_) { directData.status_history = []; }
        }
        return directData;
      }
    } catch (err) {
      console.warn('Supabase trackOrder note:', err.message);
    }
  }

  // 3. Fallback: check in-memory / local storage
  const localOrders = getOrders();
  const localFound = localOrders.find(o => o.id && o.id.toUpperCase() === cleanId);
  if (localFound) {
    const copy = { ...localFound };
    if (typeof copy.status_history === 'string') {
      try { copy.status_history = JSON.parse(copy.status_history); } catch (_) { copy.status_history = []; }
    }
    return copy;
  }

  // 4. Fallback: local dev server /api/orders
  try {
    const res = await fetch('/api/orders');
    if (res.ok) {
      const json = await res.json();
      if (json && Array.isArray(json.orders)) {
        const found = json.orders.find(o => o.id && o.id.toUpperCase() === cleanId);
        if (found) {
          const copy = { ...found };
          if (typeof copy.status_history === 'string') {
            try { copy.status_history = JSON.parse(copy.status_history); } catch (_) { copy.status_history = []; }
          }
          return copy;
        }
      }
    }
  } catch (_) {}

  return null;
}

// --------------------------------------------------------------------------
// Subscribe to realtime updates for a specific order
// --------------------------------------------------------------------------
export function subscribeToOrderUpdates(orderId, onUpdate) {
  if (!orderId || typeof onUpdate !== 'function') return () => {};
  const cleanId = String(orderId).trim().toUpperCase();

  const supabase = getSupabase();
  let realtimeChannel = null;

  // Supabase Realtime Channel
  if (supabase) {
    try {
      realtimeChannel = supabase
        .channel(`track_order_${cleanId}_${Date.now()}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'orders',
            filter: `id=eq.${cleanId}`
          },
          async (payload) => {
            if (payload && payload.new) {
              const updated = payload.new;
              if (typeof updated.status_history === 'string') {
                try { updated.status_history = JSON.parse(updated.status_history); } catch (_) { updated.status_history = []; }
              }
              onUpdate(updated);
            }
          }
        )
        .subscribe();
    } catch (err) {
      console.warn('Realtime track subscription error:', err);
    }
  }

  // Local window event listener (dispatched by admin updateOrderStatus)
  const localHandler = async () => {
    const latest = await trackOrder(cleanId);
    if (latest) onUpdate(latest);
  };

  const storageHandler = async (e) => {
    if (e.key === STORAGE_KEY_ORDERS) {
      const latest = await trackOrder(cleanId);
      if (latest) onUpdate(latest);
    }
  };

  window.addEventListener('tohfey_orders_updated', localHandler);
  window.addEventListener('storage', storageHandler);

  return () => {
    window.removeEventListener('tohfey_orders_updated', localHandler);
    window.removeEventListener('storage', storageHandler);
    if (supabase && realtimeChannel) {
      try {
        supabase.removeChannel(realtimeChannel);
      } catch (_) {}
    }
  };
}

// --------------------------------------------------------------------------
// Order stats helpers
// --------------------------------------------------------------------------
export function getOrderStats() {
  const orders = getOrders();
  const stats = {
    total: orders.length,
    pending: 0,
    confirmed: 0,
    preparing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    revenue: 0
  };

  orders.forEach(o => {
    if (stats[o.status] !== undefined) {
      stats[o.status]++;
    }
    if (o.status !== 'cancelled') {
      stats.revenue += (o.total_amount || 0);
    }
  });

  return stats;
}

