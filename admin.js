// ==========================================================================
// TOHFEY — Business Portal Management Logic
// ==========================================================================

import { 
  getCategories, 
  saveCategories, 
  getProducts, 
  upsertProduct, 
  deleteProduct, 
  addCategory, 
  deleteCategory,
  resetToDefaults,
  uploadMediaToServer,
  pushSeedsToSupabase,
  syncCatalogWithServer,
  getHighlightBeltConfig,
  saveHighlightBeltConfig,
  getVideoStories,
  getAllVideoStories,
  saveVideoStory,
  deleteVideoStory,
  toggleVideoStoryStatus
} from './catalog-data.js';

import {
  getSupabase,
  getSupabaseConfig,
  saveSupabaseConfig,
  clearSupabaseConfig,
  testSupabaseConnection,
  isSupabaseConfigured
} from './supabaseClient.js';

import {
  getOrders,
  createOrder,
  updateOrderStatus,
  updateOrderNotes,
  getOrderStats,
  ORDER_STATUSES,
  getStatusInfo,
  syncOrdersWithServer,
  forceRefreshOrdersFromCloud,
  setupOrderRealtimeListener,
  startOrdersAutoSync,
  stopOrdersAutoSync
} from './order-data.js';

// Credentials for authorized business access
const VALID_BUSINESS_ID = 'admin@tohfey.com';
const VALID_PASSWORD = 'tohfey2026';
const AUTH_KEY = 'tohfey_admin_session_auth';

// State
let currentTab = 'tabOrders';
let workingMediaList = [];
let isOrdersSyncing = false;

// DOM Elements - Screens
const loginScreen = document.getElementById('loginScreen');
const dashboardScreen = document.getElementById('dashboardScreen');
const loginForm = document.getElementById('loginForm');
const businessIdInput = document.getElementById('businessId');
const businessPasswordInput = document.getElementById('businessPassword');
const loginErrorMsg = document.getElementById('loginError');
const logoutBtn = document.getElementById('logoutBtn');

// DOM Elements - Dashboard
const statProductsCount = document.getElementById('statProductsCount');
const statCategoriesCount = document.getElementById('statCategoriesCount');
const statMediaCount = document.getElementById('statMediaCount');
const resetDataBtn = document.getElementById('resetDataBtn');

const tabLinks = document.querySelectorAll('.admin-tab-link');
const tabPanes = document.querySelectorAll('.admin-tab-pane');

// DOM Elements - Products
const openNewProductBtn = document.getElementById('openNewProductBtn');
const adminSearchInput = document.getElementById('adminSearchInput');
const adminCategorySelect = document.getElementById('adminCategorySelect');
const adminProductsTableBody = document.getElementById('adminProductsTableBody');

// DOM Elements - Categories
const addCategoryForm = document.getElementById('addCategoryForm');
const newCatName = document.getElementById('newCatName');
const newCatIcon = document.getElementById('newCatIcon');
const newCatDesc = document.getElementById('newCatDesc');
const categoriesList = document.getElementById('categoriesList');

// DOM Elements - Product Modal
const productModal = document.getElementById('productModal');
const productModalBackdrop = document.getElementById('productModalBackdrop');
const productModalClose = document.getElementById('productModalClose');
const cancelProductBtn = document.getElementById('cancelProductBtn');
const productForm = document.getElementById('productForm');
const productModalTitle = document.getElementById('productModalTitle');
const editProductId = document.getElementById('editProductId');
const prodName = document.getElementById('prodName');
const prodCategory = document.getElementById('prodCategory');
const prodPrice = document.getElementById('prodPrice');
const prodBadge = document.getElementById('prodBadge');
const prodDesc = document.getElementById('prodDesc');

// DOM Elements - Product Discounts & Promotional Offers
const prodHasDiscount = document.getElementById('prodHasDiscount');
const prodOriginalPrice = document.getElementById('prodOriginalPrice');
const prodDiscountPercent = document.getElementById('prodDiscountPercent');
const prodDiscountBadge = document.getElementById('prodDiscountBadge');
const discountDetailsContainer = document.getElementById('discountDetailsContainer');
const discountSavingsText = document.getElementById('discountSavingsText');
const adminDiscountFilter = document.getElementById('adminDiscountFilter');

// DOM Elements - Media Manager
const mediaItemsGrid = document.getElementById('mediaItemsGrid');
const currentMediaCount = document.getElementById('currentMediaCount');
const mediaFileInput = document.getElementById('mediaFileInput');
const mediaTypeSelect = document.getElementById('mediaTypeSelect');
const mediaUrlInput = document.getElementById('mediaUrlInput');
const addMediaUrlBtn = document.getElementById('addMediaUrlBtn');

// DOM Elements - Artisanal Video Stories Management
const statSpotlightCount = document.getElementById('statSpotlightCount');
const spotlightCountBadge = document.getElementById('spotlightCountBadge');
const statCardSpotlight = document.getElementById('statCardSpotlight');
const tabBtnSpotlight = document.getElementById('tabBtnSpotlight');
const spotlightConfigForm = document.getElementById('spotlightConfigForm');
const spotlightEnabledToggle = document.getElementById('spotlightEnabledToggle');
const spotlightBadgeInput = document.getElementById('spotlightBadgeInput');
const spotlightTitleInput = document.getElementById('spotlightTitleInput');
const spotlightSubtitleInput = document.getElementById('spotlightSubtitleInput');
const spotlightSpeedSelect = document.getElementById('spotlightSpeedSelect');
const saveSpotlightConfigBtn = document.getElementById('saveSpotlightConfigBtn');
const spotlightStatusTag = document.getElementById('spotlightStatusTag');
const previewSpeedBadge = document.getElementById('previewSpeedBadge');
const simPillText = document.getElementById('simPillText');
const simTitleText = document.getElementById('simTitleText');
const simSubtitleText = document.getElementById('simSubtitleText');
const simStoriesTrack = document.getElementById('simStoriesTrack');
const simCountLabel = document.getElementById('simCountLabel');
const storiesCount = document.getElementById('storiesCount');
const storySearchInput = document.getElementById('storySearchInput');
const storiesTableBody = document.getElementById('storiesTableBody');
const openAddStoryModalBtn = document.getElementById('openAddStoryModalBtn');
const openAddStoryModalBtn2 = document.getElementById('openAddStoryModalBtn2');

// Story Modal Elements
const storyModal = document.getElementById('storyModal');
const storyModalBackdrop = document.getElementById('storyModalBackdrop');
const storyModalClose = document.getElementById('storyModalClose');
const storyModalCloseBtn = document.getElementById('storyModalCloseBtn');
const storyForm = document.getElementById('storyForm');
const storyModalTitle = document.getElementById('storyModalTitle');
const storyIdInput = document.getElementById('storyId');
const storyTitleInput = document.getElementById('storyTitleInput');
const storyBadgeInput = document.getElementById('storyBadgeInput');
const storyFileInput = document.getElementById('storyFileInput');
const storyUrlInput = document.getElementById('storyUrlInput');
const storyUploadProgress = document.getElementById('storyUploadProgress');
const storyPreviewWrap = document.getElementById('storyPreviewWrap');
const storyModalPreviewVideo = document.getElementById('storyModalPreviewVideo');
const storyPosterInput = document.getElementById('storyPosterInput');
const storyCaptionInput = document.getElementById('storyCaptionInput');
const storyProductSelect = document.getElementById('storyProductSelect');
const storyCtaInput = document.getElementById('storyCtaInput');
const storyIsActiveInput = document.getElementById('storyIsActiveInput');
const saveStoryBtn = document.getElementById('saveStoryBtn');
const prodIsHighlighted = document.getElementById('prodIsHighlighted');
const prodHighlightBadge = document.getElementById('prodHighlightBadge');
const prodHighlightBadgeGroup = document.getElementById('prodHighlightBadgeGroup');

// --------------------------------------------------------------------------
// 1. Authentication System
// --------------------------------------------------------------------------
let isLoggingIn = false;

async function checkAuth() {
  const isAuth = sessionStorage.getItem(AUTH_KEY) === 'true';
  if (isAuth) {
    showDashboard();

    // Verify / restore Supabase Auth session if needed
    try {
      const supabase = getSupabase();
      if (supabase) {
        const { data } = await supabase.auth.getSession().catch(() => ({ data: {} }));
        if (!data || !data.session) {
          console.log('🔄 Re-establishing Supabase session for authorized admin access...');
          await supabase.auth.signInWithPassword({
            email: VALID_BUSINESS_ID,
            password: VALID_PASSWORD
          }).catch(err => console.warn('Supabase session restore note:', err.message));
        }
      }
    } catch (_) {}

    // Hook up authenticated realtime channel & start polling fallback
    setupOrderRealtimeListener(true);
    startOrdersAutoSync(8000);

    // Fetch live orders from Supabase immediately on startup
    isOrdersSyncing = true;
    renderOrdersTable();
    await syncOrdersWithServer();
    isOrdersSyncing = false;
    refreshAllData();
  } else {
    stopOrdersAutoSync();
    showLogin();
  }
}

function showLogin() {
  loginScreen.classList.add('active');
  dashboardScreen.classList.remove('active');
}

function showDashboard() {
  loginScreen.classList.remove('active');
  dashboardScreen.classList.add('active');
  updateCloudStatusUI();
  initSpotlightManager();
  switchToTab('tabOrders');
  refreshAllData();
}

if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isLoggingIn) return;

    const id = businessIdInput.value.trim().toLowerCase();
    const pwd = businessPasswordInput.value;

    if (!id || !pwd) {
      loginErrorMsg.textContent = 'Please enter both your Business Email and Password.';
      loginErrorMsg.style.display = 'block';
      return;
    }

    const submitBtn = loginForm.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn ? submitBtn.innerHTML : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span>⏳ Verifying Credentials...</span>';
    }

    let authenticated = false;
    const targetEmail = id.includes('@') ? id : VALID_BUSINESS_ID;

    // 1. Authenticate with Supabase Auth (Production Cloud Accounts)
    try {
      const supabase = getSupabase();
      if (supabase) {
        const { error: authErr } = await supabase.auth.signInWithPassword({
          email: targetEmail,
          password: pwd
        });
        if (!authErr) {
          authenticated = true;
          console.log('✅ Supabase Auth session active for admin operations');
        } else {
          console.warn('Supabase Auth login note:', authErr.message);
        }
      }
    } catch (err) {
      console.warn('Supabase auth attempt error:', err);
    }

    // 2. Fallback to authorized admin credentials (and ensure Supabase session is established)
    if (!authenticated && (id === VALID_BUSINESS_ID.toLowerCase() || id === 'tohfey_admin') && pwd === VALID_PASSWORD) {
      authenticated = true;
      try {
        const supabase = getSupabase();
        if (supabase) {
          await supabase.auth.signInWithPassword({
            email: VALID_BUSINESS_ID,
            password: VALID_PASSWORD
          }).catch(() => {});
        }
      } catch (_) {}
    }

    if (authenticated) {
      isLoggingIn = true;
      loginErrorMsg.style.display = 'none';
      sessionStorage.setItem(AUTH_KEY, 'true');

      // Open dashboard
      showDashboard();

      // Hook up realtime listener with the new authenticated session
      setupOrderRealtimeListener(true);

      // Start automatic background polling (dual-sync)
      startOrdersAutoSync(8000);

      // Fetch fresh orders immediately from Supabase and render
      isOrdersSyncing = true;
      renderOrdersTable();
      await syncOrdersWithServer();
      isOrdersSyncing = false;
      refreshAllData();

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnText;
      }
      isLoggingIn = false;
    } else {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnText;
      }
      loginErrorMsg.textContent = 'Invalid Business ID or Security Password. Please check and try again.';
      loginErrorMsg.style.display = 'block';
    }
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener('click', (e) => {
    e.preventDefault();
    stopOrdersAutoSync();
    sessionStorage.removeItem(AUTH_KEY);
    showLogin();

    try {
      const supabase = getSupabase();
      if (supabase) {
        supabase.auth.signOut().catch(() => {});
      }
    } catch (_) {}
  });
}

