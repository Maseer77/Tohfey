// ==========================================================================
// TOHFEY — Pure Canvas Scroll Animation Engine & Interactive Menu System
// ==========================================================================

import { 
  getCategories, 
  getProducts, 
  getHighlightedProducts, 
  getHighlightBeltConfig 
} from './catalog-data.js';
import { createOrder } from './order-data.js';

const TOTAL_FRAMES = 240;
// Use lightweight WebP frames for desktop (~8.7MB total for 240 frames vs 45MB JPG)
const WEBP_FRAME_PATH = (index) => `/frames_webp/frame_${String(index).padStart(6, '0')}.webp`;
const JPG_FRAME_PATH = (index) => `/frames_30fps_2k_enhanced/frame_${String(index).padStart(6, '0')}.jpg`;
const FRAME_PATH = WEBP_FRAME_PATH;

// State
const images = [];
let loadedCount = 0;
let currentProgress = 0;
let targetProgress = 0;

// DOM Elements
const canvas = document.getElementById('unboxingCanvas');
const ctx = canvas.getContext('2d');
const heroContainer = document.getElementById('unboxing-section') || document.querySelector('.scroll-hero-container');
const preloader = document.getElementById('preloader');
const progressBar = document.getElementById('progressBar');
const progressText = document.getElementById('progressText');
const navbar = document.getElementById('navbar');
const heroOverlay = document.getElementById('heroOverlay');
const heroContent = document.getElementById('heroContent');
const heroScrollHint = document.getElementById('heroScrollHint');

let centerDelta = 0;

function calculateCenterOffset() {
  if (!heroContent || !heroOverlay) return;
  const prevTransform = heroContent.style.transform;
  const prevVisibility = heroOverlay.style.visibility;
  heroContent.style.transform = 'none';
  heroOverlay.style.visibility = 'visible';

  const naturalTop = heroContent.getBoundingClientRect().top;
  const contentHeight = heroContent.offsetHeight;
  const viewportHeight = window.innerHeight;
  const targetCenterTop = (viewportHeight - contentHeight) / 2;
  centerDelta = Math.max(0, targetCenterTop - naturalTop);

  heroContent.style.transform = prevTransform;
  heroOverlay.style.visibility = prevVisibility;
}

// Modal Elements
const orderModal = document.getElementById('orderModal');
const modalBackdrop = document.getElementById('modalBackdrop');
const modalClose = document.getElementById('modalClose');
const orderNowBtn = document.getElementById('orderNowBtn');
const navCtaBtn = document.querySelector('.nav-cta');
const customGiftModal = document.getElementById('customGiftModal');
const customModalBackdrop = document.getElementById('customModalBackdrop');
const customModalClose = document.getElementById('customModalClose');
const customGiftForm = document.getElementById('customGiftForm');
let currentOrderProduct = null; // Tracks the product being ordered

// --------------------------------------------------------------------------
function isMobileView() {
  return window.innerWidth <= 768;
}

// --------------------------------------------------------------------------
// 1. Resize & Retina Canvas Setup
// --------------------------------------------------------------------------
let viewportWidth = window.innerWidth;
let viewportHeight = window.innerHeight;
const dpr = Math.min(window.devicePixelRatio || 1, 2); // Cap at 2 for performance

function resizeCanvas() {
  if (isMobileView()) {
    if (heroOverlay && heroContent) {
      heroContent.style.transform = '';
      heroOverlay.style.opacity = '';
      heroOverlay.style.pointerEvents = '';
      heroOverlay.style.visibility = '';
    }
    if (heroScrollHint) {
      heroScrollHint.style.opacity = '';
      heroScrollHint.style.transform = '';
      heroScrollHint.style.pointerEvents = '';
      heroScrollHint.style.visibility = '';
    }
    return;
  }

  // If transitioning to desktop view and frames were deferred, load them now
  if (images.length === 0) {
    preloadImages();
  }

  viewportWidth = window.innerWidth;
  viewportHeight = window.innerHeight;
  canvas.width = viewportWidth * dpr;
  canvas.height = viewportHeight * dpr;
  canvas.style.width = `${viewportWidth}px`;
  canvas.style.height = `${viewportHeight}px`;
  
  calculateCenterOffset();
  updateScrollProgress();

  // Re-render current frame immediately after resize
  const frameIdx = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(currentProgress * (TOTAL_FRAMES - 1))));
  renderFrame(frameIdx);
}

window.addEventListener('resize', resizeCanvas);

// --------------------------------------------------------------------------
// 2. High-Performance Frame Renderer (Object-fit Cover)
// --------------------------------------------------------------------------
function renderFrame(index) {
  if (isMobileView()) return;
  let img = images[index];
  if (!img || !img.complete || img.naturalWidth === 0) {
    // If the requested frame isn't ready yet, display the nearest available loaded frame
    img = null;
    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      const before = index - offset;
      const after = index + offset;
      if (before >= 0 && images[before] && images[before].complete && images[before].naturalWidth > 0) {
        img = images[before];
        break;
      }
      if (after < TOTAL_FRAMES && images[after] && images[after].complete && images[after].naturalWidth > 0) {
        img = images[after];
        break;
      }
    }
    if (!img) return;
  }

  const cw = viewportWidth * dpr;
  const ch = viewportHeight * dpr;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;

  // Cover math
  const scale = Math.max(cw / iw, ch / ih);
  const sw = iw * scale;
  const sh = ih * scale;
  const dx = (cw - sw) / 2;
  const dy = (ch - sh) / 2;

  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(img, dx, dy, sw, sh);
}

// --------------------------------------------------------------------------
// 3. Image Preloader Engine
// --------------------------------------------------------------------------
let preloaderDismissed = false;
let framesFailedCount = 0;

function dismissPreloader() {
  if (preloaderDismissed) return;
  preloaderDismissed = true;
  setTimeout(() => {
    if (preloader) preloader.classList.add('fade-out');
  }, 250);
}

