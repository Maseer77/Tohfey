// ==========================================================================
// TOHFEY — Live Order Tracking Client Engine
// ==========================================================================

import { trackOrder, subscribeToOrderUpdates, getStatusInfo } from './order-data.js';
import { escapeHtml, safeUrlAttr } from './security.js';

// DOM Elements
const trackSearchForm = document.getElementById('trackSearchForm');
const orderTrackInput = document.getElementById('orderTrackInput');
const trackSearchBtn = document.getElementById('trackSearchBtn');
const trackRecentHelper = document.getElementById('trackRecentHelper');
const recentOrderIdPill = document.getElementById('recentOrderIdPill');

const trackErrorCard = document.getElementById('trackErrorCard');
const trackErrorTitle = document.getElementById('trackErrorTitle');
const trackErrorMessage = document.getElementById('trackErrorMessage');

const trackResultWrapper = document.getElementById('trackResultWrapper');
const trackDisplayOrderId = document.getElementById('trackDisplayOrderId');
const copyTrackIdBtn = document.getElementById('copyTrackIdBtn');
const copyTrackIdText = document.getElementById('copyTrackIdText');
const trackPlacedDate = document.getElementById('trackPlacedDate');
const trackStatusBadge = document.getElementById('trackStatusBadge');
const trackStatusBadgeText = document.getElementById('trackStatusBadgeText');

const trackCancelledBanner = document.getElementById('trackCancelledBanner');
const trackCancelledNote = document.getElementById('trackCancelledNote');
const trackStepperSection = document.getElementById('trackStepperSection');
const trackStepperFill = document.getElementById('trackStepperFill');

const stepPlaced = document.getElementById('stepPlaced');
const stepConfirmed = document.getElementById('stepConfirmed');
const stepPreparing = document.getElementById('stepPreparing');
const stepShipped = document.getElementById('stepShipped');
const stepDelivered = document.getElementById('stepDelivered');

const summaryHeadline = document.getElementById('summaryHeadline');
const summaryBody = document.getElementById('summaryBody');
const summaryBusinessNote = document.getElementById('summaryBusinessNote');

const trackProductName = document.getElementById('trackProductName');
const trackQuantityTotal = document.getElementById('trackQuantityTotal');
const trackPaymentMethod = document.getElementById('trackPaymentMethod');
const trackDeliveryCity = document.getElementById('trackDeliveryCity');
const trackDeliveryDate = document.getElementById('trackDeliveryDate');
const trackCustomerName = document.getElementById('trackCustomerName');

const trackHistoryList = document.getElementById('trackHistoryList');
const trackSyncStatusText = document.getElementById('trackSyncStatusText');
const btnTrackRefresh = document.getElementById('btnTrackRefresh');
const btnTrackShare = document.getElementById('btnTrackShare');
const shareBtnText = document.getElementById('shareBtnText');
const trackWhatsAppBtn = document.getElementById('trackWhatsAppBtn');

let currentActiveOrderId = null;
let activeRealtimeCleanup = null;

// --------------------------------------------------------------------------
// Status Milestone Pipeline Configuration
// --------------------------------------------------------------------------
const STATUS_PIPELINE = ['pending', 'confirmed', 'preparing', 'shipped', 'delivered'];

const STATUS_MESSAGES = {
  pending: {
    title: 'Order Received & Logged in Registry',
    body: 'Thank you for choosing Tohfey. Our concierge team has received your order and will verify details shortly.',
    fill: '10%'
  },
  confirmed: {
    title: 'Order Confirmed by Tohfey Team',
    body: 'Your order details have been verified and accepted. It has been scheduled into our master artisan queue.',
    fill: '32%'
  },
  preparing: {
    title: 'Artisans Crafting & Packing Your Tohfa',
    body: 'Our master artisans are currently assembling, styling, and packaging your bespoke gift with curated elements.',
    fill: '58%'
  },
  shipped: {
    title: 'Dispatched & On The Way',
    body: 'Your Tohfa has been carefully packed and handed over to our premium courier partner for delivery.',
    fill: '82%'
  },
  delivered: {
    title: 'Delivered Safely With Love! 🎉',
    body: 'Your curated Tohfa has arrived at its destination. We hope it creates a truly unforgettable moment!',
    fill: '100%'
  },
  cancelled: {
    title: 'Order Cancelled',
    body: 'This order was cancelled. If you believe this was in error, please reach out directly to our concierge.',
    fill: '0%'
  }
};

