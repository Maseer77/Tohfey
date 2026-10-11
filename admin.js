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
  syncCatalogWithServer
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

// DOM Elements - Media Manager
const mediaItemsGrid = document.getElementById('mediaItemsGrid');
const currentMediaCount = document.getElementById('currentMediaCount');
const mediaFileInput = document.getElementById('mediaFileInput');
const mediaTypeSelect = document.getElementById('mediaTypeSelect');
const mediaUrlInput = document.getElementById('mediaUrlInput');
const addMediaUrlBtn = document.getElementById('addMediaUrlBtn');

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
  switchToTab('tabOrders');
  refreshAllData();
}

if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isLoggingIn) return;

    const id = businessIdInput.value.trim().toLowerCase();
    const pwd = businessPasswordInput.value;

    if ((id === VALID_BUSINESS_ID.toLowerCase() || id === 'tohfey_admin') && pwd === VALID_PASSWORD) {
      isLoggingIn = true;
      loginErrorMsg.style.display = 'none';

      const submitBtn = loginForm.querySelector('button[type="submit"]');
      const originalBtnText = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>⏳ Signing In & Syncing...</span>';
      }

      sessionStorage.setItem(AUTH_KEY, 'true');

      // Authenticate with Supabase Auth for RLS-protected database access
      try {
        const supabase = getSupabase();
        if (supabase) {
          const email = id.includes('@') ? id : 'admin@tohfey.com';
          const { error: authErr } = await supabase.auth.signInWithPassword({
            email,
            password: pwd
          });
          if (authErr) {
            console.warn('Supabase Auth login notice:', authErr.message);
          } else {
            console.log('✅ Supabase Auth session active for admin operations');
          }
        }
      } catch (err) {
        console.warn('Supabase client error:', err);
      }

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
      loginErrorMsg.textContent = 'Invalid Business ID or Security Password. Please try again.';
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

  const filtered = products.filter(p => {
    const matchesSearch = !searchQuery || 
      p.name.toLowerCase().includes(searchQuery) || 
      (p.category && p.category.toLowerCase().includes(searchQuery)) ||
      (p.description && p.description.toLowerCase().includes(searchQuery));
    
    const matchesCat = catFilter === 'All' || 
      (p.category && p.category.toLowerCase() === catFilter.toLowerCase());

    return matchesSearch && matchesCat;
  });

  if (filtered.length === 0) {
    adminProductsTableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 40px; color: var(--text-light);">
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
          <span class="table-price">₹${Number(prod.price).toLocaleString('en-IN')}</span>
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
          <div class="table-actions">
            <button class="btn-action-edit" data-edit-id="${prod.id}">Edit</button>
            <button class="btn-action-delete" data-delete-id="${prod.id}">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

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
function openNewProductModal() {
  productModalTitle.textContent = 'Add New Product';
  editProductId.value = '';
  prodName.value = '';
  prodPrice.value = '';
  prodBadge.value = '';
  prodDesc.value = '';
  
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

  populateCategorySelects();
  if (prod.category) prodCategory.value = prod.category;

  workingMediaList = prod.media ? JSON.parse(JSON.stringify(prod.media)) : [];
  renderMediaItems();

  productModal.classList.add('open');
}

function closeProductModal() {
  productModal.classList.remove('open');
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
      badge,
      description,
      media: workingMediaList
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
    cloudStatusText.textContent = 'Cloud Synced 🟢';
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
            <span class="product-title">${escapeHtml(order.product_name || 'Tohfa')}</span>
            <span class="product-qty-badge">&times; ${order.quantity || 1}</span>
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

  // Product & Payment
  if (modalProductName) modalProductName.textContent = order.product_name || 'Tohfa';
  if (modalProductCategory) modalProductCategory.textContent = order.product_category || 'Artisanal';
  if (modalProductQuantity) modalProductQuantity.textContent = `${order.quantity || 1} unit(s)`;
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

// Refresh Orders Button
if (refreshOrdersBtn) {
  refreshOrdersBtn.addEventListener('click', async () => {
    refreshOrdersBtn.disabled = true;
    refreshOrdersBtn.innerHTML = '<span>⏳ Syncing...</span>';
    await syncOrdersWithServer();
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

  const rows = orders.map(o => [
    o.id,
    o.created_at,
    o.status,
    `"${(o.customer_name || '').replace(/"/g, '""')}"`,
    `"${(o.customer_phone || '').replace(/"/g, '""')}"`,
    `"${(o.customer_email || '').replace(/"/g, '""')}"`,
    `"${(o.delivery_city || '').replace(/"/g, '""')}"`,
    `"${(o.delivery_address || '').replace(/"/g, '""')}"`,
    o.delivery_date,
    `"${(o.product_name || '').replace(/"/g, '""')}"`,
    `"${(o.product_category || '').replace(/"/g, '""')}"`,
    o.quantity || 1,
    o.product_price || 0,
    o.total_amount || 0,
    o.payment_method || 'cod',
    `"${(o.special_instructions || '').replace(/"/g, '""')}"`,
    `"${(o.admin_notes || '').replace(/"/g, '""')}"`
  ]);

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