function preloadImages() {
  if (isMobileView()) {
    // Instant lightweight load on mobile - avoids downloading video frames
    if (preloader) {
      setTimeout(() => {
        preloader.classList.add('fade-out');
      }, 180);
    }
    preloaderDismissed = true;
    return;
  }

  if (images.length > 0) return; // Already initialized

  let isInitialRenderDone = false;

  // Safety net: dismiss preloader after 7s max so users never get trapped
  setTimeout(() => {
    if (!preloaderDismissed) {
      console.warn(`Preloader timeout reached (${loadedCount}/${TOTAL_FRAMES} frames loaded). Dismissing preloader.`);
      dismissPreloader();
    }
  }, 7000);

  for (let i = 1; i <= TOTAL_FRAMES; i++) {
    const img = new Image();
    const idx = i - 1;
    let triedFallback = false;

    img.onload = () => {
      loadedCount++;
      const progressPercent = (loadedCount / TOTAL_FRAMES) * 100;
      
      if (progressBar) progressBar.style.width = `${progressPercent}%`;
      if (progressText) progressText.textContent = `${Math.round(progressPercent)}%`;

      // Render frame 0 immediately when it arrives
      if (idx === 0 && !isInitialRenderDone) {
        resizeCanvas();
        renderFrame(0);
        isInitialRenderDone = true;
      }

      // Hide preloader when all frames are accounted for
      if (loadedCount >= TOTAL_FRAMES) {
        dismissPreloader();
      }
    };

    img.onerror = () => {
      // If WebP failed, attempt fallback to JPG once
      if (!triedFallback) {
        triedFallback = true;
        img.src = JPG_FRAME_PATH(i);
        return;
      }

      console.warn(`Failed to load frame: ${i}`);
      loadedCount++;
      framesFailedCount++;

      const progressPercent = (loadedCount / TOTAL_FRAMES) * 100;
      if (progressBar) progressBar.style.width = `${progressPercent}%`;
      if (progressText) progressText.textContent = `${Math.round(progressPercent)}%`;

      if (loadedCount >= TOTAL_FRAMES) {
        dismissPreloader();
      }
    };

    img.src = WEBP_FRAME_PATH(i);
    images.push(img);
  }
}

// --------------------------------------------------------------------------
// 4. Scroll Tracking & LERP Animation Loop
// --------------------------------------------------------------------------
function updateScrollProgress() {
  if (isMobileView()) {
    if (heroOverlay && heroContent) {
      heroContent.style.transform = '';
      heroOverlay.style.opacity = '';
      heroOverlay.style.pointerEvents = '';
      heroOverlay.style.visibility = '';
    }
    if (heroScrollHint) {
      heroScrollHint.style.opacity = '';
      heroScrollHint.style.transform = '';
      heroScrollHint.style.pointerEvents = '';
      heroScrollHint.style.visibility = '';
    }
    return;
  }

  if (!heroContainer) return;

  const rect = heroContainer.getBoundingClientRect();
  const totalScrollDistance = heroContainer.offsetHeight - window.innerHeight;
  const scrolled = -rect.top;

  let progress = scrolled / totalScrollDistance;
  progress = Math.max(0, Math.min(1, progress));
  targetProgress = progress;

  // Total website scroll progress (0 to 1)
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const websiteProgress = maxScroll > 0 ? Math.max(0, Math.min(1, window.scrollY / maxScroll)) : 0;

  // Hero text: starts in the middle of hero section, moves upward to end position while fading out by 20% scroll
  if (heroOverlay && heroContent) {
    const FADE_LIMIT = 0.20;
    const factor = Math.min(1, Math.max(0, websiteProgress / FADE_LIMIT));
    const opacity = 1 - factor;
    const currentTranslateY = centerDelta * (1 - factor);

    heroContent.style.transform = `translateY(${currentTranslateY.toFixed(1)}px)`;
    heroOverlay.style.opacity = opacity.toFixed(3);
    heroOverlay.style.pointerEvents = opacity <= 0.02 ? 'none' : 'auto';
    heroOverlay.style.visibility = opacity <= 0.005 ? 'hidden' : 'visible';
  }

  // Scroll instruction: fades immediately when user starts scrolling (gone within 70px)
  if (heroScrollHint) {
    const scrollY = window.scrollY || window.pageYOffset;
    const hintOpacity = Math.max(0, Math.min(1, 1 - (scrollY / 70)));
    heroScrollHint.style.opacity = hintOpacity.toFixed(3);
    heroScrollHint.style.transform = `translateY(${((1 - hintOpacity) * -12).toFixed(1)}px)`;
    heroScrollHint.style.pointerEvents = hintOpacity <= 0.02 ? 'none' : 'auto';
    heroScrollHint.style.visibility = hintOpacity <= 0.005 ? 'hidden' : 'visible';
  }
}

window.addEventListener('scroll', () => {
  updateScrollProgress();

  // Navbar glass blur on scroll
  if (window.scrollY > 30) {
    if (navbar) navbar.classList.add('scrolled');
  } else {
    if (navbar) navbar.classList.remove('scrolled');
  }
}, { passive: true });

// Continuous RAF Loop for Butter-Smooth Frame Interpolation
function animLoop() {
  if (isMobileView()) {
    requestAnimationFrame(animLoop);
    return;
  }

  // Smooth LERP towards target progress (damping 0.12)
  const diff = targetProgress - currentProgress;
  if (Math.abs(diff) > 0.0001) {
    currentProgress += diff * 0.12;
  } else {
    currentProgress = targetProgress;
  }

  // Calculate Frame Index
  const frameIdx = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(currentProgress * (TOTAL_FRAMES - 1))));
  renderFrame(frameIdx);

  requestAnimationFrame(animLoop);
}

// --------------------------------------------------------------------------
// 5. Modal Open / Close Logic (Product Order & Bespoke Custom Gift)
// --------------------------------------------------------------------------
function updateOrderPriceSummary() {
  const qtyInput = document.getElementById('orderQuantity');
  const summaryQty = document.getElementById('summaryQty');
  const summarySubtotal = document.getElementById('summarySubtotal');
  const summaryTotalAmount = document.getElementById('summaryTotalAmount');

  const qty = parseInt(qtyInput ? qtyInput.value : 1, 10) || 1;
  const unitPrice = currentOrderProduct && currentOrderProduct.price ? parseFloat(currentOrderProduct.price) : 0;
  const total = unitPrice * qty;

  if (summaryQty) summaryQty.textContent = qty;
  const formattedTotal = total > 0 ? `₹${total.toLocaleString('en-IN')}` : 'Price on Consultation';
  if (summarySubtotal) summarySubtotal.textContent = formattedTotal;
  if (summaryTotalAmount) summaryTotalAmount.textContent = formattedTotal;
}