// --------------------------------------------------------------------------
// Initialization & URL Query Parameter Check
// --------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  // Check URL parameters: ?id=TF-XXXXX or ?track=TF-XXXXX or ?order=TF-XXXXX
  const urlParams = new URLSearchParams(window.location.search);
  const paramOrderId = urlParams.get('id') || urlParams.get('track') || urlParams.get('order');

  // Check recent order in localStorage
  checkRecentOrderHelper(paramOrderId);

  if (paramOrderId) {
    if (orderTrackInput) orderTrackInput.value = paramOrderId.trim().toUpperCase();
    executeTrack(paramOrderId.trim().toUpperCase());
  }
});

// Helper: Show "Recently placed" chip if an order was placed on this browser
function checkRecentOrderHelper(currentParam) {
  try {
    const raw = localStorage.getItem('tohfey_orders');
    if (raw) {
      const orders = JSON.parse(raw);
      if (Array.isArray(orders) && orders.length > 0) {
        const latest = orders[0];
        if (latest && latest.id && (!currentParam || currentParam.toUpperCase() !== latest.id.toUpperCase())) {
          if (recentOrderIdPill && trackRecentHelper) {
            recentOrderIdPill.textContent = latest.id;
            recentOrderIdPill.setAttribute('data-order-id', latest.id);
            trackRecentHelper.style.display = 'flex';
          }
        }
      }
    }
  } catch (_) {}
}

if (recentOrderIdPill) {
  recentOrderIdPill.addEventListener('click', () => {
    const id = recentOrderIdPill.getAttribute('data-order-id') || recentOrderIdPill.textContent;
    if (id) {
      if (orderTrackInput) orderTrackInput.value = id;
      executeTrack(id);
    }
  });
}

// --------------------------------------------------------------------------
// Search Form Submission
// --------------------------------------------------------------------------
if (trackSearchForm) {
  trackSearchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = orderTrackInput ? orderTrackInput.value.trim() : '';
    if (!id) return;
    executeTrack(id);
  });
}

// --------------------------------------------------------------------------
// Execute Order Tracking Lookup
// --------------------------------------------------------------------------
async function executeTrack(orderId, isSilentRefresh = false) {
  const cleanId = String(orderId).trim().toUpperCase();
  if (!cleanId) return;

  // Cleanup any existing realtime listener
  if (activeRealtimeCleanup) {
    try { activeRealtimeCleanup(); } catch (_) {}
    activeRealtimeCleanup = null;
  }

  // Visual loading state on button
  if (trackSearchBtn && !isSilentRefresh) {
    trackSearchBtn.disabled = true;
    trackSearchBtn.innerHTML = '<span>Searching...</span>';
  }
  if (btnTrackRefresh) {
    btnTrackRefresh.classList.add('is-spinning');
  }

  try {
    const order = await trackOrder(cleanId);

    if (!order) {
      // Show Not Found State
      showOrderNotFound(cleanId);
      return;
    }

    // Found order: Render UI
    currentActiveOrderId = cleanId;
    renderOrderTracking(order);

    // Update URL query string seamlessly without reload
    const newUrl = `${window.location.pathname}?id=${encodeURIComponent(cleanId)}`;
    window.history.replaceState({ path: newUrl }, '', newUrl);

    // Attach Realtime Listener so updates appear live as business changes status!
    activeRealtimeCleanup = subscribeToOrderUpdates(cleanId, (updatedOrder) => {
      console.log('⚡ Live order update received:', updatedOrder.status);
      renderOrderTracking(updatedOrder);
      if (trackSyncStatusText) {
        trackSyncStatusText.textContent = `Live updated at ${new Date().toLocaleTimeString('en-IN')}`;
      }
    });

  } catch (err) {
    console.error('Track order execution error:', err);
    showOrderNotFound(cleanId, 'An error occurred while connecting to the registry. Please try again.');
  } finally {
    if (trackSearchBtn) {
      trackSearchBtn.disabled = false;
      trackSearchBtn.innerHTML = `<span>Track Order</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>`;
    }
    if (btnTrackRefresh) {
      setTimeout(() => {
        btnTrackRefresh.classList.remove('is-spinning');
      }, 500);
    }
  }
}