// Re-sync when Supabase session rotates or changes
try {
  const supabase = getSupabase();
  if (supabase) {
    supabase.auth.onAuthStateChange(async (event) => {
      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && sessionStorage.getItem(AUTH_KEY) === 'true') {
        console.log('🔄 Supabase auth active, refreshing orders and realtime channel...');
        setupOrderRealtimeListener(true);
        await syncOrdersWithServer(true);
        refreshAllData();
      }
    });
  }
} catch (_) {}

// --------------------------------------------------------------------------
// 2. Tab Navigation
// --------------------------------------------------------------------------
tabLinks.forEach(link => {
  link.addEventListener('click', () => {
    tabLinks.forEach(l => l.classList.remove('active'));
    tabPanes.forEach(p => p.classList.remove('active'));

    link.classList.add('active');
    const target = link.getAttribute('data-target');
    const targetPane = document.getElementById(target);
    if (targetPane) targetPane.classList.add('active');
    currentTab = target;
  });
});

// --------------------------------------------------------------------------
// 3. Stats & Global Data Refresh
// --------------------------------------------------------------------------
function refreshAllData() {
  const products = getProducts();
  const categories = getCategories();

  // Update Stats
  if (statProductsCount) statProductsCount.textContent = products.length;
  if (statCategoriesCount) statCategoriesCount.textContent = categories.length;
  
  const totalMedia = products.reduce((acc, p) => acc + (p.media ? p.media.length : 0), 0);
  if (statMediaCount) statMediaCount.textContent = totalMedia;

  // Refresh Subviews
  populateCategorySelects();
  renderProductsTable();
  renderCategoriesList();
  renderSpotlightSection();
  updateOrderStatsUI();
  renderOrdersTable();
}

function populateCategorySelects() {
  const categories = getCategories();
  
  // Filter Dropdown in toolbar
  if (adminCategorySelect) {
    const currentVal = adminCategorySelect.value;
    adminCategorySelect.innerHTML = '<option value="All">All Categories</option>';
    categories.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.name;
      opt.textContent = `${c.icon || '🎁'} ${c.name}`;
      adminCategorySelect.appendChild(opt);
    });
    adminCategorySelect.value = currentVal || 'All';
  }

  // Modal Category Select
  if (prodCategory) {
    prodCategory.innerHTML = '';
    categories.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.name;
      opt.textContent = `${c.icon || '🎁'} ${c.name}`;
      prodCategory.appendChild(opt);
    });
  }
}

// --------------------------------------------------------------------------
// 4. Products Management
// --------------------------------------------------------------------------
function renderProductsTable() {
  if (!adminProductsTableBody) return;

  const products = getProducts();
  const searchQuery = (adminSearchInput ? adminSearchInput.value.trim().toLowerCase() : '');
  const catFilter = (adminCategorySelect ? adminCategorySelect.value : 'All');
  const discountFilter = (adminDiscountFilter ? adminDiscountFilter.value : 'All');

  const filtered = products.filter(p => {
    const matchesSearch = !searchQuery || 
      p.name.toLowerCase().includes(searchQuery) || 
      (p.category && p.category.toLowerCase().includes(searchQuery)) ||
      (p.description && p.description.toLowerCase().includes(searchQuery));
    
    const matchesCat = catFilter === 'All' || 
      (p.category && p.category.toLowerCase() === catFilter.toLowerCase());

    const hasDiscount = p.original_price && Number(p.original_price) > Number(p.price);
    const matchesDiscount = discountFilter === 'All' ||
      (discountFilter === 'Discounted' && hasDiscount) ||
      (discountFilter === 'Regular' && !hasDiscount);

    return matchesSearch && matchesCat && matchesDiscount;
  });

  if (filtered.length === 0) {
    adminProductsTableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 40px; color: var(--text-light);">
          No products found matching your search.
        </td>
      </tr>
    `;
    return;
  }

  adminProductsTableBody.innerHTML = filtered.map(prod => {
    const firstMedia = prod.media && prod.media[0] 
      ? prod.media[0].url 
      : 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=200&q=80';

    const mediaCount = prod.media ? prod.media.length : 0;
    const videoCount = prod.media ? prod.media.filter(m => m.type === 'video').length : 0;
    const imageCount = mediaCount - videoCount;

    const hasDiscount = prod.original_price && Number(prod.original_price) > Number(prod.price);
    const discountPercent = prod.discount_percent || (hasDiscount ? Math.round(((prod.original_price - prod.price) / prod.original_price) * 100) : 0);
    const discountBadge = prod.discount_badge || (discountPercent ? `${discountPercent}% OFF` : 'Offer');

    const priceCellHtml = hasDiscount ? `
      <div class="table-price-wrap">
        <span class="table-price">₹${Number(prod.price).toLocaleString('en-IN')}</span>
        <div class="table-price-sub">
          <del class="table-original-price">₹${Number(prod.original_price).toLocaleString('en-IN')}</del>
          <span class="table-discount-pill">${discountBadge}</span>
        </div>
      </div>
    ` : `
      <span class="table-price">₹${Number(prod.price).toLocaleString('en-IN')}</span>
    `;

    return `
      <tr>
        <td>
          <div class="table-product-cell">
            <img src="${firstMedia}" alt="${prod.name}" class="table-product-thumb" />
            <div class="table-product-info">
              <span class="table-product-title" title="${prod.name}">${prod.name}</span>
              <span class="table-product-desc-snippet" title="${prod.description || ''}">${prod.description || ''}</span>
            </div>
          </div>
        </td>
        <td>
          <span style="font-weight: 500;">${prod.category || '—'}</span>
        </td>
        <td>
          ${priceCellHtml}
        </td>
        <td>
          <div class="table-media-pills">
            <span>${mediaCount} slides</span>
            <span>(${imageCount}📷 ${videoCount ? `+ ${videoCount}🎥` : ''})</span>
          </div>
        </td>
        <td>
          ${prod.badge ? `<span class="table-badge">${prod.badge}</span>` : '<span style="color: var(--text-light); font-size: 0.8rem;">—</span>'}
        </td>
        <td>
          <button type="button" class="btn-toggle-inventory-spotlight ${prod.is_highlighted ? 'active' : 'inactive'}" data-spotlight-id="${prod.id}" title="${prod.is_highlighted ? 'Featured in Artisanal Spotlight. Click to remove.' : 'Click to add to Artisanal Spotlight.'}">
            ${prod.is_highlighted ? '⭐ In Spotlight' : '+ Feature'}
          </button>
        </td>
        <td>
          <div class="table-actions">
            <button class="btn-action-edit" data-edit-id="${prod.id}">Edit</button>
            <button class="btn-action-delete" data-delete-id="${prod.id}">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  // Wire up Spotlight Quick Toggle buttons
  adminProductsTableBody.querySelectorAll('.btn-toggle-inventory-spotlight').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-spotlight-id');
      const products = getProducts();
      const item = products.find(p => p.id === id);
      const newStatus = !(item && item.is_highlighted);
      btn.disabled = true;
      await toggleProductHighlight(id, newStatus, 'Curator’s Choice');
      refreshAllData();
    });
  });

  // Wire up Edit & Delete buttons
  adminProductsTableBody.querySelectorAll('.btn-action-edit').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-edit-id');
      openEditProductModal(id);
    });
  });

  adminProductsTableBody.querySelectorAll('.btn-action-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-delete-id');
      if (confirm('Are you sure you want to delete this product? It will be removed immediately from the storefront for all users.')) {
        btn.disabled = true;
        btn.textContent = 'Deleting...';
        await deleteProduct(id);
        refreshAllData();
      }
    });
  });
}

if (adminSearchInput) {
  adminSearchInput.addEventListener('input', renderProductsTable);
}
if (adminCategorySelect) {
  adminCategorySelect.addEventListener('change', renderProductsTable);
}
if (adminDiscountFilter) {
  adminDiscountFilter.addEventListener('change', renderProductsTable);
}

// --------------------------------------------------------------------------
// 5. Category Management
// --------------------------------------------------------------------------
function renderCategoriesList() {
  if (!categoriesList) return;
  const categories = getCategories();
  const products = getProducts();

  categoriesList.innerHTML = categories.map(cat => {
    const associatedCount = products.filter(p => p.category?.toLowerCase() === cat.name.toLowerCase()).length;

    return `
      <div class="category-row-item">
        <div class="cat-item-info">
          <div class="cat-item-icon">${cat.icon || '🎁'}</div>
          <div>
            <div class="cat-item-name">${cat.name}</div>
            <div class="cat-item-desc">${associatedCount} products • ${cat.description || 'No description'}</div>
          </div>
        </div>
        <div>
          <button class="btn-action-delete" data-del-cat="${cat.name}">Remove</button>
        </div>
      </div>
    `;
  }).join('');

  categoriesList.querySelectorAll('.btn-action-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      const catName = btn.getAttribute('data-del-cat');
      if (categories.length <= 1) {
        alert('You must retain at least one category.');
        return;
      }
      if (confirm(`Remove the "${catName}" category? Products under this category will remain, but the filter will be removed.`)) {
        btn.disabled = true;
        btn.textContent = 'Deleting...';
        await deleteCategory(catName);
        refreshAllData();
      }
    });
  });
}

if (addCategoryForm) {
  addCategoryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = newCatName.value.trim();
    const icon = newCatIcon.value.trim() || '🎁';
    const desc = newCatDesc.value.trim();

    if (!name) return;

    const submitBtn = addCategoryForm.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating...';
    }

    try {
      const success = await addCategory(name, icon, desc);
      if (success) {
        addCategoryForm.reset();
        newCatIcon.value = '✨';
        refreshAllData();
      } else {
        alert('Category with this name already exists.');
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Category';
      }
    }
  });
}