function initOrderFormControls() {
  const qtyMinusBtn = document.getElementById('qtyMinusBtn');
  const qtyPlusBtn = document.getElementById('qtyPlusBtn');
  const qtyInput = document.getElementById('orderQuantity');

  if (qtyMinusBtn && qtyInput) {
    qtyMinusBtn.onclick = (e) => {
      e.preventDefault();
      let current = parseInt(qtyInput.value, 10) || 1;
      if (current > 1) {
        qtyInput.value = current - 1;
        updateOrderPriceSummary();
      }
    };
  }

  if (qtyPlusBtn && qtyInput) {
    qtyPlusBtn.onclick = (e) => {
      e.preventDefault();
      let current = parseInt(qtyInput.value, 10) || 1;
      if (current < 50) {
        qtyInput.value = current + 1;
        updateOrderPriceSummary();
      }
    };
  }

  // Payment method selection radio cards
  const paymentCod = document.getElementById('labelPaymentCod');
  const paymentOnline = document.getElementById('labelPaymentOnline');
  const radios = document.querySelectorAll('input[name="orderPaymentMethod"]');

  radios.forEach(r => {
    r.addEventListener('change', () => {
      if (paymentCod) paymentCod.classList.toggle('active', r.value === 'cod' && r.checked);
      if (paymentOnline) paymentOnline.classList.toggle('active', r.value === 'online' && r.checked);
    });
  });
}