// --------------------------------------------------------------------------
// Render Found Order Details & Status UI
// --------------------------------------------------------------------------
function renderOrderTracking(order) {
  if (!order || !trackResultWrapper) return;

  // Hide error card, show result card
  if (trackErrorCard) trackErrorCard.classList.remove('active');
  trackResultWrapper.classList.add('active');

  const status = (order.status || 'pending').toLowerCase();
  const statusInfo = getStatusInfo(status);

  // 1. Order ID & Date
  if (trackDisplayOrderId) trackDisplayOrderId.textContent = order.id;

  if (trackPlacedDate && order.created_at) {
    const d = new Date(order.created_at);
    trackPlacedDate.textContent = `Placed on ${d.toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })} at ${d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
  }

  // 2. Status Badge
  if (trackStatusBadge && trackStatusBadgeText) {
    trackStatusBadge.className = `track-status-badge status-${status}`;
    trackStatusBadgeText.textContent = `${statusInfo.icon} ${statusInfo.label}`;
  }

  // 3. Cancelled vs Active Stepper
  if (status === 'cancelled') {
    if (trackCancelledBanner) {
      trackCancelledBanner.classList.add('active');
      const hist = getHistoryArray(order.status_history);
      const cancelEntry = hist.reverse().find(h => h.status === 'cancelled');
      if (cancelEntry && cancelEntry.note && trackCancelledNote) {
        trackCancelledNote.textContent = cancelEntry.note;
      }
    }
    if (trackStepperSection) trackStepperSection.style.display = 'none';
  } else {
    if (trackCancelledBanner) trackCancelledBanner.classList.remove('active');
    if (trackStepperSection) trackStepperSection.style.display = 'block';
    renderStepper(status);
  }

  // 4. Headline, Body & Business Notes
  const msgConfig = STATUS_MESSAGES[status] || STATUS_MESSAGES.pending;
  if (summaryHeadline) summaryHeadline.textContent = msgConfig.title;
  if (summaryBody) summaryBody.textContent = msgConfig.body;

  // Find latest business status note
  const historyArray = getHistoryArray(order.status_history);
  const latestEntry = historyArray.length > 0 ? historyArray[historyArray.length - 1] : null;
  if (summaryBusinessNote) {
    if (latestEntry && latestEntry.note && !latestEntry.note.startsWith('Status updated to') && latestEntry.note !== 'Order placed by customer') {
      summaryBusinessNote.style.display = 'block';
      summaryBusinessNote.innerHTML = `<strong>Note from Tohfey:</strong> "${escapeHtml(latestEntry.note)}"`;
    } else {
      summaryBusinessNote.style.display = 'none';
    }
  }

  // 4.5 Multi-Item Order Showcase
  const trackItemsSection = document.getElementById('trackItemsSection');
  const trackItemsCount = document.getElementById('trackItemsCount');
  const trackItemsTable = document.getElementById('trackItemsTable');
  const items = Array.isArray(order.items) && order.items.length > 0 ? order.items : null;

  if (items && items.length > 0) {
    if (trackItemsSection) trackItemsSection.style.display = 'block';
    if (trackItemsCount) trackItemsCount.textContent = `${items.length} ${items.length === 1 ? 'item' : 'items'}`;
    if (trackItemsTable) {
      trackItemsTable.innerHTML = `
        <thead>
          <tr>
            <th>Product</th>
            <th style="text-align: center;">Qty</th>
            <th style="text-align: right;">Unit Price</th>
            <th style="text-align: right;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(it => {
            const name = it.name || it.product_name || 'Curated Tohfa';
            const qty = it.quantity || 1;
            const price = Number(it.price) || 0;
            const lineTotal = Number(it.total || it.total_amount || (price * qty));
            const imgHtml = it.image
              ? `<img src="${safeUrlAttr(it.image)}" alt="${escapeHtml(name)}" class="track-item-img">`
              : `<div class="track-item-img" style="display:flex;align-items:center;justify-content:center;font-size:18px;">🎁</div>`;
            return `
              <tr>
                <td>
                  <div class="track-item-cell">
                    ${imgHtml}
                    <div>
                      <div class="track-item-name">${escapeHtml(name)}</div>
                      <div class="track-item-meta">${escapeHtml(it.category || 'Tohfey Exclusive')}</div>
                    </div>
                  </div>
                </td>
                <td align="center" style="font-weight: 700; color: #E4A853;">&times; ${qty}</td>
                <td align="right" style="color: rgba(244, 239, 235, 0.7);">₹${price.toLocaleString('en-IN')}</td>
                <td align="right" style="font-weight: 700; color: #FFFFFF;">₹${lineTotal.toLocaleString('en-IN')}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      `;
    }
    if (trackProductName) {
      trackProductName.textContent = `${items.length} Items: ${items.map(i => i.name).slice(0, 2).join(', ')}${items.length > 2 ? '...' : ''}`;
    }
  } else {
    if (trackItemsSection) trackItemsSection.style.display = 'none';
    if (trackProductName) trackProductName.textContent = order.product_name || 'Bespoke Tohfa';
  }

  // 5. Specification Grid
  const unitPrice = parseFloat(order.product_price) || 0;
  const quantity = parseInt(order.quantity) || 1;
  const totalAmount = parseFloat(order.total_amount) || (unitPrice * quantity);

  if (trackQuantityTotal) {
    const totalUnits = items ? items.reduce((s, it) => s + (it.quantity || 1), 0) : quantity;
    trackQuantityTotal.innerHTML = `${totalUnits} ${totalUnits === 1 ? 'unit' : 'units'} &bull; <span class="detail-val-highlight">₹${totalAmount.toLocaleString('en-IN')}</span>`;
  }

  if (trackPaymentMethod) {
    let proofUrl = order.payment_proof_url || '';
    if (!proofUrl && order.special_instructions) {
      const m = order.special_instructions.match(/\[Payment Proof:\s*([^\]]+)\]/i);
      if (m && m[1]) proofUrl = m[1].trim();
    }

    if (order.payment_method === 'online') {
      if (proofUrl) {
        trackPaymentMethod.innerHTML = `UPI / Online &bull; <a href="${safeUrlAttr(proofUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-gold);text-decoration:underline;font-weight:600;">View Proof 📎</a>`;
      } else {
        trackPaymentMethod.textContent = 'UPI / Online Payment';
      }
    } else {
      trackPaymentMethod.textContent = 'Cash on Delivery (COD)';
    }
  }

  if (trackDeliveryCity) {
    trackDeliveryCity.textContent = order.delivery_city || 'Not specified';
  }

  if (trackDeliveryDate) {
    if (order.delivery_date) {
      const dd = new Date(order.delivery_date);
      trackDeliveryDate.textContent = isNaN(dd.getTime()) 
        ? order.delivery_date 
        : dd.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    } else {
      trackDeliveryDate.textContent = 'To be confirmed';
    }
  }

  if (trackCustomerName) {
    trackCustomerName.textContent = order.customer_name ? escapeHtml(order.customer_name) : 'Valued Patron';
  }

  // 6. Timeline History Log
  renderHistoryTimeline(historyArray, order.created_at);

  // 7. WhatsApp Button Customization
  if (trackWhatsAppBtn) {
    const waText = `Hi Tohfey! I am tracking my order ${encodeURIComponent(order.id)} (${encodeURIComponent(order.product_name)}). Could you provide an update?`;
    trackWhatsAppBtn.href = `https://wa.me/919892238706?text=${waText}`;
  }

  // Smooth scroll into result card if not in viewport
  trackResultWrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// --------------------------------------------------------------------------