// --------------------------------------------------------------------------
// 6. Product Modal & Multi-Media Manager
// --------------------------------------------------------------------------
// 6. Product Modal & Multi-Media Manager & Discount Engine
// --------------------------------------------------------------------------
function updateDiscountLivePreview(source = 'general') {
  if (!prodHasDiscount || !prodHasDiscount.checked) {
    if (discountDetailsContainer) discountDetailsContainer.style.display = 'none';
    return;
  }
  if (discountDetailsContainer) discountDetailsContainer.style.display = 'block';

  const origPrice = parseFloat(prodOriginalPrice ? prodOriginalPrice.value : 0) || 0;
  const currentPrice = parseFloat(prodPrice ? prodPrice.value : 0) || 0;
  const discountRate = parseInt(prodDiscountPercent ? prodDiscountPercent.value : 0, 10) || 0;

  if (source === 'percent' && origPrice > 0 && discountRate > 0) {
    const calculatedPrice = Math.max(0, Math.round(origPrice * (1 - discountRate / 100)));
    if (prodPrice) prodPrice.value = calculatedPrice;
  } else if (source === 'price' && origPrice > 0 && currentPrice > 0 && origPrice > currentPrice) {
    const rate = Math.round(((origPrice - currentPrice) / origPrice) * 100);
    if (prodDiscountPercent) prodDiscountPercent.value = rate;
  } else if (source === 'original' && origPrice > 0) {
    if (discountRate > 0) {
      const calculatedPrice = Math.max(0, Math.round(origPrice * (1 - discountRate / 100)));
      if (prodPrice) prodPrice.value = calculatedPrice;
    } else if (currentPrice > 0 && origPrice > currentPrice) {
      const rate = Math.round(((origPrice - currentPrice) / origPrice) * 100);
      if (prodDiscountPercent) prodDiscountPercent.value = rate;
    }
  }

  // Update live preview message
  const finalOrig = parseFloat(prodOriginalPrice ? prodOriginalPrice.value : 0) || 0;
  const finalSale = parseFloat(prodPrice ? prodPrice.value : 0) || 0;

  if (discountSavingsText) {
    if (finalOrig > 0 && finalSale > 0 && finalOrig > finalSale) {
      const savedAmount = finalOrig - finalSale;
      const rate = Math.round((savedAmount / finalOrig) * 100);
      discountSavingsText.innerHTML = `🎉 Customer pays <strong>₹${finalSale.toLocaleString('en-IN')}</strong> • Saves <strong>₹${savedAmount.toLocaleString('en-IN')}</strong> (${rate}% OFF)`;
    } else if (finalOrig > 0 && finalSale >= finalOrig) {
      discountSavingsText.innerHTML = `<span style="color: #CF5C5C; font-weight: 600;">⚠️ Selling Price (₹${finalSale}) must be less than Original MRP (₹${finalOrig})</span>`;
    } else {
      discountSavingsText.textContent = 'Enter an Original Price and Discount to preview customer savings';
    }
  }
}

// Attach Discount Calculation Listeners
if (prodHasDiscount) {
  prodHasDiscount.addEventListener('change', () => {
    if (prodHasDiscount.checked) {
      if (discountDetailsContainer) discountDetailsContainer.style.display = 'block';
      if ((!prodOriginalPrice || !prodOriginalPrice.value) && prodPrice && prodPrice.value) {
        const cur = parseFloat(prodPrice.value) || 0;
        if (cur > 0 && prodOriginalPrice) {
          prodOriginalPrice.value = Math.round(cur * 1.2);
        }
      }
      updateDiscountLivePreview('original');
    } else {
      if (discountDetailsContainer) discountDetailsContainer.style.display = 'none';
    }
  });
}
if (prodOriginalPrice) {
  prodOriginalPrice.addEventListener('input', () => updateDiscountLivePreview('original'));
}
if (prodDiscountPercent) {
  prodDiscountPercent.addEventListener('input', () => updateDiscountLivePreview('percent'));
}
if (prodPrice) {
  prodPrice.addEventListener('input', () => {
    if (prodHasDiscount && prodHasDiscount.checked) {
      updateDiscountLivePreview('price');
    }
  });
}

function openNewProductModal() {
  productModalTitle.textContent = 'Add New Product';
  editProductId.value = '';
  prodName.value = '';
  prodPrice.value = '';
  prodBadge.value = '';
  prodDesc.value = '';
  
  if (prodHasDiscount) prodHasDiscount.checked = false;
  if (prodOriginalPrice) prodOriginalPrice.value = '';
  if (prodDiscountPercent) prodDiscountPercent.value = '';
  if (prodDiscountBadge) prodDiscountBadge.value = '';
  if (discountDetailsContainer) discountDetailsContainer.style.display = 'none';
  if (discountSavingsText) discountSavingsText.textContent = 'Enter an Original Price and Discount to preview customer savings';

  if (prodIsHighlighted) prodIsHighlighted.checked = false;
  if (prodHighlightBadge) prodHighlightBadge.value = '';
  if (prodHighlightBadgeGroup) prodHighlightBadgeGroup.style.display = 'none';

  // Default sample media
  workingMediaList = [];
  renderMediaItems();

  populateCategorySelects();
  productModal.classList.add('open');
}

function openEditProductModal(productId) {
  const products = getProducts();
  const prod = products.find(p => p.id === productId);
  if (!prod) return;

  productModalTitle.textContent = `Edit "${prod.name}"`;
  editProductId.value = prod.id;
  prodName.value = prod.name;
  prodPrice.value = prod.price;
  prodBadge.value = prod.badge || '';
  prodDesc.value = prod.description || '';

  const hasDiscount = !!(prod.original_price && Number(prod.original_price) > Number(prod.price));
  if (prodHasDiscount) prodHasDiscount.checked = hasDiscount;
  if (prodOriginalPrice) prodOriginalPrice.value = prod.original_price || '';
  if (prodDiscountPercent) {
    prodDiscountPercent.value = prod.discount_percent || (hasDiscount ? Math.round(((prod.original_price - prod.price) / prod.original_price) * 100) : '');
  }
  if (prodDiscountBadge) prodDiscountBadge.value = prod.discount_badge || '';
  if (discountDetailsContainer) discountDetailsContainer.style.display = hasDiscount ? 'block' : 'none';
  updateDiscountLivePreview();

  if (prodIsHighlighted) {
    prodIsHighlighted.checked = !!prod.is_highlighted;
  }
  if (prodHighlightBadge) {
    prodHighlightBadge.value = prod.highlight_badge || '';
  }
  if (prodHighlightBadgeGroup) {
    prodHighlightBadgeGroup.style.display = prod.is_highlighted ? 'block' : 'none';
  }

  populateCategorySelects();
  if (prod.category) prodCategory.value = prod.category;

  workingMediaList = prod.media ? JSON.parse(JSON.stringify(prod.media)) : [];
  renderMediaItems();

  productModal.classList.add('open');
}

function closeProductModal() {
  productModal.classList.remove('open');
}

if (prodIsHighlighted) {
  prodIsHighlighted.addEventListener('change', () => {
    if (prodHighlightBadgeGroup) {
      prodHighlightBadgeGroup.style.display = prodIsHighlighted.checked ? 'block' : 'none';
    }
  });
}

if (openNewProductBtn) openNewProductBtn.addEventListener('click', openNewProductModal);
if (productModalClose) productModalClose.addEventListener('click', closeProductModal);
if (cancelProductBtn) cancelProductBtn.addEventListener('click', closeProductModal);
if (productModalBackdrop) productModalBackdrop.addEventListener('click', closeProductModal);

// Render Media Previews in Modal
function renderMediaItems() {
  if (!mediaItemsGrid) return;

  if (currentMediaCount) {
    currentMediaCount.textContent = `${workingMediaList.length} ${workingMediaList.length === 1 ? 'item' : 'items'}`;
  }

  if (workingMediaList.length === 0) {
    mediaItemsGrid.innerHTML = `
      <div style="grid-column: 1 / -1; font-size: 0.82rem; color: var(--text-light); text-align: center; padding: 16px 0;">
        No media added yet. Upload local images or add image/video URLs below.
      </div>
    `;
    return;
  }

  mediaItemsGrid.innerHTML = workingMediaList.map((item, idx) => {
    return `
      <div class="media-preview-tile">
        <span class="tile-type-tag">${item.type.toUpperCase()}</span>
        <button type="button" class="tile-delete-btn" data-remove-idx="${idx}" title="Remove media">&times;</button>
        ${item.type === 'video' 
          ? `<video src="${item.url}" muted></video>` 
          : `<img src="${item.url}" alt="Preview ${idx + 1}" />`
        }
      </div>
    `;
  }).join('');

  mediaItemsGrid.querySelectorAll('.tile-delete-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.getAttribute('data-remove-idx'), 10);
      workingMediaList.splice(idx, 1);
      renderMediaItems();
    });
  });
}

// Compress and optimize uploaded images via canvas to fit smoothly in storage
function compressImageFile(file, maxWidth = 1200, maxHeight = 1200, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file format'));
      img.onload = () => {
        let w = img.naturalWidth;
        let h = img.naturalHeight;

        if (w > maxWidth || h > maxHeight) {
          const ratio = Math.min(maxWidth / w, maxHeight / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedDataUrl);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// Local File Upload with Auto-Optimization & Disk Persistence
if (mediaFileInput) {
  mediaFileInput.addEventListener('change', async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    try {
      // 1. Try uploading to server disk (saves to uploads/ folder)
      try {
        const uploaded = await uploadMediaToServer(file);
        workingMediaList.push(uploaded);
      } catch (srvErr) {
        console.warn('Server upload fallback to optimized local base64:', srvErr);
        const compressedDataUrl = await compressImageFile(file);
        workingMediaList.push({
          type: 'image',
          url: compressedDataUrl,
          caption: file.name
        });
      }
      renderMediaItems();
    } catch (err) {
      console.error('Image upload error:', err);
      alert('Unable to process the selected image file. Please try another image.');
    } finally {
      mediaFileInput.value = '';
    }
  });
}

// Add Media by URL (Image or Video)
if (addMediaUrlBtn) {
  addMediaUrlBtn.addEventListener('click', () => {
    const url = mediaUrlInput.value.trim();
    const type = mediaTypeSelect.value;

    if (!url) {
      alert('Please enter a valid image or video URL.');
      return;
    }

    workingMediaList.push({
      type: type,
      url: url,
      caption: ''
    });

    mediaUrlInput.value = '';
    renderMediaItems();
  });
}

// Save Product Form
if (productForm) {
  productForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const saveBtn = document.getElementById('saveProductBtn');
    const prevText = saveBtn ? saveBtn.textContent : 'Save Product';
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving to Cloud...';
    }

    const id = editProductId.value || 'prod-' + Date.now();
    const name = prodName.value.trim();
    const category = prodCategory.value;
    const price = parseFloat(prodPrice.value) || 0;
    const badge = prodBadge.value.trim();
    const description = prodDesc.value.trim();

    // Discount Processing
    const hasDiscount = prodHasDiscount && prodHasDiscount.checked;
    let originalPrice = null;
    let discountPercent = null;
    let discountBadge = '';

    if (hasDiscount) {
      originalPrice = prodOriginalPrice && prodOriginalPrice.value ? parseFloat(prodOriginalPrice.value) || null : null;
      if (originalPrice && originalPrice <= price) {
        alert(`Original MRP (₹${originalPrice}) must be greater than the discounted Selling Price (₹${price}).`);
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = prevText;
        }
        return;
      }
      discountPercent = prodDiscountPercent && prodDiscountPercent.value ? parseInt(prodDiscountPercent.value, 10) || null : null;
      if (!discountPercent && originalPrice && originalPrice > price) {
        discountPercent = Math.round(((originalPrice - price) / originalPrice) * 100);
      }
      discountBadge = prodDiscountBadge ? prodDiscountBadge.value.trim() : (discountPercent ? `${discountPercent}% OFF` : '');
    }

    // Ensure at least one media image
    if (workingMediaList.length === 0) {
      workingMediaList.push({
        type: 'image',
        url: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=1000&q=80',
        caption: name
      });
    }

    const productPayload = {
      id,
      name,
      category,
      price,
      original_price: originalPrice,
      discount_percent: discountPercent,
      discount_badge: discountBadge,
      badge,
      description,
      media: workingMediaList,
      is_highlighted: prodIsHighlighted ? prodIsHighlighted.checked : false,
      highlight_badge: prodHighlightBadge ? prodHighlightBadge.value.trim() : ''
    };

    try {
      const saved = await upsertProduct(productPayload);
      if (!saved) {
        alert('Failed to save product to storage. Please try again.');
        return;
      }

      closeProductModal();
      refreshAllData();
    } catch (err) {
      console.error('Error saving product:', err);
      alert('Error saving product: ' + err.message);
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = prevText;
      }
    }
  });
}