function openOrderModal(product = null) {
  currentOrderProduct = product;
  const modalTitle = document.getElementById('orderModalTitle');
  const banner = document.getElementById('orderProductBanner');
  const nameEl = document.getElementById('orderProductName');
  const priceEl = document.getElementById('orderProductPrice');
  const qtyInput = document.getElementById('orderQuantity');

  if (qtyInput) qtyInput.value = 1;

  if (product) {
    if (modalTitle) modalTitle.textContent = `Order — ${product.name || 'Gift Box'}`;
    if (banner) {
      banner.style.display = 'flex';
      if (nameEl) nameEl.textContent = product.name || 'Artisanal Gift';
      if (priceEl) priceEl.textContent = product.price ? `₹${Number(product.price).toLocaleString('en-IN')}` : 'Bespoke';
    }
  } else {
    if (modalTitle) modalTitle.textContent = 'Complete Your Order';
    if (banner) banner.style.display = 'none';
  }

  initOrderFormControls();
  updateOrderPriceSummary();

  if (orderModal) {
    orderModal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
}

function closeOrderModal() {
  if (orderModal) {
    orderModal.classList.remove('open');
    document.body.style.overflow = '';
  }
}

function openCustomModal() {
  if (customGiftModal) {
    renderCustomCategoryChips();
    customGiftModal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
}

function closeCustomModal() {
  if (customGiftModal) {
    customGiftModal.classList.remove('open');
    document.body.style.overflow = '';
  }
}

// "Customize your Gift" & "Curate a Tohfa" buttons trigger the Bespoke Custom Gift Modal
[orderNowBtn, navCtaBtn].forEach(btn => {
  if (btn) btn.addEventListener('click', (e) => {
    e.preventDefault();
    openCustomModal();
  });
});

// Dynamically render category chips based ONLY on the business menu + "Others"
function renderCustomCategoryChips() {
  const categoryChipsContainer = document.getElementById('categoryChips');
  const categoryInput = document.getElementById('customCategory');
  const categoryOtherInput = document.getElementById('customCategoryOther');
  if (!categoryChipsContainer) return;

  const categories = getCategories();
  const currentVal = categoryInput ? categoryInput.value : '';
  const defaultVal = currentVal || (categories.length > 0 ? categories[0].name : 'Others');

  let chipsHtml = '';
  categories.forEach((cat, idx) => {
    const isSelected = (defaultVal.toLowerCase() === cat.name.toLowerCase()) || (!currentVal && idx === 0);
    chipsHtml += `
      <button type="button" class="choice-chip ${isSelected ? 'active' : ''}" data-val="${cat.name}">
        <span>${cat.icon || '🎁'}</span>
        <span>${cat.name}</span>
      </button>
    `;
  });

  const isOtherActive = defaultVal.toLowerCase() === 'others';
  chipsHtml += `
    <button type="button" class="choice-chip ${isOtherActive ? 'active' : ''}" data-val="Others">
      <span>🪄</span>
      <span>Others</span>
    </button>
  `;

  categoryChipsContainer.innerHTML = chipsHtml;
  if (categoryInput) {
    if (isOtherActive) {
      categoryInput.value = 'Others';
    } else {
      const match = categories.find(c => c.name.toLowerCase() === defaultVal.toLowerCase());
      categoryInput.value = match ? match.name : (categories[0]?.name || 'Others');
    }
  }

  const chips = categoryChipsContainer.querySelectorAll('.choice-chip');
  chips.forEach(chip => {
    chip.addEventListener('click', () => {
      chips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const val = chip.getAttribute('data-val') || '';
      if (categoryInput) categoryInput.value = val;

      if (val === 'Others') {
        if (categoryOtherInput) {
          categoryOtherInput.style.display = 'block';
          categoryOtherInput.focus();
        }
      } else {
        if (categoryOtherInput) {
          categoryOtherInput.style.display = 'none';
        }
      }
    });
  });
}

// Setup Occasion & Category Choice Chips in Custom Gift Modal
function setupCustomChips() {
  const occasionChips = document.querySelectorAll('#occasionChips .choice-chip');
  const occasionInput = document.getElementById('customOccasion');
  const occasionOtherInput = document.getElementById('customOccasionOther');

  occasionChips.forEach(chip => {
    chip.addEventListener('click', () => {
      occasionChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const val = chip.getAttribute('data-val') || '';
      if (occasionInput) occasionInput.value = val;

      if (val === 'Other') {
        if (occasionOtherInput) {
          occasionOtherInput.style.display = 'block';
          occasionOtherInput.focus();
        }
      } else {
        if (occasionOtherInput) {
          occasionOtherInput.style.display = 'none';
        }
      }
    });
  });

  renderCustomCategoryChips();

  // Reference Image / Video Provider Setup
  const mediaUploadZone = document.getElementById('mediaUploadZone');
  const referenceMediaFile = document.getElementById('referenceMediaFile');
  const uploadPlaceholder = document.getElementById('uploadPlaceholder');
  const mediaPreviewContainer = document.getElementById('mediaPreviewContainer');
  const mediaPreviewThumbWrap = document.getElementById('mediaPreviewThumbWrap');
  const mediaPreviewName = document.getElementById('mediaPreviewName');
  const mediaPreviewSize = document.getElementById('mediaPreviewSize');
  const removeMediaBtn = document.getElementById('removeMediaBtn');
  let selectedReferenceFile = null;

  function handleFileSelect(file) {
    if (!file) return;
    selectedReferenceFile = file;

    if (uploadPlaceholder) uploadPlaceholder.style.display = 'none';
    if (mediaPreviewContainer) mediaPreviewContainer.style.display = 'flex';
    if (mediaPreviewName) mediaPreviewName.textContent = file.name;
    
    // Format file size
    const sizeKB = file.size / 1024;
    const formattedSize = sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${Math.round(sizeKB)} KB`;
    if (mediaPreviewSize) mediaPreviewSize.textContent = formattedSize;

    // Generate Thumbnail
    if (mediaPreviewThumbWrap) {
      mediaPreviewThumbWrap.innerHTML = '';
      const objectUrl = URL.createObjectURL(file);
      if (file.type.startsWith('video/')) {
        const videoEl = document.createElement('video');
        videoEl.src = objectUrl;
        videoEl.muted = true;
        videoEl.playsInline = true;
        mediaPreviewThumbWrap.appendChild(videoEl);
      } else {
        const imgEl = document.createElement('img');
        imgEl.src = objectUrl;
        imgEl.alt = file.name;
        mediaPreviewThumbWrap.appendChild(imgEl);
      }
    }
  }

  function resetReferenceMedia() {
    selectedReferenceFile = null;
    if (referenceMediaFile) referenceMediaFile.value = '';
    if (mediaPreviewThumbWrap) mediaPreviewThumbWrap.innerHTML = '';
    if (mediaPreviewContainer) mediaPreviewContainer.style.display = 'none';
    if (uploadPlaceholder) uploadPlaceholder.style.display = 'flex';
  }

  if (mediaUploadZone && referenceMediaFile) {
    mediaUploadZone.addEventListener('click', (e) => {
      if (e.target.closest('#removeMediaBtn')) return;
      referenceMediaFile.click();
    });

    referenceMediaFile.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleFileSelect(file);
    });

    mediaUploadZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      mediaUploadZone.classList.add('dragover');
    });

    mediaUploadZone.addEventListener('dragleave', () => {
      mediaUploadZone.classList.remove('dragover');
    });

    mediaUploadZone.addEventListener('drop', (e) => {
      e.preventDefault();
      mediaUploadZone.classList.remove('dragover');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleFileSelect(file);
    });
  }

  if (removeMediaBtn) {
    removeMediaBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      resetReferenceMedia();
    });
  }
}
setupCustomChips();

// Custom Gift Form Submission → Database + WhatsApp + Tracking
if (customGiftForm) {
  customGiftForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = customGiftForm.querySelector('.custom-submit-btn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span>⏳ Preparing Your Custom Tohfa...</span>';
    }

    const occasionInput = document.getElementById('customOccasion');
    const occasionOtherInput = document.getElementById('customOccasionOther');
    let occasion = occasionInput ? occasionInput.value : 'Special Occasion';
    if (occasion === 'Other' && occasionOtherInput && occasionOtherInput.value.trim()) {
      occasion = occasionOtherInput.value.trim();
    }

    const categoryInput = document.getElementById('customCategory');
    const categoryOtherInput = document.getElementById('customCategoryOther');
    let category = categoryInput ? categoryInput.value : 'Hampers';
    if (category === 'Others' && categoryOtherInput && categoryOtherInput.value.trim()) {
      category = `Others (${categoryOtherInput.value.trim()})`;
    }

    const explain = document.getElementById('customExplain') ? document.getElementById('customExplain').value.trim() : '';
    const budget = document.getElementById('customBudget') ? document.getElementById('customBudget').value : '';
    const date = document.getElementById('customDate') ? document.getElementById('customDate').value : '';

    // Reference Link & File
    const refLinkInput = document.getElementById('referenceMediaLink');
    const refLink = refLinkInput ? refLinkInput.value.trim() : '';

    const name = document.getElementById('customName') ? document.getElementById('customName').value.trim() : '';
    const phone = document.getElementById('customPhone') ? document.getElementById('customPhone').value.trim() : '';
    const city = document.getElementById('customCity') ? document.getElementById('customCity').value.trim() : '';

    try {
      // 1. Save Bespoke Request to Database as Order
      let specialInstructions = `Occasion: ${occasion}\nBudget: ${budget}\nRequirements: ${explain}`;
      if (refLink) specialInstructions += `\nRef Link: ${refLink}`;

      const referenceMediaFile = document.getElementById('referenceMediaFile');
      const selectedFile = referenceMediaFile && referenceMediaFile.files && referenceMediaFile.files[0];
      if (selectedFile) specialInstructions += `\nVisual Attached: ${selectedFile.name}`;

      const order = await createOrder({
        customer_name: name,
        customer_phone: phone,
        delivery_address: `City: ${city}`,
        delivery_city: city,
        delivery_date: date,
        special_instructions: specialInstructions,
        payment_method: 'cod',
        product_name: `Bespoke Tohfa (${category})`,
        product_price: 0,
        product_category: category,
        quantity: 1
      });

      // 2. Format WhatsApp Message
      let message = `✨ *NEW BESPOKE TOHFA REQUEST — #${order.id}* ✨\n`;
      message += `━━━━━━━━━━━━━━━━━━━━\n`;
      message += `🎉 *Occasion:* ${occasion}\n`;
      message += `🎁 *Gift Style / Category:* ${category}\n`;
      if (budget) message += `💰 *Estimated Budget:* ${budget}\n`;
      if (date) message += `📅 *Preferred Delivery Date:* ${date}\n\n`;

      message += `📝 *What I Would Like In My Tohfa:*\n"${explain}"\n\n`;

      if (selectedFile) {
        message += `📸 *Reference Visual Attached:* ${selectedFile.name}\n`;
        message += `(I will attach and share this visual directly in our chat)\n\n`;
      }

      if (refLink) {
        message += `🔗 *Inspiration Reference Link:* ${refLink}\n\n`;
      }

      message += `━━━━━━━━━━━━━━━━━━━━\n`;
      message += `👤 *Customer Name:* ${name}\n`;
      message += `📞 *WhatsApp / Phone:* ${phone}\n`;
      message += `📍 *City / Location:* ${city}\n`;
      message += `━━━━━━━━━━━━━━━━━━━━\n`;
      message += `Please confirm curation options, sample photos & pricing. Thank you!`;

      const whatsappURL = `https://wa.me/919892238706?text=${encodeURIComponent(message)}`;

      closeCustomModal();
      customGiftForm.reset();
      const mediaPreviewThumbWrap = document.getElementById('mediaPreviewThumbWrap');
      const mediaPreviewContainer = document.getElementById('mediaPreviewContainer');
      const uploadPlaceholder = document.getElementById('uploadPlaceholder');
      if (mediaPreviewThumbWrap) mediaPreviewThumbWrap.innerHTML = '';
      if (mediaPreviewContainer) mediaPreviewContainer.style.display = 'none';
      if (uploadPlaceholder) uploadPlaceholder.style.display = 'flex';
      if (categoryOtherInput) {
        categoryOtherInput.value = '';
        categoryOtherInput.style.display = 'none';
      }

      openOrderSuccessModal(order, whatsappURL);
    } catch (err) {
      console.error('Custom gift submit error:', err);
      alert('There was an issue submitting your customization request. Please try again or contact us.');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<span>✨ Submit Customization Request</span>';
      }
    }
  });
}