// Stepper Rendering Logic
// --------------------------------------------------------------------------
function renderStepper(currentStatus) {
  const steps = [
    { el: stepPlaced, key: 'pending' },
    { el: stepConfirmed, key: 'confirmed' },
    { el: stepPreparing, key: 'preparing' },
    { el: stepShipped, key: 'shipped' },
    { el: stepDelivered, key: 'delivered' }
  ];

  const currentIndex = STATUS_PIPELINE.indexOf(currentStatus);
  const activeIdx = currentIndex >= 0 ? currentIndex : 0;

  steps.forEach((step, idx) => {
    if (!step.el) return;
    step.el.classList.remove('active', 'completed');

    if (idx < activeIdx) {
      step.el.classList.add('completed');
    } else if (idx === activeIdx) {
      step.el.classList.add('active');
    }
  });

  if (trackStepperFill) {
    const fillPercent = STATUS_MESSAGES[currentStatus] ? STATUS_MESSAGES[currentStatus].fill : '10%';
    trackStepperFill.style.width = fillPercent;
  }
}

// --------------------------------------------------------------------------
// Status History Audit Log
// --------------------------------------------------------------------------
function renderHistoryTimeline(historyArray, createdAt) {
  if (!trackHistoryList) return;

  if (!historyArray || historyArray.length === 0) {
    trackHistoryList.innerHTML = `
      <div class="track-history-item">
        <div class="history-dot"></div>
        <div class="history-content">
          <div class="history-header">
            <span class="history-status-label">Order Registered</span>
            <span class="history-time">${formatDate(createdAt)}</span>
          </div>
          <div class="history-note">Your order was recorded in our database.</div>
        </div>
      </div>
    `;
    return;
  }

  // Reverse so newest appears on top of timeline
  const reversed = [...historyArray].reverse();

  trackHistoryList.innerHTML = reversed.map((entry) => {
    const statusMeta = getStatusInfo(entry.status);
    const dateFormatted = formatDate(entry.timestamp);

    return `
      <div class="track-history-item">
        <div class="history-dot" style="border-color: ${statusMeta.color};"></div>
        <div class="history-content">
          <div class="history-header">
            <span class="history-status-label" style="color: ${statusMeta.color};">
              ${statusMeta.icon} ${escapeHtml(statusMeta.label)}
            </span>
            <span class="history-time">${dateFormatted}</span>
          </div>
          <div class="history-note">${escapeHtml(entry.note || `Status marked as ${statusMeta.label}`)}</div>
        </div>
      </div>
    `;
  }).join('');
}