// --------------------------------------------------------------------------
// 6.5 ARTISANAL SPOTLIGHT & CURATED SPECIALS MANAGEMENT
// --------------------------------------------------------------------------

let isSpotlightInitialized = false;

function initSpotlightManager() {
  if (isSpotlightInitialized) {
    populateSpotlightConfigForm();
    return;
  }
  isSpotlightInitialized = true;

  populateSpotlightConfigForm();

  // Real-time simulator updates on user input
  if (spotlightBadgeInput) {
    spotlightBadgeInput.addEventListener('input', updateSpotlightSimulator);
  }
  if (spotlightTitleInput) {
    spotlightTitleInput.addEventListener('input', updateSpotlightSimulator);
  }
  if (spotlightSubtitleInput) {
    spotlightSubtitleInput.addEventListener('input', updateSpotlightSimulator);
  }
  if (spotlightSpeedSelect) {
    spotlightSpeedSelect.addEventListener('change', updateSpotlightSimulator);
  }
  if (spotlightEnabledToggle) {
    spotlightEnabledToggle.addEventListener('change', updateSpotlightSimulator);
  }

  // Save Configuration Form
  if (spotlightConfigForm) {
    spotlightConfigForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!saveSpotlightConfigBtn) return;

      const prevHtml = saveSpotlightConfigBtn.innerHTML;
      saveSpotlightConfigBtn.disabled = true;
      saveSpotlightConfigBtn.innerHTML = '<span>⏳ Saving Settings...</span>';

      const enabled = spotlightEnabledToggle ? spotlightEnabledToggle.checked : true;
      const badge = spotlightBadgeInput ? spotlightBadgeInput.value.trim() : 'ARTISANAL SPOTLIGHT • REELS';
      const title = spotlightTitleInput ? spotlightTitleInput.value.trim() : 'Artisanal Video Stories';
      const subtitle = spotlightSubtitleInput ? spotlightSubtitleInput.value.trim() : '';
      const speed = spotlightSpeedSelect ? spotlightSpeedSelect.value : 'normal';

      try {
        await saveHighlightBeltConfig({
          enabled,
          badge: badge || 'ARTISANAL SPOTLIGHT • REELS',
          title: title || 'Artisanal Video Stories',
          subtitle,
          speed
        });

        saveSpotlightConfigBtn.innerHTML = '<span>✨ Saved & Synced!</span>';
        saveSpotlightConfigBtn.style.background = 'linear-gradient(135deg, #2E7D32 0%, #1B5E20 100%)';
        setTimeout(() => {
          saveSpotlightConfigBtn.disabled = false;
          saveSpotlightConfigBtn.innerHTML = prevHtml;
          saveSpotlightConfigBtn.style.background = '';
        }, 1800);

        updateSpotlightSimulator();
      } catch (err) {
        console.error('Error saving spotlight config:', err);
        alert('Failed to save settings: ' + err.message);
        saveSpotlightConfigBtn.disabled = false;
        saveSpotlightConfigBtn.innerHTML = prevHtml;
      }
    });
  }

  // Story search filter
  if (storySearchInput) {
    storySearchInput.addEventListener('input', () => {
      const stories = getAllVideoStories();
      renderStoriesTable(stories);
    });
  }

  // Quick stat card click to switch to tab
  if (statCardSpotlight) {
    statCardSpotlight.addEventListener('click', () => {
      const tabBtn = document.getElementById('tabBtnSpotlight');
      if (tabBtn) tabBtn.click();
    });
  }

  // Add Video Story Modal Triggers
  if (openAddStoryModalBtn) openAddStoryModalBtn.addEventListener('click', () => openStoryModal());
  if (openAddStoryModalBtn2) openAddStoryModalBtn2.addEventListener('click', () => openStoryModal());
  if (storyModalClose) storyModalClose.addEventListener('click', closeStoryModal);
  if (storyModalCloseBtn) storyModalCloseBtn.addEventListener('click', closeStoryModal);
  if (storyModalBackdrop) storyModalBackdrop.addEventListener('click', closeStoryModal);

  // Video File Upload Handling
  if (storyFileInput) {
    storyFileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      if (!file.type.startsWith('video/')) {
        alert('Please select a valid video file (MP4, WebM).');
        storyFileInput.value = '';
        return;
      }

      if (storyUploadProgress) {
        storyUploadProgress.textContent = `⏳ Uploading "${file.name}"... Please wait.`;
      }

      try {
        const uploadResult = await uploadMediaToServer(file);
        if (uploadResult && uploadResult.url) {
          if (storyUrlInput) {
            storyUrlInput.value = uploadResult.url;
            storyUrlInput.dispatchEvent(new Event('input'));
          }
          if (storyUploadProgress) {
            storyUploadProgress.textContent = `✅ Video uploaded successfully!`;
            setTimeout(() => {
              storyUploadProgress.textContent = '';
            }, 3000);
          }
        }
      } catch (err) {
        console.error('Video upload failed:', err);
        if (storyUploadProgress) {
          storyUploadProgress.textContent = `❌ Upload error: ${err.message}`;
        }
      }
    });
  }

  // Video URL input preview listener
  if (storyUrlInput) {
    const handleUrlChange = () => {
      const url = storyUrlInput.value.trim();
      if (url && storyPreviewWrap && storyModalPreviewVideo) {
        storyModalPreviewVideo.src = url;
        storyPreviewWrap.style.display = 'block';
      } else if (storyPreviewWrap) {
        storyPreviewWrap.style.display = 'none';
        if (storyModalPreviewVideo) storyModalPreviewVideo.src = '';
      }
    };
    storyUrlInput.addEventListener('input', handleUrlChange);
    storyUrlInput.addEventListener('change', handleUrlChange);
  }

  // Story Form Submission
  if (storyForm) {
    storyForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!saveStoryBtn) return;

      const title = storyTitleInput ? storyTitleInput.value.trim() : '';
      const videoUrl = storyUrlInput ? storyUrlInput.value.trim() : '';

      if (!title || !videoUrl) {
        alert('Please provide both a story title and video URL or file.');
        return;
      }

      const prevBtnText = saveStoryBtn.innerHTML;
      saveStoryBtn.disabled = true;
      saveStoryBtn.innerHTML = '<span>⏳ Saving Story...</span>';

      const storyId = storyIdInput ? storyIdInput.value.trim() : '';
      const badge = storyBadgeInput ? storyBadgeInput.value.trim() : 'UNBOXING REEL';
      const posterUrl = storyPosterInput ? storyPosterInput.value.trim() : '';
      const caption = storyCaptionInput ? storyCaptionInput.value.trim() : '';
      const ctaText = storyCtaInput ? storyCtaInput.value.trim() : 'Order This Tohfa';
      const isActive = storyIsActiveInput ? storyIsActiveInput.checked : true;

      // Extract selected product details if any
      let productId = '';
      let productName = '';
      let productPrice = null;

      if (storyProductSelect && storyProductSelect.value) {
        productId = storyProductSelect.value;
        const selectedOpt = storyProductSelect.options[storyProductSelect.selectedIndex];
        if (selectedOpt) {
          productName = selectedOpt.getAttribute('data-name') || selectedOpt.textContent;
          const rawPrice = selectedOpt.getAttribute('data-price');
          if (rawPrice) productPrice = Number(rawPrice);
        }
      }

      try {
        await saveVideoStory({
          id: storyId || undefined,
          title,
          badge,
          video_url: videoUrl,
          poster_url: posterUrl,
          caption,
          product_id: productId,
          product_name: productName,
          product_price: productPrice,
          cta_text: ctaText,
          is_active: isActive
        });

        closeStoryModal();
        refreshAllData();
      } catch (err) {
        console.error('Failed to save story:', err);
        alert('Error saving story: ' + err.message);
      } finally {
        saveStoryBtn.disabled = false;
        saveStoryBtn.innerHTML = prevBtnText;
      }
    });
  }
}

function populateSpotlightConfigForm() {
  const config = getHighlightBeltConfig();
  if (spotlightEnabledToggle) spotlightEnabledToggle.checked = config.enabled !== false;
  if (spotlightBadgeInput) spotlightBadgeInput.value = config.badge || 'ARTISANAL SPOTLIGHT • REELS';
  if (spotlightTitleInput) spotlightTitleInput.value = config.title || 'Artisanal Video Stories';
  if (spotlightSubtitleInput) spotlightSubtitleInput.value = config.subtitle || '';
  if (spotlightSpeedSelect) spotlightSpeedSelect.value = config.speed || 'normal';

  updateSpotlightSimulator();
}

function updateSpotlightSimulator() {
  const isEnabled = spotlightEnabledToggle ? spotlightEnabledToggle.checked : true;
  const badgeVal = (spotlightBadgeInput && spotlightBadgeInput.value.trim()) || 'ARTISANAL SPOTLIGHT • REELS';
  const titleVal = (spotlightTitleInput && spotlightTitleInput.value.trim()) || 'Artisanal Video Stories';
  const subtitleVal = (spotlightSubtitleInput && spotlightSubtitleInput.value.trim()) || 'Handcrafted keepsakes, behind-the-scenes artistry, and unboxing moments curated for memorable celebrations.';
  const speedVal = spotlightSpeedSelect ? spotlightSpeedSelect.value : 'normal';

  if (simPillText) simPillText.textContent = badgeVal;
  if (simTitleText) simTitleText.textContent = titleVal;
  if (simSubtitleText) simSubtitleText.textContent = subtitleVal;

  let speedText = 'Speed: 35s';
  if (speedVal === 'slow') speedText = 'Speed: 55s (Regal)';
  else if (speedVal === 'fast') speedText = 'Speed: 22s (Dynamic)';
  if (previewSpeedBadge) previewSpeedBadge.textContent = speedText;

  if (spotlightStatusTag) {
    if (isEnabled) {
      spotlightStatusTag.textContent = 'Active on Storefront';
      spotlightStatusTag.className = 'spotlight-status-tag';
    } else {
      spotlightStatusTag.textContent = 'Hidden on Storefront';
      spotlightStatusTag.className = 'spotlight-status-tag inactive';
    }
  }

  const simBox = document.getElementById('simulatorBox');
  if (simBox) {
    simBox.style.opacity = isEnabled ? '1' : '0.45';
  }
}