// Order Success Modal Elements
const orderSuccessModal = document.getElementById('orderSuccessModal');
const orderSuccessBackdrop = document.getElementById('orderSuccessBackdrop');
const orderSuccessClose = document.getElementById('orderSuccessClose');
const closeSuccessModalBtn = document.getElementById('closeSuccessModalBtn');
const confirmedOrderId = document.getElementById('confirmedOrderId');
const copyConfirmedOrderIdBtn = document.getElementById('copyConfirmedOrderIdBtn');
const copyIdBtnText = document.getElementById('copyIdBtnText');
const reopenWhatsAppBtn = document.getElementById('reopenWhatsAppBtn');
const trackPlacedOrderBtn = document.getElementById('trackPlacedOrderBtn');
const orderSuccessDetails = document.getElementById('orderSuccessDetails');

// Auto-redirect if URL contains ?track=TF-XXXXX or ?id=TF-XXXXX
try {
  const urlParams = new URLSearchParams(window.location.search);
  const trackParam = urlParams.get('track') || urlParams.get('id');
  if (trackParam && trackParam.trim().toUpperCase().startsWith('TF-')) {
    window.location.href = `./track.html?id=${encodeURIComponent(trackParam.trim().toUpperCase())}`;
  }
} catch (_) {}

function openOrderSuccessModal(order, whatsappUrl) {
  if (!orderSuccessModal) return;

  if (confirmedOrderId) confirmedOrderId.textContent = order.id;

  if (trackPlacedOrderBtn && order.id) {
    trackPlacedOrderBtn.href = `./track.html?id=${encodeURIComponent(order.id)}`;
  }

  if (reopenWhatsAppBtn) {
    reopenWhatsAppBtn.href = whatsappUrl || '#';
  }

  if (orderSuccessDetails) {
    const unitPrice = parseFloat(order.product_price) || 0;
    const totalAmount = parseFloat(order.total_amount) || (unitPrice * (order.quantity || 1));
    const paymentLabel = order.payment_method === 'online' ? 'UPI / Online Transfer' : 'Cash on Delivery';

    orderSuccessDetails.innerHTML = `
      <div class="confirm-detail-row">
        <span>Item Ordered:</span>
        <strong>${order.product_name} &times; ${order.quantity}</strong>
      </div>
      <div class="confirm-detail-row">
        <span>Estimated Total:</span>
        <strong class="confirm-total-price">₹${totalAmount.toLocaleString('en-IN')}</strong>
      </div>
      <div class="confirm-detail-row">
        <span>Payment Method:</span>
        <span>${paymentLabel}</span>
      </div>
      <div class="confirm-detail-row">
        <span>Delivery Location:</span>
        <span>${order.delivery_city}</span>
      </div>
      <div class="confirm-detail-row">
        <span>Preferred Date:</span>
        <span>${order.delivery_date}</span>
      </div>
    `;
  }

  orderSuccessModal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeOrderSuccessModal() {
  if (orderSuccessModal) {
    orderSuccessModal.classList.remove('open');
    document.body.style.overflow = '';
  }
}

if (copyConfirmedOrderIdBtn && confirmedOrderId) {
  copyConfirmedOrderIdBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(confirmedOrderId.textContent);
      if (copyIdBtnText) copyIdBtnText.textContent = 'Copied!';
      copyConfirmedOrderIdBtn.classList.add('copied');
      setTimeout(() => {
        if (copyIdBtnText) copyIdBtnText.textContent = 'Copy';
        copyConfirmedOrderIdBtn.classList.remove('copied');
      }, 2500);
    } catch (_) {}
  });
}

if (orderSuccessClose) orderSuccessClose.addEventListener('click', closeOrderSuccessModal);
if (orderSuccessBackdrop) orderSuccessBackdrop.addEventListener('click', closeOrderSuccessModal);
if (closeSuccessModalBtn) closeSuccessModalBtn.addEventListener('click', closeOrderSuccessModal);

// Order Form Submission (Catalog Products) → Supabase + WhatsApp
const orderDetailsForm = document.getElementById('orderDetailsForm');
const orderSubmitBtn = document.getElementById('orderSubmitBtn');

if (orderDetailsForm) {
  orderDetailsForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('orderName').value.trim();
    const phone = document.getElementById('orderPhone').value.trim();
    const email = document.getElementById('orderEmail') ? document.getElementById('orderEmail').value.trim() : '';
    if (!email) {
      alert('Please enter your email address for order confirmation.');
      return;
    }
    const address = document.getElementById('orderAddress').value.trim();
    const city = document.getElementById('orderCity').value.trim();
    const date = document.getElementById('orderDate').value;
    const note = document.getElementById('orderNote').value.trim();
    const qtyInput = document.getElementById('orderQuantity');
    const quantity = parseInt(qtyInput ? qtyInput.value : 1, 10) || 1;

    // Get selected payment method
    const paymentRadio = document.querySelector('input[name="orderPaymentMethod"]:checked');
    const paymentMethod = paymentRadio ? paymentRadio.value : 'cod';
    const paymentLabel = paymentMethod === 'online' ? 'UPI / Online Payment' : 'Cash on Delivery (COD)';

    const productName = currentOrderProduct ? (currentOrderProduct.name || 'Artisanal Tohfa') : 'Custom Tohfa';
    const unitPrice = currentOrderProduct && currentOrderProduct.price ? parseFloat(currentOrderProduct.price) : 0;
    const totalAmount = unitPrice * quantity;
    const categoryName = currentOrderProduct ? (currentOrderProduct.category_name || '') : '';

    // Disable button & show spinner state
    if (orderSubmitBtn) {
      orderSubmitBtn.disabled = true;
      orderSubmitBtn.innerHTML = '<span>⏳ Booking Your Order...</span>';
    }

    try {
      // 1. Save to Database (Supabase + Local fallback)
      const order = await createOrder({
        customer_name: name,
        customer_phone: phone,
        customer_email: email,
        delivery_address: address,
        delivery_city: city,
        delivery_date: date,
        special_instructions: note,
        payment_method: paymentMethod,
        product_id: currentOrderProduct ? currentOrderProduct.id : null,
        product_name: productName,
        product_price: unitPrice,
        product_category: categoryName,
        quantity: quantity
      });

      // 2. Format WhatsApp Message
      let message = `🎁 *NEW TOHFEY ORDER — #${order.id}*\n`;
      message += `━━━━━━━━━━━━━━━━━━━━\n`;
      message += `🛍️ *Item:* ${productName}\n`;
      message += `🔢 *Quantity:* ${quantity}\n`;
      if (unitPrice > 0) {
        message += `💰 *Unit Price:* ₹${unitPrice.toLocaleString('en-IN')}\n`;
        message += `💵 *Total Amount:* ₹${totalAmount.toLocaleString('en-IN')}\n`;
      }
      message += `💳 *Payment:* ${paymentLabel}\n`;
      message += `━━━━━━━━━━━━━━━━━━━━\n`;
      message += `👤 *Customer:* ${name}\n`;
      message += `📞 *Phone:* ${phone}\n`;
      if (email) message += `📧 *Email:* ${email}\n`;
      message += `📍 *Delivery Address:* ${address}\n`;
      message += `🏙️ *City:* ${city}\n`;
      message += `📅 *Preferred Date:* ${date}\n`;
      if (note) message += `📝 *Instructions:* ${note}\n`;
      message += `━━━━━━━━━━━━━━━━━━━━\n`;
      message += `Please confirm order #${order.id}. Thank you! ✨`;

      const whatsappURL = `https://wa.me/919892238706?text=${encodeURIComponent(message)}`;

      // 4. Close Order Form Modal and Open Success Modal (No direct WhatsApp popup)
      closeOrderModal();
      orderDetailsForm.reset();
      currentOrderProduct = null;

      openOrderSuccessModal(order, whatsappURL);
    } catch (err) {
      console.error('Order creation error:', err);
      alert('There was a slight issue registering your order. Please try again or reach out to support.');
    } finally {
      if (orderSubmitBtn) {
        orderSubmitBtn.disabled = false;
        orderSubmitBtn.innerHTML = '<span>✨ Confirm &amp; Place Order</span>';
      }
    }
  });
}