function getHistoryArray(rawHistory) {
  if (Array.isArray(rawHistory)) return rawHistory;
  if (typeof rawHistory === 'string') {
    try {
      const parsed = JSON.parse(rawHistory);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {}
  }
  return [];
}

function formatDate(dateString) {
  if (!dateString) return '';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return dateString;

  return d.toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }) + ' at ' + d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

// --------------------------------------------------------------------------
// Not Found / Error State
// --------------------------------------------------------------------------
function showOrderNotFound(orderId, customMsg) {
  if (trackResultWrapper) trackResultWrapper.classList.remove('active');
  if (trackErrorCard) {
    trackErrorCard.classList.add('active');
    if (trackErrorTitle) trackErrorTitle.textContent = `Order "${escapeHtml(orderId)}" Not Found`;
    if (trackErrorMessage) {
      trackErrorMessage.textContent = customMsg || `We could not find an active Tohfey order matching "${orderId}". Please verify the Order ID in your confirmation email (format: TF-XXXXXX-XXXXX).`;
    }
    trackErrorCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

// --------------------------------------------------------------------------
// Copy ID & Share Link Action Listeners
// --------------------------------------------------------------------------
if (copyTrackIdBtn) {
  copyTrackIdBtn.addEventListener('click', async () => {
    if (!currentActiveOrderId) return;
    try {
      await navigator.clipboard.writeText(currentActiveOrderId);
      if (copyTrackIdText) copyTrackIdText.textContent = 'Copied!';
      setTimeout(() => {
        if (copyTrackIdText) copyTrackIdText.textContent = 'Copy';
      }, 2500);
    } catch (_) {}
  });
}

if (btnTrackShare) {
  btnTrackShare.addEventListener('click', async () => {
    if (!currentActiveOrderId) return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Tohfey Order Track — ${currentActiveOrderId}`,
          text: `Track live status for Tohfey Order #${currentActiveOrderId}`,
          url: url
        });
      } else {
        await navigator.clipboard.writeText(url);
        if (shareBtnText) shareBtnText.textContent = 'Link Copied!';
        setTimeout(() => {
          if (shareBtnText) shareBtnText.textContent = 'Share Link';
        }, 2500);
      }
    } catch (_) {
      try {
        await navigator.clipboard.writeText(url);
        if (shareBtnText) shareBtnText.textContent = 'Link Copied!';
        setTimeout(() => {
          if (shareBtnText) shareBtnText.textContent = 'Share Link';
        }, 2500);
      } catch (_) {}
    }
  });
}

// Refresh Status Listener
if (btnTrackRefresh) {
  btnTrackRefresh.addEventListener('click', () => {
    if (currentActiveOrderId) {
      executeTrack(currentActiveOrderId, true);
    }
  });
}