function renderSpotlightSection() {
  const stories = getAllVideoStories();
  const activeStories = stories.filter(s => s.is_active !== false);

  if (statSpotlightCount) statSpotlightCount.textContent = activeStories.length;
  if (spotlightCountBadge) spotlightCountBadge.textContent = stories.length;
  if (storiesCount) storiesCount.textContent = stories.length;
  if (simCountLabel) simCountLabel.textContent = `${activeStories.length} active reels`;

  renderSpotlightSimulatorTrack(stories);
  renderStoriesTable(stories);
}

function renderSpotlightSimulatorTrack(stories) {
  if (!simStoriesTrack) return;

  if (!stories || stories.length === 0) {
    simStoriesTrack.innerHTML = `
      <div style="font-size: 0.78rem; color: rgba(255,255,255,0.45); padding: 24px 0; text-align: center; width: 100%;">
        No video stories created yet. Click "+ Add New Video Story" to upload vertical reels!
      </div>
    `;
    return;
  }

  simStoriesTrack.innerHTML = stories.map(story => {
    return `
      <div class="sim-story-card" style="${story.is_active === false ? 'opacity: 0.45;' : ''}">
        <video class="sim-story-card-video" src="${story.video_url}" muted loop playsinline poster="${story.poster_url || ''}"></video>
        <div class="sim-story-card-overlay"></div>
        <span class="sim-story-badge">${escapeHtml(story.badge || 'REEL')}</span>
        <div class="sim-story-bottom">
          <span class="sim-story-title" title="${escapeHtml(story.title)}">${escapeHtml(story.title)}</span>
          ${story.product_name ? `<span class="sim-story-prod">🎁 ${escapeHtml(story.product_name)}</span>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function renderStoriesTable(stories) {
  if (!storiesTableBody) return;

  const query = (storySearchInput ? storySearchInput.value.trim().toLowerCase() : '');

  const filtered = stories.filter(s => {
    if (!query) return true;
    return s.title.toLowerCase().includes(query) ||
           (s.badge && s.badge.toLowerCase().includes(query)) ||
           (s.caption && s.caption.toLowerCase().includes(query)) ||
           (s.product_name && s.product_name.toLowerCase().includes(query));
  });

  if (filtered.length === 0) {
    storiesTableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 48px 24px; color: var(--text-light);">
          <div style="font-size: 2.2rem; margin-bottom: 8px;">🎬</div>
          <p style="font-weight: 600; font-size: 1rem; color: #1A1310; margin-bottom: 6px;">
            ${stories.length === 0 ? 'No video stories uploaded yet.' : 'No video stories match your filter.'}
          </p>
          <p style="font-size: 0.85rem; margin-bottom: 16px;">
            ${stories.length === 0 ? 'Upload vertical artisanal reels and unboxing videos to captivate your storefront visitors.' : 'Try adjusting your search filter.'}
          </p>
          <button type="button" class="btn btn-primary btn-sm" onclick="document.getElementById('openAddStoryModalBtn').click()">
            <span>➕ Upload First Video Story</span>
          </button>
        </td>
      </tr>
    `;
    return;
  }

  storiesTableBody.innerHTML = filtered.map(story => {
    const isActive = story.is_active !== false;
    let formattedPrice = '';
    if (story.product_price) {
      formattedPrice = `₹${Number(story.product_price).toLocaleString('en-IN')}`;
    }

    return `
      <tr>
        <td>
          <div class="story-thumb-cell" title="Click to edit story">
            <video class="story-thumb-video" src="${story.video_url}" poster="${story.poster_url || ''}" muted playsinline></video>
            <div class="story-thumb-play-icon">▶</div>
          </div>
        </td>
        <td>
          <div class="story-title-wrap">
            <span class="story-table-title">${escapeHtml(story.title)}</span>
            <span class="story-table-badge">${escapeHtml(story.badge || 'EXCLUSIVE REEL')}</span>
          </div>
        </td>
        <td>
          <p class="story-table-caption">${escapeHtml(story.caption || '—')}</p>
        </td>
        <td>
          ${(story.product_name || story.product_id) ? `
            <div class="story-linked-prod-pill">
              <span style="font-size: 1.1rem;">🎁</span>
              <div class="story-linked-prod-info">
                <span class="story-linked-prod-name">${escapeHtml(story.product_name || 'Attached Tohfa')}</span>
                ${formattedPrice ? `<span class="story-linked-prod-price">${formattedPrice}</span>` : ''}
              </div>
            </div>
          ` : `
            <span class="story-no-product">No product attached</span>
          `}
        </td>
        <td>
          <label class="switch" style="transform: scale(0.85); transform-origin: left center;" title="${isActive ? 'Active on storefront' : 'Paused on storefront'}">
            <input type="checkbox" class="story-status-checkbox" data-story-id="${story.id}" ${isActive ? 'checked' : ''}>
            <span class="slider round"></span>
          </label>
          <span style="font-size: 0.75rem; color: ${isActive ? '#389e0d' : '#8c8c8c'}; font-weight: 600; margin-left: 6px;">
            ${isActive ? 'Active' : 'Paused'}
          </span>
        </td>
        <td>
          <div class="story-actions-group">
            <button type="button" class="btn-edit-story" data-edit-story-id="${story.id}" title="Edit story">
              <span>✏️ Edit</span>
            </button>
            <button type="button" class="btn-delete-story" data-delete-story-id="${story.id}" title="Delete story">
              <span>🗑️</span>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  // Wire up status toggle switches
  storiesTableBody.querySelectorAll('.story-status-checkbox').forEach(checkbox => {
    checkbox.addEventListener('change', async (e) => {
      const storyId = e.target.getAttribute('data-story-id');
      const isChecked = e.target.checked;
      await toggleVideoStoryStatus(storyId, isChecked);
      refreshAllData();
    });
  });

  // Wire up Edit Story buttons
  storiesTableBody.querySelectorAll('.btn-edit-story').forEach(btn => {
    btn.addEventListener('click', () => {
      const storyId = btn.getAttribute('data-edit-story-id');
      const story = stories.find(s => s.id === storyId);
      if (story) openStoryModal(story);
    });
  });

  // Wire up Delete Story buttons
  storiesTableBody.querySelectorAll('.btn-delete-story').forEach(btn => {
    btn.addEventListener('click', async () => {
      const storyId = btn.getAttribute('data-delete-story-id');
      const story = stories.find(s => s.id === storyId);
      const storyTitle = story ? story.title : 'this story';

      if (confirm(`Are you sure you want to delete "${storyTitle}"? This will remove the video reel from your customer storefront.`)) {
        btn.disabled = true;
        await deleteVideoStory(storyId);
        refreshAllData();
      }
    });
  });
}

function openStoryModal(storyToEdit = null) {
  if (!storyModal) return;

  // Populate products dropdown in modal
  if (storyProductSelect) {
    const products = getProducts();
    storyProductSelect.innerHTML = '<option value="">-- No Attached Product (General Reel) --</option>';
    products.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.setAttribute('data-name', p.name);
      opt.setAttribute('data-price', p.price);
      opt.textContent = `${p.name} (₹${Number(p.price).toLocaleString('en-IN')})`;
      storyProductSelect.appendChild(opt);
    });
  }

  if (storyToEdit) {
    if (storyModalTitle) storyModalTitle.textContent = '🎬 Edit Video Story';
    if (storyIdInput) storyIdInput.value = storyToEdit.id;
    if (storyTitleInput) storyTitleInput.value = storyToEdit.title || '';
    if (storyBadgeInput) storyBadgeInput.value = storyToEdit.badge || 'UNBOXING REEL';
    if (storyUrlInput) storyUrlInput.value = storyToEdit.video_url || '';
    if (storyPosterInput) storyPosterInput.value = storyToEdit.poster_url || '';
    if (storyCaptionInput) storyCaptionInput.value = storyToEdit.caption || '';
    if (storyCtaInput) storyCtaInput.value = storyToEdit.cta_text || 'Order This Tohfa';
    if (storyIsActiveInput) storyIsActiveInput.checked = storyToEdit.is_active !== false;

    if (storyProductSelect) {
      storyProductSelect.value = storyToEdit.product_id || '';
    }

    if (storyUrlInput && storyUrlInput.value && storyPreviewWrap && storyModalPreviewVideo) {
      storyModalPreviewVideo.src = storyUrlInput.value;
      storyPreviewWrap.style.display = 'block';
    }
  } else {
    // New Story defaults
    if (storyModalTitle) storyModalTitle.textContent = '🎬 Add New Video Story';
    if (storyIdInput) storyIdInput.value = '';
    if (storyTitleInput) storyTitleInput.value = '';
    if (storyBadgeInput) storyBadgeInput.value = 'UNBOXING REEL';
    if (storyUrlInput) storyUrlInput.value = '';
    if (storyPosterInput) storyPosterInput.value = '';
    if (storyCaptionInput) storyCaptionInput.value = '';
    if (storyCtaInput) storyCtaInput.value = 'Order This Tohfa';
    if (storyIsActiveInput) storyIsActiveInput.checked = true;
    if (storyProductSelect) storyProductSelect.value = '';

    if (storyPreviewWrap) storyPreviewWrap.style.display = 'none';
    if (storyModalPreviewVideo) storyModalPreviewVideo.src = '';
  }

  if (storyUploadProgress) storyUploadProgress.textContent = '';
  storyModal.classList.add('open');
}

function closeStoryModal() {
  if (storyModal) {
    storyModal.classList.remove('open');
    if (storyModalPreviewVideo) {
      storyModalPreviewVideo.pause();
      storyModalPreviewVideo.src = '';
    }
    if (storyFileInput) storyFileInput.value = '';
  }
}

// --------------------------------------------------------------------------
// 7. Reset to Default Seed Data
// --------------------------------------------------------------------------
if (resetDataBtn) {
  resetDataBtn.addEventListener('click', () => {
    if (confirm('Reset catalog to factory default luxury products and categories? Any custom changes will be replaced with the original showcase.')) {
      resetToDefaults();
      refreshAllData();
    }
  });
}

// --------------------------------------------------------------------------
// 8. Supabase Cloud Database & Storage Manager
// --------------------------------------------------------------------------
const cloudStatusBtn = document.getElementById('cloudStatusBtn');
const cloudStatusText = document.getElementById('cloudStatusText');
const cloudNoticeBanner = document.getElementById('cloudNoticeBanner');
const bannerSetupCloudBtn = document.getElementById('bannerSetupCloudBtn');
const cloudModal = document.getElementById('cloudModal');
const cloudModalBackdrop = document.getElementById('cloudModalBackdrop');
const cloudModalClose = document.getElementById('cloudModalClose');
const cloudConfigForm = document.getElementById('cloudConfigForm');
const cloudSupabaseUrl = document.getElementById('cloudSupabaseUrl');
const cloudSupabaseKey = document.getElementById('cloudSupabaseKey');
const testCloudBtn = document.getElementById('testCloudBtn');
const testCloudBtnText = document.getElementById('testCloudBtnText');
const saveCloudBtnText = document.getElementById('saveCloudBtnText');
const cloudTestFeedback = document.getElementById('cloudTestFeedback');
const pushSeedsBtn = document.getElementById('pushSeedsBtn');
const disconnectCloudBtn = document.getElementById('disconnectCloudBtn');
const cloudToolsFeedback = document.getElementById('cloudToolsFeedback');

async function updateCloudStatusUI() {
  if (!cloudStatusBtn || !cloudStatusText) return;

  const config = getSupabaseConfig();
  if (!config.isConfigured) {
    cloudStatusBtn.className = 'cloud-status-badge status-offline';
    cloudStatusText.textContent = 'Offline / Local Mode 🟡';
    if (cloudNoticeBanner) cloudNoticeBanner.style.display = 'flex';
    return;
  }

  cloudStatusBtn.className = 'cloud-status-badge status-checking';
  cloudStatusText.textContent = 'Connecting Cloud...';

  const test = await testSupabaseConnection();
  if (test.success) {
    cloudStatusBtn.className = 'cloud-status-badge status-connected';
    cloudStatusText.textContent = 'Cloud Connected 🟢';
    if (cloudNoticeBanner) cloudNoticeBanner.style.display = 'none';
  } else {
    cloudStatusBtn.className = 'cloud-status-badge status-offline';
    cloudStatusText.textContent = 'Cloud Error ⚠️';
    if (cloudNoticeBanner) cloudNoticeBanner.style.display = 'flex';
  }
}

function openCloudModal() {
  const config = getSupabaseConfig();
  if (cloudSupabaseUrl) cloudSupabaseUrl.value = config.url || '';
  if (cloudSupabaseKey) cloudSupabaseKey.value = config.key || '';
  if (cloudTestFeedback) cloudTestFeedback.style.display = 'none';
  if (cloudToolsFeedback) cloudToolsFeedback.style.display = 'none';
  if (cloudModal) cloudModal.classList.add('open');
}

function closeCloudModal() {
  if (cloudModal) cloudModal.classList.remove('open');
}

if (cloudStatusBtn) cloudStatusBtn.addEventListener('click', openCloudModal);
if (bannerSetupCloudBtn) bannerSetupCloudBtn.addEventListener('click', openCloudModal);
if (cloudModalClose) cloudModalClose.addEventListener('click', closeCloudModal);
if (cloudModalBackdrop) cloudModalBackdrop.addEventListener('click', closeCloudModal);

// Test Connection Button
if (testCloudBtn) {
  testCloudBtn.addEventListener('click', async () => {
    const url = cloudSupabaseUrl ? cloudSupabaseUrl.value.trim() : '';
    const key = cloudSupabaseKey ? cloudSupabaseKey.value.trim() : '';

    if (!url || !key) {
      showCloudFeedback(cloudTestFeedback, 'Please enter both the Supabase URL and Anon Key.', 'error');
      return;
    }

    if (testCloudBtnText) testCloudBtnText.textContent = 'Testing...';
    testCloudBtn.disabled = true;

    try {
      const result = await testSupabaseConnection(url, key);
      if (result.success) {
        showCloudFeedback(cloudTestFeedback, result.message, 'success');
      } else {
        showCloudFeedback(cloudTestFeedback, result.message, 'error');
      }
    } catch (err) {
      showCloudFeedback(cloudTestFeedback, err.message, 'error');
    } finally {
      if (testCloudBtnText) testCloudBtnText.textContent = 'Test Connection';
      testCloudBtn.disabled = false;
    }
  });
}

// Save & Connect Cloud Form
if (cloudConfigForm) {
  cloudConfigForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = cloudSupabaseUrl.value.trim();
    const key = cloudSupabaseKey.value.trim();

    if (saveCloudBtnText) saveCloudBtnText.textContent = 'Connecting...';
    const submitBtn = cloudConfigForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      saveSupabaseConfig(url, key);
      const test = await testSupabaseConnection();
      if (test.success) {
        showCloudFeedback(cloudTestFeedback, 'Connected successfully! Syncing live catalog...', 'success');
        await syncCatalogWithServer();
        await updateCloudStatusUI();
        refreshAllData();
        setTimeout(() => {
          closeCloudModal();
        }, 1200);
      } else {
        showCloudFeedback(cloudTestFeedback, 'Connected with note: ' + test.message, 'info');
        await updateCloudStatusUI();
      }
    } catch (err) {
      showCloudFeedback(cloudTestFeedback, 'Error: ' + err.message, 'error');
    } finally {
      if (saveCloudBtnText) saveCloudBtnText.textContent = 'Save & Connect';
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

// Upload Default Catalog to Supabase Button
if (pushSeedsBtn) {
  pushSeedsBtn.addEventListener('click', async () => {
    if (!isSupabaseConfigured()) {
      showCloudFeedback(cloudToolsFeedback, 'Please configure and save your Supabase URL and Key first.', 'error');
      return;
    }

    if (confirm('Upload all default luxury products and categories to your Supabase cloud database? This will seed your live database immediately.')) {
      pushSeedsBtn.disabled = true;
      pushSeedsBtn.textContent = 'Uploading to Cloud...';

      const result = await pushSeedsToSupabase();
      if (result.success) {
        showCloudFeedback(cloudToolsFeedback, result.message, 'success');
        refreshAllData();
      } else {
        showCloudFeedback(cloudToolsFeedback, result.message, 'error');
      }

      pushSeedsBtn.disabled = false;
      pushSeedsBtn.textContent = '☁️ Upload Default Catalog to Supabase';
    }
  });
}

// Disconnect Cloud Button
if (disconnectCloudBtn) {
  disconnectCloudBtn.addEventListener('click', () => {
    if (confirm('Disconnect from Supabase Cloud? The portal will return to local cache mode.')) {
      clearSupabaseConfig();
      if (cloudSupabaseUrl) cloudSupabaseUrl.value = '';
      if (cloudSupabaseKey) cloudSupabaseKey.value = '';
      showCloudFeedback(cloudToolsFeedback, 'Cloud disconnected. Operating in local cache mode.', 'info');
      updateCloudStatusUI();
      refreshAllData();
    }
  });
}

function showCloudFeedback(element, message, type = 'info') {
  if (!element) return;
  element.className = `cloud-feedback ${type}`;
  element.textContent = message;
  element.style.display = 'block';
}

// Listen for catalog updates from background or other tabs
window.addEventListener('tohfey_catalog_updated', () => {
  refreshAllData();
});

// --------------------------------------------------------------------------
// 8.5 ORDERS MANAGEMENT & PIPELINE ENGINE
// --------------------------------------------------------------------------

// DOM Elements - Orders Pipeline
const statOrdersTotal = document.getElementById('statOrdersTotal');
const statOrdersPending = document.getElementById('statOrdersPending');
const statOrdersRevenue = document.getElementById('statOrdersRevenue');
const orderPendingBadge = document.getElementById('orderPendingBadge');
const ordersSearchInput = document.getElementById('ordersSearchInput');
const orderStatusFilters = document.getElementById('orderStatusFilters');
const ordersTableBody = document.getElementById('ordersTableBody');
const ordersEmptyState = document.getElementById('ordersEmptyState');
const refreshOrdersBtn = document.getElementById('refreshOrdersBtn');
const exportOrdersCsvBtn = document.getElementById('exportOrdersCsvBtn');

// DOM Elements - Order Manage Modal
const orderManageModal = document.getElementById('orderManageModal');
const orderManageModalBackdrop = document.getElementById('orderManageModalBackdrop');
const orderManageModalClose = document.getElementById('orderManageModalClose');
const modalOrderIdBadge = document.getElementById('modalOrderIdBadge');
const modalOrderStatusBadge = document.getElementById('modalOrderStatusBadge');
const modalOrderDateSubtitle = document.getElementById('modalOrderDateSubtitle');
const modalCustomerName = document.getElementById('modalCustomerName');
const modalCustomerPhone = document.getElementById('modalCustomerPhone');
const modalCustomerEmail = document.getElementById('modalCustomerEmail');
const modalDeliveryCity = document.getElementById('modalDeliveryCity');
const modalDeliveryAddress = document.getElementById('modalDeliveryAddress');
const modalDeliveryDate = document.getElementById('modalDeliveryDate');
const modalSpecialInstructions = document.getElementById('modalSpecialInstructions');
const modalSpecialNotesCard = document.getElementById('modalSpecialNotesCard');
const modalProductName = document.getElementById('modalProductName');
const modalProductCategory = document.getElementById('modalProductCategory');
const modalProductQuantity = document.getElementById('modalProductQuantity');
const modalTotalAmount = document.getElementById('modalTotalAmount');
const modalPaymentMethod = document.getElementById('modalPaymentMethod');
const modalStatusSelect = document.getElementById('modalStatusSelect');
const modalUpdateStatusBtn = document.getElementById('modalUpdateStatusBtn');
const modalStatusNoteInput = document.getElementById('modalStatusNoteInput');
const modalAdminNotesInput = document.getElementById('modalAdminNotesInput');
const modalSaveNotesBtn = document.getElementById('modalSaveNotesBtn');
const modalHistoryList = document.getElementById('modalHistoryList');
const modalWhatsAppCustomerBtn = document.getElementById('modalWhatsAppCustomerBtn');
const modalOpenTrackLinkBtn = document.getElementById('modalOpenTrackLinkBtn');
const modalCopyTrackLinkBtn = document.getElementById('modalCopyTrackLinkBtn');

// Order Filters State
let currentOrderStatusFilter = 'all';
let currentOrderSearchQuery = '';
let currentManagingOrderId = null;

function updateOrderStatsUI() {
  const stats = getOrderStats();
  const orders = getOrders();

  if (statOrdersTotal) statOrdersTotal.textContent = stats.total;
  if (statOrdersPending) statOrdersPending.textContent = stats.pending;
  if (statOrdersRevenue) statOrdersRevenue.textContent = `₹${stats.revenue.toLocaleString('en-IN')}`;
  
  if (orderPendingBadge) {
    orderPendingBadge.textContent = stats.pending;
    orderPendingBadge.style.display = stats.pending > 0 ? 'inline-block' : 'none';
  }

  // Update counts on filter pills
  const countAll = document.getElementById('countStatusAll');
  if (countAll) countAll.textContent = orders.length;

  ORDER_STATUSES.forEach(status => {
    const capitalized = status.id.charAt(0).toUpperCase() + status.id.slice(1);
    const pillCount = document.getElementById(`countStatus${capitalized}`);
    if (pillCount) {
      pillCount.textContent = stats[status.id] || 0;
    }
  });
}

function renderOrdersTable() {
  if (!ordersTableBody) return;

  const orders = getOrders();
  const q = currentOrderSearchQuery.toLowerCase().trim();

  const filtered = orders.filter(order => {
    // Status filter
    if (currentOrderStatusFilter !== 'all' && order.status !== currentOrderStatusFilter) {
      return false;
    }

    // Text search filter
    if (q) {
      const idMatch = (order.id || '').toLowerCase().includes(q);
      const nameMatch = (order.customer_name || '').toLowerCase().includes(q);
      const phoneMatch = (order.customer_phone || '').toLowerCase().includes(q);
      const cityMatch = (order.delivery_city || '').toLowerCase().includes(q);
      const prodMatch = (order.product_name || '').toLowerCase().includes(q);
      if (!idMatch && !nameMatch && !phoneMatch && !cityMatch && !prodMatch) {
        return false;
      }
    }

    return true;
  });

  if (isOrdersSyncing && orders.length === 0) {
    ordersTableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 48px 20px; color: var(--gold-primary, #C59160);">
          <div style="display: flex; align-items: center; justify-content: center; gap: 12px; font-weight: 500;">
            <svg class="spin-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
            <span>Syncing live orders with Supabase cloud...</span>
          </div>
        </td>
      </tr>
    `;
    if (ordersEmptyState) ordersEmptyState.style.display = 'none';
    return;
  }

  if (filtered.length === 0) {
    ordersTableBody.innerHTML = '';
    if (ordersEmptyState) ordersEmptyState.style.display = 'block';
    return;
  }

  if (ordersEmptyState) ordersEmptyState.style.display = 'none';

  ordersTableBody.innerHTML = filtered.map(order => {
    const statusInfo = getStatusInfo(order.status);
    const dateFormatted = order.created_at ? new Date(order.created_at).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    }) : 'Just now';

    const cleanPhone = (order.customer_phone || '').replace(/\D/g, '');
    const amountFormatted = order.total_amount ? `₹${Number(order.total_amount).toLocaleString('en-IN')}` : 'Consultation';
    const paymentLabel = order.payment_method === 'online' ? 'UPI' : 'COD';
    const hasItems = Array.isArray(order.items) && order.items.length > 0;
    const itemsCount = hasItems ? order.items.length : (order.quantity || 1);
    const prodTitle = hasItems
      ? `${order.items.length} Products: ${order.items.map(i => i.name).slice(0, 2).join(', ')}${order.items.length > 2 ? '...' : ''}`
      : (order.product_name || 'Tohfa');

    return `
      <tr class="order-table-row" data-order-id="${order.id}">
        <td>
          <button type="button" class="order-id-link" data-order-id="${order.id}" onclick="window.tohfeyOpenOrderModal('${order.id}')">
            ${order.id}
          </button>
        </td>
        <td>
          <div class="order-date-cell">
            <span>${dateFormatted}</span>
            <small>Delivery: <strong>${order.delivery_date || 'TBD'}</strong></small>
          </div>
        </td>
        <td>
          <div class="order-customer-cell">
            <strong class="customer-name">${escapeHtml(order.customer_name || 'Guest')}</strong>
            <span class="customer-phone">${escapeHtml(order.customer_phone || '')}</span>
            <small class="customer-city">${escapeHtml(order.delivery_city || '')}</small>
          </div>
        </td>
        <td>
          <div class="order-product-cell">
            <span class="product-title" title="${escapeHtml(prodTitle)}">${escapeHtml(prodTitle)}</span>
            <span class="product-qty-badge" title="${hasItems ? `${itemsCount} distinct products` : `${order.quantity || 1} units`}">${hasItems ? `🛍️ ${itemsCount} items` : `&times; ${order.quantity || 1}`}</span>
          </div>
        </td>
        <td>
          <strong class="order-amount-cell">${amountFormatted}</strong>
        </td>
        <td>
          <span class="payment-method-badge ${order.payment_method || 'cod'}">${paymentLabel}</span>
        </td>
        <td>
          <span class="order-status-pill status-${order.status}" style="--status-color: ${statusInfo.color}">
            <span>${statusInfo.icon}</span>
            <span>${statusInfo.label}</span>
          </span>
        </td>
        <td style="text-align: right;">
          <div class="order-actions-cell">
            <button type="button" class="btn btn-primary btn-sm action-manage-btn" data-order-id="${order.id}" onclick="window.tohfeyOpenOrderModal('${order.id}')" title="Manage Order #${order.id}">
              <span>⚙️ Manage Order</span>
            </button>
            <a href="https://wa.me/${cleanPhone.startsWith('91') ? cleanPhone : '91' + cleanPhone}?text=${encodeURIComponent(`Hello ${order.customer_name}, regarding your Tohfey order #${order.id}...`)}" target="_blank" class="btn-whatsapp-sm" title="Chat on WhatsApp">
              💬
            </a>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  // Explicitly bind event listeners to all manage buttons and order links
  ordersTableBody.querySelectorAll('.action-manage-btn, .order-id-link').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const orderId = btn.getAttribute('data-order-id');
      if (orderId) {
        openOrderManageModal(orderId);
      }
    });
  });
}

function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Global hook for table row buttons
window.tohfeyOpenOrderModal = function(orderId) {
  openOrderManageModal(orderId);
};

function openOrderManageModal(orderId) {
  const orders = getOrders();
  const order = orders.find(o => o.id === orderId);
  if (!order) {
    console.error('Order not found with ID:', orderId);
    return;
  }
  if (!orderManageModal) {
    console.error('orderManageModal DOM element not found');
    return;
  }

  currentManagingOrderId = orderId;
  const statusInfo = getStatusInfo(order.status);

  if (modalOrderIdBadge) modalOrderIdBadge.textContent = order.id;
  if (modalOrderStatusBadge) {
    modalOrderStatusBadge.textContent = `${statusInfo.icon} ${statusInfo.label}`;
    modalOrderStatusBadge.className = `order-status-badge status-${order.status}`;
    modalOrderStatusBadge.style.color = statusInfo.color;
    modalOrderStatusBadge.style.borderColor = statusInfo.color;
  }

  if (modalOrderDateSubtitle) {
    const createdDate = order.created_at ? new Date(order.created_at).toLocaleString('en-IN') : '--';
    modalOrderDateSubtitle.textContent = `Placed on ${createdDate}`;
  }

  // Customer info
  if (modalCustomerName) modalCustomerName.textContent = order.customer_name || 'Guest';
  if (modalCustomerPhone) modalCustomerPhone.textContent = order.customer_phone || '-';
  if (modalCustomerEmail) modalCustomerEmail.textContent = order.customer_email || 'Not provided';
  if (modalDeliveryCity) modalDeliveryCity.textContent = order.delivery_city || '-';
  if (modalDeliveryAddress) modalDeliveryAddress.textContent = order.delivery_address || '-';
  if (modalDeliveryDate) modalDeliveryDate.textContent = order.delivery_date || 'Not specified';

  // Special instructions
  if (modalSpecialInstructions) {
    if (order.special_instructions) {
      modalSpecialInstructions.textContent = order.special_instructions;
      if (modalSpecialNotesCard) modalSpecialNotesCard.style.display = 'block';
    } else {
      if (modalSpecialNotesCard) modalSpecialNotesCard.style.display = 'none';
    }
  }

  // Product & Payment & Multi-Item Package Breakdown
  const modalCartItemsSection = document.getElementById('modalCartItemsSection');
  const modalCartItemsCount = document.getElementById('modalCartItemsCount');
  const modalCartItemsList = document.getElementById('modalCartItemsList');
  const items = Array.isArray(order.items) && order.items.length > 0 ? order.items : null;

  if (items && items.length > 0) {
    if (modalCartItemsSection) modalCartItemsSection.style.display = 'block';
    if (modalCartItemsCount) modalCartItemsCount.textContent = `${items.length} ${items.length === 1 ? 'item' : 'items'}`;
    if (modalCartItemsList) {
      modalCartItemsList.innerHTML = items.map(it => {
        const name = it.name || it.product_name || 'Curated Tohfa';
        const qty = it.quantity || 1;
        const price = Number(it.price) || 0;
        const lineTotal = Number(it.total || it.total_amount || (price * qty));
        return `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; background: #FAF7F2; border: 1px solid rgba(200, 155, 120, 0.25); border-radius: 6px; font-size: 0.82rem;">
            <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1;">
              ${it.image ? `<img src="${escapeHtml(it.image)}" style="width: 28px; height: 28px; border-radius: 4px; object-fit: cover; flex-shrink: 0;">` : `<span style="font-size: 16px;">🎁</span>`}
              <div style="min-width: 0; flex: 1;">
                <div style="font-weight: 600; color: #1a1a2e; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(name)}</div>
                <div style="font-size: 0.72rem; color: #718096;">${escapeHtml(it.category || 'Tohfey Exclusive')} &bull; Qty: ${qty} &bull; ₹${price.toLocaleString('en-IN')}</div>
              </div>
            </div>
            <strong style="margin-left: 8px; white-space: nowrap; color: #1a1a2e;">₹${lineTotal.toLocaleString('en-IN')}</strong>
          </div>
        `;
      }).join('');
    }
    const totalUnits = items.reduce((s, it) => s + (it.quantity || 1), 0);
    if (modalProductName) modalProductName.textContent = `${items.length} Products (${items.map(i => i.name).slice(0, 2).join(', ')}${items.length > 2 ? '...' : ''})`;
    if (modalProductCategory) modalProductCategory.textContent = 'Multi-Product Package';
    if (modalProductQuantity) modalProductQuantity.textContent = `${totalUnits} total unit(s)`;
  } else {
    if (modalCartItemsSection) modalCartItemsSection.style.display = 'none';
    if (modalProductName) modalProductName.textContent = order.product_name || 'Tohfa';
    if (modalProductCategory) modalProductCategory.textContent = order.product_category || 'Artisanal';
    if (modalProductQuantity) modalProductQuantity.textContent = `${order.quantity || 1} unit(s)`;
  }

  if (modalTotalAmount) {
    modalTotalAmount.textContent = order.total_amount ? `₹${Number(order.total_amount).toLocaleString('en-IN')}` : 'Consultation';
  }
  if (modalPaymentMethod) {
    modalPaymentMethod.textContent = order.payment_method === 'online' ? '⚡ UPI / Online Transfer' : '💵 Cash on Delivery (COD)';
  }

  // Status select
  if (modalStatusSelect) modalStatusSelect.value = order.status;
  if (modalStatusNoteInput) modalStatusNoteInput.value = '';

  // Admin notes
  if (modalAdminNotesInput) modalAdminNotesInput.value = order.admin_notes || '';

  // Customer Tracking Link Actions
  if (modalOpenTrackLinkBtn) {
    modalOpenTrackLinkBtn.href = `./track.html?id=${encodeURIComponent(order.id)}`;
  }
  if (modalCopyTrackLinkBtn) {
    modalCopyTrackLinkBtn.onclick = async () => {
      const trackUrl = `${window.location.origin}/track.html?id=${encodeURIComponent(order.id)}`;
      try {
        await navigator.clipboard.writeText(trackUrl);
        modalCopyTrackLinkBtn.textContent = '✅ Copied!';
        setTimeout(() => {
          modalCopyTrackLinkBtn.textContent = '📋 Copy Tracking Link';
        }, 2000);
      } catch (_) {}
    };
  }

  // Render Status History Timeline
  renderOrderTimeline(order);

  // Quick Action Buttons
  const cleanPhone = (order.customer_phone || '').replace(/\D/g, '');
  const fullPhone = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone}`;

  if (modalWhatsAppCustomerBtn) {
    const waText = `Hello ${order.customer_name}! Updating you regarding your Tohfey order #${order.id} (Status: ${statusInfo.label}).`;
    modalWhatsAppCustomerBtn.href = `https://wa.me/${fullPhone}?text=${encodeURIComponent(waText)}`;
  }

  orderManageModal.classList.add('open');
  orderManageModal.classList.add('active');
}