// Modal Backdrop and Close Button listeners
if (modalBackdrop) modalBackdrop.addEventListener('click', closeOrderModal);
if (modalClose) modalClose.addEventListener('click', closeOrderModal);
if (customModalBackdrop) customModalBackdrop.addEventListener('click', closeCustomModal);
if (customModalClose) customModalClose.addEventListener('click', closeCustomModal);

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (orderModal && orderModal.classList.contains('open')) closeOrderModal();
    if (customGiftModal && customGiftModal.classList.contains('open')) closeCustomModal();
    if (orderSuccessModal && orderSuccessModal.classList.contains('open')) closeOrderSuccessModal();
  }
});

// --------------------------------------------------------------------------
// 5.5 Highlights & Specials Belt Engine (Left-to-Right Animated Showcase)
// --------------------------------------------------------------------------
function initHighlightsBelt() {
  const section = document.getElementById('highlights-belt-section');
  const track = document.getElementById('highlightsTrack');
  const titleEl = document.getElementById('highlightsSectionTitle');
  const pillEl = document.getElementById('highlightsPillText');

  if (!section || !track) return;

  function renderBelt() {
    const config = getHighlightBeltConfig();
    const products = getHighlightedProducts();

    const isVisible = !!(config && config.enabled !== false && products && products.length > 0);

    // Sync header navbar link visibility with belt state
    document.querySelectorAll('a[href="#highlights-belt-section"]').forEach(navLink => {
      const parentLi = navLink.closest('li');
      if (parentLi) {
        parentLi.style.display = isVisible ? '' : 'none';
      } else {
        navLink.style.display = isVisible ? '' : 'none';
      }
    });

    if (!isVisible) {
      section.classList.add('is-hidden');
      track.innerHTML = '';
      return;
    }

    section.classList.remove('is-hidden');

    if (titleEl && config.title) titleEl.textContent = config.title;
    if (pillEl && config.badge) pillEl.textContent = config.badge;

    // Set belt duration for speed control
    let durationSeconds = 35;
    if (config.speed === 'slow') durationSeconds = 50;
    else if (config.speed === 'fast') durationSeconds = 22;
    track.style.setProperty('--belt-speed', `${durationSeconds}s`);

    track.innerHTML = '';

    // Repeat list to create an infinite, seamless loop from left to right
    const repeatCount = products.length < 5 ? 3 : 2;
    const itemsList = [];
    for (let r = 0; r < repeatCount; r++) {
      products.forEach((p, idx) => {
        itemsList.push({ product: p, originalIndex: idx, copyIndex: r });
      });
    }

    itemsList.forEach(({ product, originalIndex, copyIndex }) => {
      const card = createHighlightBeltCard(product, `${originalIndex}-${copyIndex}`);
      track.appendChild(card);
    });
  }

  renderBelt();

  // Re-render when catalog or admin updates
  window.addEventListener('tohfey_catalog_updated', renderBelt);
  window.addEventListener('storage', (e) => {
    if (e.key === 'tohfey_catalog_products' || e.key === 'tohfey_highlight_belt_config') {
      renderBelt();
    }
  });
}

function createHighlightBeltCard(product, keySuffix = '') {
  const card = document.createElement('article');
  card.className = 'highlight-card';
  card.setAttribute('data-product-id', product.id);

  const mediaList = product.media && product.media.length > 0 ? product.media : [
    { type: 'image', url: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=800&q=80', caption: product.name }
  ];

  const firstMedia = mediaList[0];
  const isVideo = firstMedia.type === 'video';
  const hasMultipleMedia = mediaList.length > 1;

  const badgeText = product.highlight_badge || product.badge || 'Curator’s Pick';

  let formattedPrice = '';
  if (typeof product.price === 'number') {
    formattedPrice = `₹${product.price.toLocaleString('en-IN')}`;
  } else if (typeof product.price === 'string' && product.price.trim().startsWith('₹')) {
    formattedPrice = product.price.trim();
  } else {
    formattedPrice = `₹${product.price || '0'}`;
  }

  card.innerHTML = `
    <div class="highlight-card-media">
      <span class="highlight-card-badge">✨ ${badgeText}</span>
      ${hasMultipleMedia ? `<span class="highlight-media-pill">${mediaList.length} Slides</span>` : ''}
      ${isVideo ? `
        <video class="highlight-card-img" src="${firstMedia.url}" playsinline muted loop autoplay preload="metadata"></video>
      ` : `
        <img class="highlight-card-img" src="${firstMedia.url}" alt="${product.name}" loading="lazy" />
      `}
    </div>
    <div class="highlight-card-content">
      <div class="highlight-meta-row">
        <span class="highlight-category-tag">${product.category || 'Tohfa Special'}</span>
      </div>
      <h3 class="highlight-product-title" title="${product.name}">${product.name}</h3>
      <p class="highlight-product-desc">${product.description || 'Artisanal luxury creation crafted with bespoke care.'}</p>
      <div class="highlight-bottom-row">
        <div class="highlight-price-wrap">
          <span>${formattedPrice}</span>
        </div>
        <button type="button" class="btn-highlight-order" data-order-product="${product.name}">
          <span>Order Now</span>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
        </button>
      </div>
    </div>
  `;

  // Clicking "Order Now" triggers the official Tohfey Order modal
  const orderBtn = card.querySelector('.btn-highlight-order');
  if (orderBtn) {
    orderBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openOrderModal(product);
    });
  }

  // Clicking card opens order modal
  card.addEventListener('click', (e) => {
    if (e.target.closest('.btn-highlight-order')) return;
    openOrderModal(product);
  });

  return card;
}

