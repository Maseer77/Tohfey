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
// Fetch orders from Supabase
// --------------------------------------------------------------------------
async function fetchOrdersFromSupabase(silent = false) {
  const supabase = getSupabase();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    if (data) {
      const prevIds = new Set((inMemoryOrders || []).map(o => o.id));
      const hasNewOrder = inMemoryOrders !== null && data.some(o => !prevIds.has(o.id));
      const hasChanged = inMemoryOrders === null || JSON.stringify(inMemoryOrders) !== JSON.stringify(data);

      inMemoryOrders = data;
      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(data));
      } catch (_) {}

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
// Get all orders (memory → localStorage → Supabase)
// --------------------------------------------------------------------------
export function getOrders() {
  if (inMemoryOrders && inMemoryOrders.length > 0) return inMemoryOrders;

  try {
    const raw = localStorage.getItem(STORAGE_KEY_ORDERS);
    if (raw) {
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
    if (orders) return orders;
  }

  // Fallback: local dev server
  try {
    const res = await fetch('/api/orders');
    if (res.ok) {
      const data = await res.json();
      if (data && data.orders) {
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

  return getOrders();
}

// --------------------------------------------------------------------------
// Create a new order
// --------------------------------------------------------------------------
export async function createOrder(orderData) {
  const id = generateOrderId();
  const now = new Date().toISOString();

  const order = {
    id,
    customer_name: orderData.customer_name || '',
    customer_phone: orderData.customer_phone || '',
    customer_email: orderData.customer_email || '',
    delivery_address: orderData.delivery_address || '',
    delivery_city: orderData.delivery_city || '',
    delivery_date: orderData.delivery_date || '',
    special_instructions: orderData.special_instructions || '',
    payment_method: orderData.payment_method || 'cod',
    product_id: orderData.product_id || null,
    product_name: orderData.product_name || 'Custom Tohfa',
    product_price: parseFloat(orderData.product_price) || 0,
    product_category: orderData.product_category || '',
    quantity: parseInt(orderData.quantity) || 1,
    total_amount: (parseFloat(orderData.product_price) || 0) * (parseInt(orderData.quantity) || 1),
    status: 'pending',
    admin_notes: '',
    status_history: JSON.stringify([
      { status: 'pending', timestamp: now, note: 'Order placed by customer' }
    ]),
    created_at: now,
    updated_at: now
  };

  // Save to memory & localStorage
  const orders = getOrders();
  orders.unshift(order);
  inMemoryOrders = orders;
  try {
    localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(orders));
  } catch (_) {}

  // Push to Supabase
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { error } = await supabase.from('orders').insert(order);
      if (error) {
        console.error('Supabase order insert error:', error);
      }
    } catch (err) {
      console.error('Supabase createOrder failed:', err);
    }
  }

  // Persist to local dev server
  fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orders })
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent('tohfey_orders_updated'));
  return order;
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