function renderOrderTimeline(order) {
  if (!modalHistoryList) return;

  let history = [];
  try {
    history = typeof order.status_history === 'string'
      ? JSON.parse(order.status_history)
      : (order.status_history || []);
  } catch (_) {
    history = [];
  }

  if (history.length === 0) {
    modalHistoryList.innerHTML = '<p class="text-muted" style="font-size: 0.85rem;">No status history recorded yet.</p>';
    return;
  }

  modalHistoryList.innerHTML = history.slice().reverse().map(item => {
    const sInfo = getStatusInfo(item.status);
    const dateFormatted = item.timestamp ? new Date(item.timestamp).toLocaleString('en-IN', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    }) : '--';

    return `
      <div class="timeline-log-item">
        <div class="timeline-log-icon" style="background: ${sInfo.color}20; color: ${sInfo.color}; border: 1px solid ${sInfo.color}40;">
          ${sInfo.icon}
        </div>
        <div class="timeline-log-content">
          <div class="timeline-log-header">
            <strong>${sInfo.label}</strong>
            <span class="timeline-log-date">${dateFormatted}</span>
          </div>
          <p class="timeline-log-note">${escapeHtml(item.note || 'Status updated')}</p>
        </div>
      </div>
    `;
  }).join('');
}

function closeOrderManageModal() {
  if (orderManageModal) {
    orderManageModal.classList.remove('open');
    orderManageModal.classList.remove('active');
    currentManagingOrderId = null;
  }
}