// --------------------------------------------------------------------------
// 6. Interactive Curated Menu & Multi-Media Carousel Engine
// --------------------------------------------------------------------------
let activeCategoryFilter = 'All';

function initCatalogMenu() {
  const categoryTabsContainer = document.getElementById('categoryTabs');
  const productsGrid = document.getElementById('productsGrid');
  if (!categoryTabsContainer || !productsGrid) return;

  renderCategoryTabs();
  renderProducts();

  // Listen for storage / catalog update events from the Admin Portal
  window.addEventListener('tohfey_catalog_updated', () => {
    renderCategoryTabs();
    renderProducts();
    renderCustomCategoryChips();
  });

  window.addEventListener('storage', (e) => {
    if (e.key === 'tohfey_catalog_products' || e.key === 'tohfey_catalog_categories') {
      renderCategoryTabs();
      renderProducts();
      renderCustomCategoryChips();
    }
  });
}

function renderCategoryTabs() {
  const tabsContainer = document.getElementById('categoryTabs');
  if (!tabsContainer) return;

  const categories = getCategories();
  const products = getProducts();

  // "All" Tab
  const allCount = products.length;
  let tabsHtml = `
    <button class="category-tab ${activeCategoryFilter === 'All' ? 'active' : ''}" data-cat="All" role="tab" aria-selected="${activeCategoryFilter === 'All'}">
      <span class="tab-icon">✨</span>
      <span>All Offerings</span>
      <span class="tab-count">${allCount}</span>
    </button>
  `;

  // Dynamic Categories
  categories.forEach(cat => {
    const catCount = products.filter(p => p.category?.toLowerCase() === cat.name.toLowerCase()).length;
    const isActive = activeCategoryFilter.toLowerCase() === cat.name.toLowerCase();
    tabsHtml += `
      <button class="category-tab ${isActive ? 'active' : ''}" data-cat="${cat.name}" role="tab" aria-selected="${isActive}">
        <span class="tab-icon">${cat.icon || '🎁'}</span>
        <span>${cat.name}</span>
        <span class="tab-count">${catCount}</span>
      </button>
    `;
  });

  tabsContainer.innerHTML = tabsHtml;

  // Add click listeners
  tabsContainer.querySelectorAll('.category-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetCat = btn.getAttribute('data-cat');
      if (targetCat === activeCategoryFilter) return;

      activeCategoryFilter = targetCat;
      renderCategoryTabs();

      // Professional transition: subtle grid dissolve followed by staggered wave entrance
      const productsGrid = document.getElementById('productsGrid');
      const catalogCountEl = document.getElementById('catalogCount');

      if (productsGrid) productsGrid.classList.add('grid-switching');
      if (catalogCountEl) catalogCountEl.classList.add('fade-updating');

      setTimeout(() => {
        renderProducts();
        if (productsGrid) productsGrid.classList.remove('grid-switching');
        if (catalogCountEl) catalogCountEl.classList.remove('fade-updating');
      }, 140);
    });
  });
}

function renderProducts() {
  const productsGrid = document.getElementById('productsGrid');
  const catalogCountEl = document.getElementById('catalogCount');
  if (!productsGrid) return;

  const allProducts = getProducts();
  const filteredProducts = activeCategoryFilter === 'All' 
    ? allProducts 
    : allProducts.filter(p => p.category?.toLowerCase() === activeCategoryFilter.toLowerCase());

  // Update count indicator
  if (catalogCountEl) {
    const count = filteredProducts.length;
    catalogCountEl.textContent = `Showing ${count} ${count === 1 ? 'curated piece' : 'curated pieces'} ${activeCategoryFilter !== 'All' ? `in ${activeCategoryFilter}` : 'across all collections'}`;
  }

  if (filteredProducts.length === 0) {
    productsGrid.innerHTML = `
      <div class="empty-catalog-box">
        <h3>No items currently in this curation</h3>
        <p>Our artisans are crafting new pieces for this collection. Please check back soon or consult our concierge.</p>
      </div>
    `;
    return;
  }

  productsGrid.innerHTML = '';

  filteredProducts.forEach((product, idx) => {
    const card = createProductCard(product);
    card.style.setProperty('--card-index', idx);
    card.classList.add('product-card-enter');
    productsGrid.appendChild(card);
  });
}