// Status update event handler
if (modalUpdateStatusBtn) {
  modalUpdateStatusBtn.addEventListener('click', async () => {
    if (!currentManagingOrderId || !modalStatusSelect) return;
    const newStatus = modalStatusSelect.value;
    const note = modalStatusNoteInput ? modalStatusNoteInput.value.trim() : '';

    modalUpdateStatusBtn.disabled = true;
    modalUpdateStatusBtn.textContent = 'Updating...';

    const success = await updateOrderStatus(currentManagingOrderId, newStatus, note);
    modalUpdateStatusBtn.disabled = false;
    modalUpdateStatusBtn.textContent = 'Update Status';

    if (success) {
      const orders = getOrders();
      const updated = orders.find(o => o.id === currentManagingOrderId);
      if (updated) {
        openOrderManageModal(currentManagingOrderId);
      }
      refreshAllData();
    }
  });
}

// Save Admin Notes
if (modalSaveNotesBtn) {
  modalSaveNotesBtn.addEventListener('click', async () => {
    if (!currentManagingOrderId || !modalAdminNotesInput) return;
    const notes = modalAdminNotesInput.value.trim();

    modalSaveNotesBtn.disabled = true;
    modalSaveNotesBtn.textContent = 'Saving...';

    const success = await updateOrderNotes(currentManagingOrderId, notes);
    modalSaveNotesBtn.disabled = false;
    modalSaveNotesBtn.textContent = 'Save Internal Notes';

    if (success) {
      alert('Internal notes saved successfully.');
      refreshAllData();
    }
  });
}

// Modal Close Listeners
if (orderManageModalClose) orderManageModalClose.addEventListener('click', closeOrderManageModal);
if (orderManageModalBackdrop) orderManageModalBackdrop.addEventListener('click', closeOrderManageModal);

// Filter Pills Click Handler
if (orderStatusFilters) {
  orderStatusFilters.addEventListener('click', (e) => {
    const pill = e.target.closest('.status-pill');
    if (!pill) return;

    orderStatusFilters.querySelectorAll('.status-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');

    currentOrderStatusFilter = pill.getAttribute('data-status') || 'all';
    renderOrdersTable();
  });
}

// Search Input Listener
if (ordersSearchInput) {
  ordersSearchInput.addEventListener('input', (e) => {
    currentOrderSearchQuery = e.target.value;
    renderOrdersTable();
  });
}

// Refresh Orders Button (Forces live sync directly from Supabase Cloud)
if (refreshOrdersBtn) {
  refreshOrdersBtn.addEventListener('click', async () => {
    refreshOrdersBtn.disabled = true;
    refreshOrdersBtn.innerHTML = '<span>⏳ Syncing Supabase...</span>';
    await forceRefreshOrdersFromCloud();
    refreshAllData();
    refreshOrdersBtn.disabled = false;
    refreshOrdersBtn.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
      <span>Refresh</span>
    `;
  });
}

// Export Orders to CSV
function exportOrdersToCSV() {
  const orders = getOrders();
  if (orders.length === 0) {
    alert('No orders available to export.');
    return;
  }

  const headers = [
    'Order ID',
    'Created At',
    'Status',
    'Customer Name',
    'Phone',
    'Email',
    'Delivery City',
    'Delivery Address',
    'Preferred Date',
    'Product',
    'Category',
    'Quantity',
    'Unit Price',
    'Total Amount',
    'Payment Method',
    'Instructions',
    'Admin Notes'
  ];

  const rows = orders.map(o => {
    const hasItems = Array.isArray(o.items) && o.items.length > 0;
    const prodText = hasItems
      ? o.items.map(i => `${i.name || 'Tohfa'} (x${i.quantity || 1})`).join('; ')
      : (o.product_name || '');
    const catText = hasItems ? 'Multi-Product' : (o.product_category || '');
    const qtyVal = hasItems ? o.items.reduce((s, i) => s + (i.quantity || 1), 0) : (o.quantity || 1);

    return [
      o.id,
      o.created_at,
      o.status,
      `"${(o.customer_name || '').replace(/"/g, '""')}"`,
      `"${(o.customer_phone || '').replace(/"/g, '""')}"`,
      `"${(o.customer_email || '').replace(/"/g, '""')}"`,
      `"${(o.delivery_city || '').replace(/"/g, '""')}"`,
      `"${(o.delivery_address || '').replace(/"/g, '""')}"`,
      o.delivery_date,
      `"${prodText.replace(/"/g, '""')}"`,
      `"${catText.replace(/"/g, '""')}"`,
      qtyVal,
      o.product_price || 0,
      o.total_amount || 0,
      o.payment_method || 'cod',
      `"${(o.special_instructions || '').replace(/"/g, '""')}"`,
      `"${(o.admin_notes || '').replace(/"/g, '""')}"`
    ];
  });

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Tohfey_Orders_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

if (exportOrdersCsvBtn) {
  exportOrdersCsvBtn.addEventListener('click', exportOrdersToCSV);
}

// Function to switch to a specific tab programmatically
function switchToTab(tabId) {
  tabLinks.forEach(l => l.classList.remove('active'));
  tabPanes.forEach(p => p.classList.remove('active'));

  const link = document.querySelector(`.admin-tab-link[data-target="${tabId}"]`);
  if (link) link.classList.add('active');

  const pane = document.getElementById(tabId);
  if (pane) pane.classList.add('active');
  currentTab = tabId;
}

// Clicking Order Stat Cards switches to Orders Pipeline tab
document.querySelectorAll('.stat-card-orders, .stat-card-pending, .stat-card-revenue').forEach(card => {
  card.style.cursor = 'pointer';
  card.title = 'Click to view Orders Pipeline';
  card.addEventListener('click', () => switchToTab('tabOrders'));
});

// Shortcut banner button inside products tab
const shortcutToOrdersTab = document.getElementById('shortcutToOrdersTab');
if (shortcutToOrdersTab) {
  shortcutToOrdersTab.addEventListener('click', (e) => {
    e.preventDefault();
    switchToTab('tabOrders');
  });
}

// Click stat cards to jump to respective tab
const statProductsCard = document.getElementById('statProductsCount')?.closest('.stat-card');
if (statProductsCard) {
  statProductsCard.style.cursor = 'pointer';
  statProductsCard.title = 'Click to view Products Inventory';
  statProductsCard.addEventListener('click', () => switchToTab('tabProducts'));
}

const statCategoriesCard = document.getElementById('statCategoriesCount')?.closest('.stat-card');
if (statCategoriesCard) {
  statCategoriesCard.style.cursor = 'pointer';
  statCategoriesCard.title = 'Click to view Categories';
  statCategoriesCard.addEventListener('click', () => switchToTab('tabCategories'));
}

// Add Sample Order for testing
async function handleCreateSampleOrder() {
  const sampleData = {
    customer_name: 'Pooja Sharma',
    customer_phone: '9876543210',
    customer_email: 'pooja.sharma@example.com',
    delivery_address: 'Flat 402, Sea Green Apartments, Bandra West',
    delivery_city: 'Mumbai, Maharashtra',
    delivery_date: '2026-10-18',
    special_instructions: 'Please pack in luxury ribbon packaging with anniversary gift card.',
    payment_method: 'cod',
    product_name: 'Royal Emerald Velvet Hamper',
    product_price: 2999,
    product_category: 'Hampers',
    quantity: 1
  };

  await createOrder(sampleData);
  switchToTab('tabOrders');
  refreshAllData();
}

const addSampleOrderBtn = document.getElementById('addSampleOrderBtn');
const emptySampleOrderBtn = document.getElementById('emptySampleOrderBtn');
if (addSampleOrderBtn) addSampleOrderBtn.addEventListener('click', handleCreateSampleOrder);
if (emptySampleOrderBtn) emptySampleOrderBtn.addEventListener('click', handleCreateSampleOrder);

let previousOrdersCount = null;

function playNewOrderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.55);
  } catch (_) {}
}

function showOrderNotificationBanner(message) {
  let toast = document.getElementById('liveOrderToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'liveOrderToast';
    toast.className = 'live-order-toast';
    document.body.appendChild(toast);
  }

  toast.innerHTML = `
    <div class="toast-content">
      <span class="toast-bell">🎁</span>
      <div class="toast-text">${escapeHtml(message)}</div>
      <button type="button" class="toast-close" onclick="this.closest('.live-order-toast').classList.remove('show')">&times;</button>
    </div>
  `;

  toast.classList.add('show');
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => {
    toast.classList.remove('show');
  }, 7000);
}

// Listen for order updates from Supabase realtime, polling or local creation
window.addEventListener('tohfey_orders_updated', (e) => {
  const orders = getOrders();
  const currentCount = orders.length;

  if (previousOrdersCount !== null && currentCount > previousOrdersCount) {
    const diff = currentCount - previousOrdersCount;
    const latest = orders[0];
    const customer = latest ? (latest.customer_name || 'Customer') : 'Customer';
    const orderId = latest ? latest.id : '';
    showOrderNotificationBanner(
      diff > 1 ? `🎉 ${diff} New Orders Received!` : `🔔 New Live Order: #${orderId} (${customer})`
    );
    playNewOrderChime();
  }
  previousOrdersCount = currentCount;

  refreshAllData();
  if (currentManagingOrderId) {
    const updated = orders.find(o => o.id === currentManagingOrderId);
    if (updated) openOrderManageModal(currentManagingOrderId);
  }
});

// --------------------------------------------------------------------------
// 9. Initialization
// --------------------------------------------------------------------------
checkAuth();