function createProductCard(product) {
  const card = document.createElement('article');
  card.className = 'product-card';
  card.setAttribute('data-product-id', product.id);

  const mediaList = product.media && product.media.length > 0 ? product.media : [
    { type: 'image', url: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=1000&q=80', caption: product.name }
  ];

  const hasMultipleMedia = mediaList.length > 1;

  // Generate Media Slides HTML
  const slidesHtml = mediaList.map((item, idx) => {
    if (item.type === 'video') {
      return `
        <div class="product-media-slide" data-slide-index="${idx}" data-media-type="video">
          <div class="media-video-badge">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
            Video
          </div>
          <video src="${item.url}" playsinline loop muted preload="metadata"></video>
        </div>
      `;
    } else {
      return `
        <div class="product-media-slide" data-slide-index="${idx}" data-media-type="image">
          <img src="${item.url}" alt="${item.caption || product.name}" loading="lazy" />
        </div>
      `;
    }
  }).join('');

  // Generate Dots HTML
  const dotsHtml = hasMultipleMedia ? `
    <div class="carousel-dots">
      ${mediaList.map((_, i) => `<button class="carousel-dot ${i === 0 ? 'active' : ''}" data-dot-index="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}
    </div>
    <div class="swipe-hint-pill">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M7 16l-4-4m0 0l4-4m-4 4h18m-4 4l4-4m0 0l-4-4"/></svg>
      Swipe
    </div>
  ` : '';

  // Arrows HTML
  const arrowsHtml = hasMultipleMedia ? `
    <button class="carousel-btn prev-btn" aria-label="Previous image">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
    </button>
    <button class="carousel-btn next-btn" aria-label="Next image">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
    </button>
  ` : '';

  // Badge Corner
  const badgeHtml = product.badge ? `<span class="product-badge-corner">${product.badge}</span>` : '';

  // Formatted Price with Clean Semantic Tags
  let formattedPriceHtml = '';
  if (typeof product.price === 'number') {
    formattedPriceHtml = `<span class="price-currency">₹</span><span class="price-val">${product.price.toLocaleString('en-IN')}</span>`;
  } else if (typeof product.price === 'string' && product.price.trim().startsWith('₹')) {
    formattedPriceHtml = `<span class="price-currency">₹</span><span class="price-val">${product.price.trim().slice(1).trim()}</span>`;
  } else {
    formattedPriceHtml = `<span class="price-currency">₹</span><span class="price-val">${product.price || '0'}</span>`;
  }

  card.innerHTML = `
    <div class="product-media-container">
      ${badgeHtml}
      <div class="product-media-track">
        ${slidesHtml}
      </div>
      ${arrowsHtml}
      ${dotsHtml}
    </div>
    <div class="product-info">
      <div class="product-meta-top">
        <span class="product-category-tag">${product.category || 'Tohfey Exclusive'}</span>
        <span class="product-price">${formattedPriceHtml}</span>
      </div>
      <h3 class="product-title">${product.name}</h3>
      <p class="product-desc">${product.description || ''}</p>
      <div class="product-actions">
        <button class="btn-card-order" data-order-product="${product.name}">
          <span>Buy Now</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
        </button>
      </div>
    </div>
  `;

  // Attach Touch/Swipe & Navigation Listeners to Media Container
  setupProductCardCarousel(card, mediaList);

  // Attach Buy Now Button → Open Order Details Modal
  const orderBtn = card.querySelector('.btn-card-order');
  if (orderBtn) {
    orderBtn.addEventListener('click', (e) => {
      e.preventDefault();
      openOrderModal(product);
    });
  }

  return card;
}

// --------------------------------------------------------------------------
// Swipe / Touch / Carousel Gesture Engine
// --------------------------------------------------------------------------
function setupProductCardCarousel(card, mediaList) {
  const container = card.querySelector('.product-media-container');
  const track = card.querySelector('.product-media-track');
  const prevBtn = card.querySelector('.prev-btn');
  const nextBtn = card.querySelector('.next-btn');
  const dots = card.querySelectorAll('.carousel-dot');
  const slides = card.querySelectorAll('.product-media-slide');

  if (!container || !track || mediaList.length <= 1) return;

  let currentIndex = 0;
  const totalSlides = mediaList.length;

  function updateSlide(newIndex) {
    // Wrap around or clamp
    if (newIndex < 0) newIndex = totalSlides - 1;
    if (newIndex >= totalSlides) newIndex = 0;

    currentIndex = newIndex;
    track.style.transform = `translateX(-${currentIndex * 100}%)`;

    // Update Dots
    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === currentIndex);
    });

    // Control video playback
    slides.forEach((slide, i) => {
      const video = slide.querySelector('video');
      if (video) {
        if (i === currentIndex) {
          video.currentTime = 0;
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      }
    });
  }

  // Next / Prev button clicks
  if (prevBtn) {
    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      updateSlide(currentIndex - 1);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      updateSlide(currentIndex + 1);
    });
  }

  // Dots direct navigation
  dots.forEach(dot => {
    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetIdx = parseInt(dot.getAttribute('data-dot-index'), 10);
      updateSlide(targetIdx);
    });
  });

  // Touch Swipe Gesture Support
  let touchStartX = 0;
  let touchStartY = 0;
  let isSwiping = false;

  container.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    isSwiping = true;
  }, { passive: true });

  container.addEventListener('touchend', (e) => {
    if (!isSwiping) return;
    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;
    const diffX = touchEndX - touchStartX;
    const diffY = touchEndY - touchStartY;

    // Verify it was a horizontal gesture, not vertical page scroll
    if (Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY)) {
      if (diffX < 0) {
        updateSlide(currentIndex + 1); // Swiped Left -> Next
      } else {
        updateSlide(currentIndex - 1); // Swiped Right -> Prev
      }
    }
    isSwiping = false;
  }, { passive: true });

  // Mouse Drag Swipe Support (for desktop users)
  let mouseStartX = 0;
  let isDragging = false;

  container.addEventListener('mousedown', (e) => {
    if (e.target.closest('.carousel-btn') || e.target.closest('.carousel-dot')) return;
    mouseStartX = e.clientX;
    isDragging = true;
  });

  container.addEventListener('mouseup', (e) => {
    if (!isDragging) return;
    const diffX = e.clientX - mouseStartX;
    if (Math.abs(diffX) > 40) {
      if (diffX < 0) {
        updateSlide(currentIndex + 1);
      } else {
        updateSlide(currentIndex - 1);
      }
    }
    isDragging = false;
  });

  container.addEventListener('mouseleave', () => {
    isDragging = false;
  });
}

// --------------------------------------------------------------------------
// 7. Mobile Navigation Drawer Handler
// --------------------------------------------------------------------------
function initMobileMenu() {
  const toggleBtn = document.getElementById('mobileMenuToggle');
  const navLinks = document.getElementById('navLinks');
  if (!toggleBtn || !navLinks) return;

  toggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = navLinks.classList.toggle('mobile-open');
    toggleBtn.classList.toggle('active', isOpen);
    toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  navLinks.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('mobile-open');
      toggleBtn.classList.remove('active');
      toggleBtn.setAttribute('aria-expanded', 'false');
    });
  });

  document.addEventListener('click', (e) => {
    if (!toggleBtn.contains(e.target) && !navLinks.contains(e.target)) {
      navLinks.classList.remove('mobile-open');
      toggleBtn.classList.remove('active');
      toggleBtn.setAttribute('aria-expanded', 'false');
    }
  });
}

function initDesktopModeHint() {
  const hintEl = document.getElementById('desktopExpHint');
  if (!hintEl) return;

  const onScroll = () => {
    if (window.scrollY > 30) {
      hintEl.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
      hintEl.style.opacity = '0';
      hintEl.style.transform = 'translateY(-8px)';
      hintEl.style.pointerEvents = 'none';
      window.removeEventListener('scroll', onScroll);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
}

// --------------------------------------------------------------------------
// 8. Initialization
// --------------------------------------------------------------------------
resizeCanvas();
calculateCenterOffset();
updateScrollProgress();
preloadImages();
requestAnimationFrame(animLoop);
initHighlightsBelt();
initCatalogMenu();
initMobileMenu();
initDesktopModeHint();

if (document.fonts) {
  document.fonts.ready.then(() => {
    calculateCenterOffset();
    updateScrollProgress();
  });
}

