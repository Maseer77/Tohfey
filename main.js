// ==========================================================================
// TOHFEY — Pure Canvas Scroll Animation Engine & Interactive Menu System
// ==========================================================================

import { 
  getCategories, 
  getProducts, 
  getHighlightedProducts, 
  getHighlightBeltConfig,
  getVideoStories
} from './catalog-data.js';
import { createOrder } from './order-data.js';

// Preloader dismissal (instant & smooth luxury presentation)
const preloader = document.getElementById('preloader');
let preloaderDismissed = false;

function dismissPreloader() {
  if (preloaderDismissed || !preloader) return;
  preloaderDismissed = true;
  preloader.classList.add('fade-out');
}

// Preload first hero image immediately to ensure instant display
const firstHeroImg = new Image();
firstHeroImg.onload = dismissPreloader;
firstHeroImg.onerror = dismissPreloader;
firstHeroImg.src = './hero-slide-1.png';
// Safety timeout
setTimeout(dismissPreloader, 1000);

const navbar = document.getElementById('navbar');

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

// Navbar glass blur on scroll
window.addEventListener('scroll', () => {
  if (window.scrollY > 30) {
    if (navbar) navbar.classList.add('scrolled');
  } else {
    if (navbar) navbar.classList.remove('scrolled');
  }
}, { passive: true });

// --------------------------------------------------------------------------
// Hero Carousel Slider Showcase Engine
// --------------------------------------------------------------------------
let currentHeroIndex = 0;
const totalHeroSlides = 2;
let heroAutoplayTimer = null;

function initHeroSlider() {
  const track = document.getElementById('heroSliderTrack');
  const slides = document.querySelectorAll('.hero-slide');
  const prevBtn = document.getElementById('heroPrevBtn');
  const nextBtn = document.getElementById('heroNextBtn');
  const indicators = document.querySelectorAll('.hero-indicator-dot');
  const heroSection = document.getElementById('heroSliderContainer') || document.querySelector('.hero-slider-section');

  if (!track || slides.length === 0) return;

  function goToSlide(index, animate = true) {
    currentHeroIndex = (index + totalHeroSlides) % totalHeroSlides;

    if (animate) {
      track.style.transition = 'transform 0.65s cubic-bezier(0.16, 1, 0.3, 1)';
    } else {
      track.style.transition = 'none';
    }
    track.style.transform = `translateX(-${currentHeroIndex * 50}%)`;

    slides.forEach((slide, idx) => {
      slide.classList.toggle('active', idx === currentHeroIndex);
      slide.setAttribute('aria-hidden', idx !== currentHeroIndex ? 'true' : 'false');
    });

    indicators.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === currentHeroIndex);
      dot.setAttribute('aria-selected', idx === currentHeroIndex ? 'true' : 'false');
    });
  }

  function nextSlide() {
    goToSlide(currentHeroIndex + 1);
  }

  function prevSlide() {
    goToSlide(currentHeroIndex - 1);
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', (e) => {
      e.preventDefault();
      resetAutoplay();
      nextSlide();
      startAutoplay();
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener('click', (e) => {
      e.preventDefault();
      resetAutoplay();
      prevSlide();
      startAutoplay();
    });
  }

  indicators.forEach((dot) => {
    dot.addEventListener('click', (e) => {
      e.preventDefault();
      const targetIdx = parseInt(dot.getAttribute('data-slide-to'), 10);
      if (!isNaN(targetIdx)) {
        resetAutoplay();
        goToSlide(targetIdx);
        startAutoplay();
      }
    });
  });

  // Touch Swipe Handlers (Mobile & Tablet)
  let touchStartX = 0;
  let touchStartY = 0;
  let touchCurrentX = 0;
  let isTouchSwiping = false;
  let isHorizontalGesture = null;

  function handleTouchStart(e) {
    if (!e.touches || e.touches.length === 0) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchCurrentX = touchStartX;
    isTouchSwiping = true;
    isHorizontalGesture = null;
    resetAutoplay();
  }

  function handleTouchMove(e) {
    if (!isTouchSwiping || !e.touches || e.touches.length === 0) return;
    touchCurrentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    const deltaX = touchCurrentX - touchStartX;
    const deltaY = currentY - touchStartY;

    if (isHorizontalGesture === null && (Math.abs(deltaX) > 8 || Math.abs(deltaY) > 8)) {
      isHorizontalGesture = Math.abs(deltaX) > Math.abs(deltaY);
    }

    if (isHorizontalGesture) {
      if (e.cancelable) e.preventDefault();
      const basePercent = -(currentHeroIndex * 50);
      const containerWidth = track.parentElement ? track.parentElement.offsetWidth : window.innerWidth;
      const dragPercent = (deltaX / containerWidth) * 50;
      track.style.transition = 'none';
      track.style.transform = `translateX(${basePercent + dragPercent}%)`;
    }
  }

  function handleTouchEnd() {
    if (!isTouchSwiping) return;
    isTouchSwiping = false;

    if (isHorizontalGesture) {
      const deltaX = touchCurrentX - touchStartX;
      const SWIPE_THRESHOLD = 40;
      if (deltaX < -SWIPE_THRESHOLD) {
        nextSlide();
      } else if (deltaX > SWIPE_THRESHOLD) {
        prevSlide();
      } else {
        goToSlide(currentHeroIndex);
      }
    }
    startAutoplay();
  }

  if (heroSection) {
    heroSection.addEventListener('touchstart', handleTouchStart, { passive: false });
    heroSection.addEventListener('touchmove', handleTouchMove, { passive: false });
    heroSection.addEventListener('touchend', handleTouchEnd, { passive: true });
    heroSection.addEventListener('touchcancel', handleTouchEnd, { passive: true });
  }

  // Desktop Mouse Drag / Swipe Handlers
  let isMouseDown = false;
  let mouseStartX = 0;
  let mouseCurrentX = 0;

  if (heroSection) {
    heroSection.addEventListener('mousedown', (e) => {
      if (e.target.closest('.hero-nav-btn, .hero-indicator-dot, .hero-scroll-down-btn')) return;
      isMouseDown = true;
      mouseStartX = e.clientX;
      mouseCurrentX = mouseStartX;
      track.style.cursor = 'grabbing';
      resetAutoplay();
    });

    window.addEventListener('mousemove', (e) => {
      if (!isMouseDown) return;
      mouseCurrentX = e.clientX;
      const deltaX = mouseCurrentX - mouseStartX;
      if (Math.abs(deltaX) > 6) {
        e.preventDefault();
        const basePercent = -(currentHeroIndex * 50);
        const containerWidth = heroSection.offsetWidth || window.innerWidth;
        const dragPercent = (deltaX / containerWidth) * 50;
        track.style.transition = 'none';
        track.style.transform = `translateX(${basePercent + dragPercent}%)`;
      }
    });

    window.addEventListener('mouseup', () => {
      if (!isMouseDown) return;
      isMouseDown = false;
      track.style.cursor = '';
      const deltaX = mouseCurrentX - mouseStartX;
      const SWIPE_THRESHOLD = 50;
      if (deltaX < -SWIPE_THRESHOLD) {
        nextSlide();
      } else if (deltaX > SWIPE_THRESHOLD) {
        prevSlide();
      } else {
        goToSlide(currentHeroIndex);
      }
      startAutoplay();
    });

    window.addEventListener('keydown', (e) => {
      if (window.scrollY < 600) {
        if (e.key === 'ArrowLeft') {
          resetAutoplay();
          prevSlide();
          startAutoplay();
        } else if (e.key === 'ArrowRight') {
          resetAutoplay();
          nextSlide();
          startAutoplay();
        }
      }
    });
  }

  // Gentle Autoplay (cycles every 6s, pauses on hover)
  function startAutoplay() {
    clearTimeout(heroAutoplayTimer);
    heroAutoplayTimer = setTimeout(() => {
      nextSlide();
      startAutoplay();
    }, 6000);
  }

  function resetAutoplay() {
    clearTimeout(heroAutoplayTimer);
  }

  if (heroSection) {
    heroSection.addEventListener('mouseenter', resetAutoplay);
    heroSection.addEventListener('mouseleave', startAutoplay);
  }

  // Show Slide 1 immediately on page load
  goToSlide(0, false);
  startAutoplay();
}

// --------------------------------------------------------------------------
// 5. Modal Open / Close Logic (Product Order & Bespoke Custom Gift)
// --------------------------------------------------------------------------
function updateOrderPriceSummary() {
  const qtyInput = document.getElementById('orderQuantity');
  const summaryQty = document.getElementById('summaryQty');
  const summarySubtotal = document.getElementById('summarySubtotal');
  const summaryDiscountRow = document.getElementById('summaryDiscountRow');
  const summaryDiscountAmount = document.getElementById('summaryDiscountAmount');
  const summaryTotalAmount = document.getElementById('summaryTotalAmount');

  const qty = parseInt(qtyInput ? qtyInput.value : 1, 10) || 1;
  const unitPrice = currentOrderProduct && currentOrderProduct.price ? parseFloat(currentOrderProduct.price) : 0;
  const originalPrice = currentOrderProduct && currentOrderProduct.original_price ? parseFloat(currentOrderProduct.original_price) : 0;
  const hasDiscount = originalPrice > unitPrice;

  const total = unitPrice * qty;
  const originalTotal = originalPrice * qty;
  const savings = hasDiscount ? (originalTotal - total) : 0;

  if (summaryQty) summaryQty.textContent = qty;

  if (hasDiscount) {
    if (summarySubtotal) summarySubtotal.textContent = `₹${originalTotal.toLocaleString('en-IN')}`;
    if (summaryDiscountRow) summaryDiscountRow.style.display = 'flex';
    if (summaryDiscountAmount) summaryDiscountAmount.textContent = `- ₹${savings.toLocaleString('en-IN')}`;
  } else {
    const formattedSubtotal = total > 0 ? `₹${total.toLocaleString('en-IN')}` : 'Price on Consultation';
    if (summarySubtotal) summarySubtotal.textContent = formattedSubtotal;
    if (summaryDiscountRow) summaryDiscountRow.style.display = 'none';
  }

  const formattedTotal = total > 0 ? `₹${total.toLocaleString('en-IN')}` : 'Price on Consultation';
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
      const hasDiscount = product.original_price && Number(product.original_price) > Number(product.price);
      const discountPercent = product.discount_percent || (hasDiscount ? Math.round(((product.original_price - product.price) / product.original_price) * 100) : 0);
      const discountBadge = product.discount_badge || (discountPercent ? `${discountPercent}% OFF` : '');

      if (priceEl) {
        if (hasDiscount) {
          priceEl.innerHTML = `
            <div class="order-price-cluster">
              <span class="order-sale-price">₹${Number(product.price).toLocaleString('en-IN')}</span>
              <del class="order-orig-price">₹${Number(product.original_price).toLocaleString('en-IN')}</del>
              <span class="order-discount-badge">${discountBadge}</span>
            </div>
          `;
        } else {
          priceEl.textContent = product.price ? `₹${Number(product.price).toLocaleString('en-IN')}` : 'Bespoke';
        }
      }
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
const allOrderNowButtons = document.querySelectorAll('#orderNowBtn, #mobileOrderNowBtn, .cta-order-btn, .nav-cta');
allOrderNowButtons.forEach(btn => {
  btn.addEventListener('click', (e) => {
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
      const userMsg = err && err.message
        ? err.message
        : 'There was an issue submitting your customization request.';
      alert(userMsg + '\n\nPlease try again or contact us for assistance.');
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
        if (currentOrderProduct && currentOrderProduct.original_price && Number(currentOrderProduct.original_price) > unitPrice) {
          const origPrice = Number(currentOrderProduct.original_price);
          const savedTotal = (origPrice - unitPrice) * quantity;
          const discountPercent = currentOrderProduct.discount_percent || Math.round(((origPrice - unitPrice) / origPrice) * 100);
          message += `💰 *Unit Price:* ₹${unitPrice.toLocaleString('en-IN')} ~₹${origPrice.toLocaleString('en-IN')}~ (${discountPercent}% OFF)\n`;
          message += `💵 *Total Amount:* ₹${totalAmount.toLocaleString('en-IN')}\n`;
          message += `🎉 *Special Savings:* ₹${savedTotal.toLocaleString('en-IN')} Saved!\n`;
        } else {
          message += `💰 *Unit Price:* ₹${unitPrice.toLocaleString('en-IN')}\n`;
          message += `💵 *Total Amount:* ₹${totalAmount.toLocaleString('en-IN')}\n`;
        }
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
      const userMsg = err && err.message
        ? err.message
        : 'There was an issue placing your order.';
      alert(userMsg + '\n\nPlease try again or reach out to support.');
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
    closeStoryViewerModal();
  }
});

// --------------------------------------------------------------------------
// 5.5 Artisanal Video Stories Showcase Engine (Vertical Video Cards & Sliding)
// --------------------------------------------------------------------------
let storyViewerState = {
  stories: [],
  currentIndex: 0,
  isMuted: true,
  isPlaying: false
};

function initHighlightsBelt() {
  const section = document.getElementById('highlights-belt-section');
  const viewport = document.getElementById('highlightsViewport');
  const track = document.getElementById('highlightsTrack');
  const titleEl = document.getElementById('highlightsSectionTitle');
  const pillEl = document.getElementById('highlightsPillText');
  const prevBtn = document.getElementById('storyPrevBtn');
  const nextBtn = document.getElementById('storyNextBtn');
  const controlsWrap = section.querySelector('.highlights-header-controls');

  if (!section || !track) return;

  function updateLayoutAndArrows() {
    if (!viewport || !track) return;
    const storiesCount = track.children.length;
    
    // Check if cards actually overflow the container width
    const hasOverflow = storiesCount > 1 && (viewport.scrollWidth > viewport.clientWidth + 10);
    section.classList.toggle('has-overflow', hasOverflow);
    track.classList.toggle('is-overflowing', hasOverflow);

    // Auto-hide navigation arrows when all videos fit without scrolling (e.g. 1 or 2 videos)
    if (controlsWrap) {
      controlsWrap.style.display = hasOverflow ? 'flex' : 'none';
    }

    if (hasOverflow && prevBtn && nextBtn) {
      const maxScroll = viewport.scrollWidth - viewport.clientWidth - 8;
      const current = viewport.scrollLeft;
      prevBtn.classList.toggle('is-disabled', current <= 8);
      nextBtn.classList.toggle('is-disabled', current >= maxScroll);
    }
  }

  // Smooth carousel arrow navigation
  if (prevBtn && viewport) {
    prevBtn.addEventListener('click', () => {
      const scrollStep = Math.max(240, Math.floor(viewport.clientWidth * 0.75));
      viewport.scrollBy({ left: -scrollStep, behavior: 'smooth' });
    });
  }
  if (nextBtn && viewport) {
    nextBtn.addEventListener('click', () => {
      const scrollStep = Math.max(240, Math.floor(viewport.clientWidth * 0.75));
      viewport.scrollBy({ left: scrollStep, behavior: 'smooth' });
    });
  }
  if (viewport) {
    viewport.addEventListener('scroll', updateLayoutAndArrows, { passive: true });
    window.addEventListener('resize', updateLayoutAndArrows, { passive: true });
  }

  function renderStoriesBelt() {
    const config = getHighlightBeltConfig();
    const stories = getVideoStories(true);

    const isVisible = !!(config && config.enabled !== false && stories && stories.length > 0);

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
    if (pillEl && config.badge) pillEl.textContent = config.badge.replace(/^✨\s*/, '');

    // Adapt layout classes based on exact number of videos business has added
    section.setAttribute('data-story-count', stories.length);
    section.classList.remove('has-single-story', 'has-two-stories', 'has-few-stories', 'has-many-stories');
    if (stories.length === 1) {
      section.classList.add('has-single-story');
    } else if (stories.length === 2) {
      section.classList.add('has-two-stories');
    } else if (stories.length <= 4) {
      section.classList.add('has-few-stories');
    } else {
      section.classList.add('has-many-stories');
    }

    track.innerHTML = '';

    stories.forEach((story, idx) => {
      const card = createVideoStoryCard(story, idx, stories);
      track.appendChild(card);
    });

    // Update navigation controls & layout state based on actual rendered dimensions
    setTimeout(updateLayoutAndArrows, 60);
    setTimeout(updateLayoutAndArrows, 250);

    // Setup continuous autoplay
    setupStoryCardsAutoplay(track);
  }

  renderStoriesBelt();

  // Re-render when catalog or admin updates
  window.addEventListener('tohfey_catalog_updated', renderStoriesBelt);
  window.addEventListener('storage', (e) => {
    if (e.key === 'tohfey_highlight_belt_config' || e.key === 'tohfey_catalog_products') {
      renderStoriesBelt();
    }
  });

  // Setup Fullscreen Story Viewer Modal Events
  initStoryViewerModal();
}

function createVideoStoryCard(story, storyIndex, allStories) {
  const card = document.createElement('article');
  card.className = 'video-story-card';
  card.setAttribute('data-story-id', story.id);
  card.setAttribute('data-story-index', storyIndex);
  card.setAttribute('tabindex', '0');
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `${story.title} - Tap to play`);

  const rawBadge = story.badge || 'Reel';
  const cleanBadge = rawBadge.replace(/^✨\s*/, '').trim() || 'Reel';
  const hasLinkedProduct = !!(story.product_name || story.product_id);

  let formattedPrice = '';
  if (story.product_price) {
    formattedPrice = `₹${Number(story.product_price).toLocaleString('en-IN')}`;
  }

  card.innerHTML = `
    <div class="video-story-media-wrap">
      <video class="video-story-player" 
             src="${story.video_url}" 
             poster="${story.poster_url || ''}"
             playsinline 
             webkit-playsinline 
             muted 
             loop 
             autoplay 
             preload="auto"></video>
      <div class="video-story-overlay"></div>
    </div>

    <div class="video-story-top-row">
      <span class="video-story-badge">${escapeHtml(cleanBadge)}</span>
      <button type="button" class="video-story-sound-toggle" aria-label="Toggle Sound" title="Sound Mute/Unmute">
        <svg class="sound-icon-muted" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>
        <svg class="sound-icon-unmuted" style="display:none;" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
      </button>
    </div>

    <div class="video-story-bottom">
      <h3 class="video-story-title">${escapeHtml(story.title)}</h3>
      ${hasLinkedProduct ? `
        <div class="video-story-pill" data-story-cta="${story.id}">
          ${formattedPrice ? `<span class="video-story-price">${formattedPrice}</span><span class="video-story-sep">•</span>` : ''}
          <span class="video-story-action">${escapeHtml(story.cta_text || 'Order This Tohfa')}</span>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
        </div>
      ` : `
        <div class="video-story-pill">
          <span class="video-story-action">Watch Story</span>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
        </div>
      `}
    </div>
  `;

  const video = card.querySelector('.video-story-player');
  const soundBtn = card.querySelector('.video-story-sound-toggle');
  const mutedIcon = soundBtn ? soundBtn.querySelector('.sound-icon-muted') : null;
  const unmutedIcon = soundBtn ? soundBtn.querySelector('.sound-icon-unmuted') : null;
  const pillBtn = card.querySelector('.video-story-pill');

  // Continuous background autoplay setup
  if (video) {
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.autoplay = true;

    const playVideoContinuous = () => {
      const isModalOpen = document.getElementById('storyViewerModal')?.classList.contains('open');
      if (isModalOpen) return;
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    };

    // Kick off autoplay immediately and keep playing
    playVideoContinuous();
    video.addEventListener('loadeddata', playVideoContinuous);
    video.addEventListener('canplay', playVideoContinuous);
    video.addEventListener('pause', () => {
      setTimeout(playVideoContinuous, 50);
    });

    // In case strict browser policy delayed autoplay, unblock on first interaction anywhere
    ['touchstart', 'pointerdown', 'scroll', 'click'].forEach(evt => {
      window.addEventListener(evt, playVideoContinuous, { once: true, passive: true });
    });
  }

  // Sound toggle button on card
  if (soundBtn && video) {
    soundBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      video.muted = !video.muted;
      if (mutedIcon && unmutedIcon) {
        mutedIcon.style.display = video.muted ? 'inline-block' : 'none';
        unmutedIcon.style.display = video.muted ? 'none' : 'inline-block';
      }
    });
  }

  // Pill click: if linked product, redirect smoothly to product card
  if (pillBtn && hasLinkedProduct) {
    pillBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      redirectToStoryProduct(story);
    });
  }

  // Card click opens fullscreen story viewer
  card.addEventListener('click', (e) => {
    if (e.target.closest('.video-story-sound-toggle')) return;
    openStoryViewerModal(allStories, storyIndex);
  });

  // Keyboard accessibility
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openStoryViewerModal(allStories, storyIndex);
    }
  });

  return card;
}

// Ensure all story preview videos play continuously
function setupStoryCardsAutoplay(trackEl) {
  const allVideos = trackEl.querySelectorAll('.video-story-player');

  const playAll = () => {
    const isModalOpen = document.getElementById('storyViewerModal')?.classList.contains('open');
    if (isModalOpen) return;
    allVideos.forEach(v => {
      v.muted = true;
      v.defaultMuted = true;
      v.play().catch(() => {});
    });
  };

  playAll();

  // If user switches browser tabs and comes back, resume continuous play
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      playAll();
    }
  });

  // Periodically check every 3s to guarantee all card videos are actively playing
  setInterval(playAll, 3000);
}

// --------------------------------------------------------------------------
// Fullscreen Luxury Story Viewer Modal Engine
// --------------------------------------------------------------------------
function initStoryViewerModal() {
  const modal = document.getElementById('storyViewerModal');
  const backdrop = document.getElementById('storyViewerBackdrop');
  const closeBtn = document.getElementById('storyViewerCloseBtn');
  const muteBtn = document.getElementById('storyViewerMuteBtn');
  const prevBtn = document.getElementById('storyViewerPrevBtn');
  const nextBtn = document.getElementById('storyViewerNextBtn');
  const video = document.getElementById('storyViewerVideo');
  const videoContainer = document.getElementById('storyVideoContainer');
  const orderCtaBtn = document.getElementById('storyOrderCtaBtn');

  if (!modal || !video) return;

  if (backdrop) backdrop.addEventListener('click', closeStoryViewerModal);
  if (closeBtn) closeBtn.addEventListener('click', closeStoryViewerModal);

  if (muteBtn) {
    muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleStoryViewerMute();
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showPrevStory();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showNextStory();
    });
  }

  // Video tap navigation: left 30% goes prev, right 30% goes next, center pauses/unpauses
  if (videoContainer) {
    videoContainer.addEventListener('click', (e) => {
      const rect = videoContainer.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const width = rect.width;

      if (clickX < width * 0.3) {
        showPrevStory();
      } else if (clickX > width * 0.7) {
        showNextStory();
      } else {
        toggleStoryPlayPause();
      }
    });
  }

  // Direct CTA click
  if (orderCtaBtn) {
    orderCtaBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const currentStory = storyViewerState.stories[storyViewerState.currentIndex];
      if (currentStory) {
        redirectToStoryProduct(currentStory);
      }
    });
  }

  // Linked Product card in viewer modal is also clickable to redirect
  const viewerLinkedCard = document.getElementById('storyLinkedProductCard');
  if (viewerLinkedCard) {
    viewerLinkedCard.style.cursor = 'pointer';
    viewerLinkedCard.addEventListener('click', (e) => {
      e.stopPropagation();
      const currentStory = storyViewerState.stories[storyViewerState.currentIndex];
      if (currentStory) {
        redirectToStoryProduct(currentStory);
      }
    });
  }

  // Update progress bar as video plays
  video.addEventListener('timeupdate', () => {
    if (!video.duration) return;
    const progressPct = (video.currentTime / video.duration) * 100;
    const activeFill = document.querySelector(`.story-progress-segment[data-index="${storyViewerState.currentIndex}"] .story-progress-fill`);
    if (activeFill) {
      activeFill.style.width = `${progressPct}%`;
    }
  });

  // When video completes, auto-advance to next story
  video.addEventListener('ended', () => {
    if (storyViewerState.currentIndex < storyViewerState.stories.length - 1) {
      showNextStory();
    } else {
      // Loop back to first or close
      storyViewerState.currentIndex = 0;
      loadStoryIndex(0);
    }
  });
}

function openStoryViewerModal(stories, startIndex = 0) {
  const modal = document.getElementById('storyViewerModal');
  if (!modal || !stories || stories.length === 0) return;

  storyViewerState.stories = stories;
  storyViewerState.currentIndex = Math.max(0, Math.min(startIndex, stories.length - 1));

  // Build top segmented progress bars
  const progressWrap = document.getElementById('storyProgressBarWrap');
  if (progressWrap) {
    progressWrap.innerHTML = '';
    stories.forEach((_, idx) => {
      const segment = document.createElement('div');
      segment.className = 'story-progress-segment';
      segment.setAttribute('data-index', idx);
      const fill = document.createElement('div');
      fill.className = 'story-progress-fill';
      segment.appendChild(fill);
      progressWrap.appendChild(segment);
    });
  }

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';

  loadStoryIndex(storyViewerState.currentIndex);
}

function closeStoryViewerModal() {
  const modal = document.getElementById('storyViewerModal');
  const video = document.getElementById('storyViewerVideo');
  if (!modal || !modal.classList.contains('open')) return;

  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';

  if (video) {
    video.pause();
    video.src = '';
  }
}

function loadStoryIndex(index) {
  const stories = storyViewerState.stories;
  if (!stories || index < 0 || index >= stories.length) return;

  storyViewerState.currentIndex = index;
  const story = stories[index];

  const titleEl = document.getElementById('storyViewerTitle');
  const badgeEl = document.getElementById('storyViewerBadge');
  const captionEl = document.getElementById('storyViewerCaption');
  const video = document.getElementById('storyViewerVideo');
  const videoContainer = document.getElementById('storyVideoContainer');
  const linkedCard = document.getElementById('storyLinkedProductCard');
  const prodNameEl = document.getElementById('storyProdName');
  const prodPriceEl = document.getElementById('storyProdPrice');
  const ctaBtnText = document.querySelector('#storyOrderCtaBtn span');

  if (titleEl) titleEl.textContent = story.title || 'Artisanal Video Story';
  if (badgeEl) badgeEl.textContent = story.badge || 'EXCLUSIVE REEL';
  if (captionEl) {
    captionEl.textContent = story.caption || '';
    captionEl.style.display = story.caption ? 'block' : 'none';
  }

  // Update progress bars state
  const segments = document.querySelectorAll('.story-progress-segment');
  segments.forEach((seg, idx) => {
    const fill = seg.querySelector('.story-progress-fill');
    if (idx < index) {
      seg.classList.add('completed');
      if (fill) fill.style.width = '100%';
    } else if (idx === index) {
      seg.classList.remove('completed');
      if (fill) fill.style.width = '0%';
    } else {
      seg.classList.remove('completed');
      if (fill) fill.style.width = '0%';
    }
  });

  // Linked Product Card
  if (linkedCard && (story.product_name || story.product_id)) {
    linkedCard.style.display = 'flex';
    if (prodNameEl) prodNameEl.textContent = story.product_name || 'Bespoke Creation';
    if (prodPriceEl) {
      prodPriceEl.textContent = story.product_price ? `₹${Number(story.product_price).toLocaleString('en-IN')}` : '';
    }
    if (ctaBtnText) {
      ctaBtnText.textContent = `${story.cta_text || 'Order This Tohfa'} ✨`;
    }
  } else if (linkedCard) {
    linkedCard.style.display = 'none';
  }

  // Load and play video
  if (video) {
    if (videoContainer) videoContainer.classList.remove('paused');
    video.src = story.video_url;
    video.poster = story.poster_url || '';
    video.muted = storyViewerState.isMuted;
    updateMuteIcons();

    video.play().catch(() => {
      // If unmuted autoplay was blocked by browser, fallback to muted
      video.muted = true;
      storyViewerState.isMuted = true;
      updateMuteIcons();
      video.play().catch(() => {});
    });
  }
}

function showNextStory() {
  if (storyViewerState.currentIndex < storyViewerState.stories.length - 1) {
    loadStoryIndex(storyViewerState.currentIndex + 1);
  } else {
    closeStoryViewerModal();
  }
}

function showPrevStory() {
  if (storyViewerState.currentIndex > 0) {
    loadStoryIndex(storyViewerState.currentIndex - 1);
  } else {
    loadStoryIndex(0);
  }
}

function toggleStoryPlayPause() {
  const video = document.getElementById('storyViewerVideo');
  const videoContainer = document.getElementById('storyVideoContainer');
  if (!video) return;

  if (video.paused) {
    video.play();
    if (videoContainer) videoContainer.classList.remove('paused');
  } else {
    video.pause();
    if (videoContainer) videoContainer.classList.add('paused');
  }
}

function toggleStoryViewerMute() {
  const video = document.getElementById('storyViewerVideo');
  if (!video) return;

  storyViewerState.isMuted = !storyViewerState.isMuted;
  video.muted = storyViewerState.isMuted;
  updateMuteIcons();
}

function updateMuteIcons() {
  const unmutedIcon = document.getElementById('storySoundIconUnmuted');
  const mutedIcon = document.getElementById('storySoundIconMuted');
  if (unmutedIcon && mutedIcon) {
    unmutedIcon.style.display = storyViewerState.isMuted ? 'none' : 'inline';
    mutedIcon.style.display = storyViewerState.isMuted ? 'inline' : 'none';
  }
}

function redirectToStoryProduct(story) {
  if (!story) return;

  // 1. Close story viewer modal if open
  closeStoryViewerModal();

  const allProducts = getProducts();
  let matchedProduct = null;

  if (story.product_id) {
    matchedProduct = allProducts.find(p => p.id === story.product_id);
  }
  if (!matchedProduct && story.product_name) {
    const targetName = story.product_name.toLowerCase().trim();
    matchedProduct = allProducts.find(p => (p.name || '').toLowerCase().trim() === targetName) ||
                     allProducts.find(p => (p.name || '').toLowerCase().includes(targetName) || targetName.includes((p.name || '').toLowerCase()));
  }

  if (matchedProduct) {
    // When user clicks Buy Now / Order on a story, filter the menu so ONLY that product appears (just like searching for it)
    activeFeaturedProductId = matchedProduct.id;
    activeSearchQuery = matchedProduct.name;
    activeCategoryFilter = 'All';
    isDiscountFilterActive = false;

    // Sync navbar search input
    const navSearchInput = document.getElementById('navbarSearchInput');
    const navSearchClearBtn = document.getElementById('navbarSearchClearBtn');
    if (navSearchInput) navSearchInput.value = matchedProduct.name;
    if (navSearchClearBtn) navSearchClearBtn.style.display = 'flex';

    // Clear active search pills
    const navSearchPills = document.querySelectorAll('#navbarSearchPills .nav-search-pill');
    navSearchPills.forEach(pill => pill.classList.remove('active'));

    renderCategoryTabs();
    renderProducts();

    // Smooth scroll down to the menu section
    const menuSection = document.getElementById('menu-section');
    if (menuSection) {
      menuSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } else {
    // Graceful fallback: navigate to curated menu offerings
    const menuSection = document.getElementById('menu-section');
    if (menuSection) {
      menuSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}

function triggerStoryOrder(story) {
  redirectToStoryProduct(story);
}

// --------------------------------------------------------------------------
// 6. Interactive Curated Menu & Multi-Media Carousel Engine
// --------------------------------------------------------------------------
let activeCategoryFilter = 'All';
let activeSearchQuery = '';
let isDiscountFilterActive = false;
let activeFeaturedProductId = null;
let searchDebounceTimer = null;

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function initCatalogMenu() {
  const categoryTabsContainer = document.getElementById('categoryTabs');
  const productsGrid = document.getElementById('productsGrid');
  if (!categoryTabsContainer || !productsGrid) return;

  renderCategoryTabs();
  renderProducts();
  initProductSearch();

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
      if (targetCat === activeCategoryFilter && !activeFeaturedProductId) return;

      activeFeaturedProductId = null;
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

function resetAllCatalogFilters() {
  activeFeaturedProductId = null;
  activeCategoryFilter = 'All';
  activeSearchQuery = '';
  isDiscountFilterActive = false;

  const navSearchInput = document.getElementById('navbarSearchInput');
  const navSearchClearBtn = document.getElementById('navbarSearchClearBtn');
  if (navSearchInput) navSearchInput.value = '';
  if (navSearchClearBtn) navSearchClearBtn.style.display = 'none';

  const navSearchPills = document.querySelectorAll('#navbarSearchPills .nav-search-pill');
  navSearchPills.forEach(pill => pill.classList.remove('active'));

  renderCategoryTabs();
  renderProducts();
}

function initProductSearch() {
  const navbar = document.getElementById('navbar');
  const navbarSearchWrapper = document.getElementById('navbarSearchWrapper');
  const navSearchInput = document.getElementById('navbarSearchInput');
  const navSearchClearBtn = document.getElementById('navbarSearchClearBtn');
  const navSearchCloseBtn = document.getElementById('navbarSearchCloseBtn');
  const navSearchPills = document.getElementById('navbarSearchPills');
  const navSearchBtn = document.getElementById('navSearchBtn');
  const resetFiltersBtn = document.getElementById('resetCatalogFiltersBtn');

  function openNavbarSearch() {
    if (!navbar) return;
    navbar.classList.add('search-active');
    if (navbarSearchWrapper) navbarSearchWrapper.setAttribute('aria-hidden', 'false');
    if (navSearchInput) {
      setTimeout(() => navSearchInput.focus(), 60);
    }
  }

  function closeNavbarSearch() {
    if (!navbar) return;
    navbar.classList.remove('search-active');
    if (navbarSearchWrapper) navbarSearchWrapper.setAttribute('aria-hidden', 'true');
    if (navSearchInput) navSearchInput.blur();
  }

  // Open transformed navbar search on search button click
  if (navSearchBtn) {
    navSearchBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openNavbarSearch();
    });
  }

  // Close search button click
  if (navSearchCloseBtn) {
    navSearchCloseBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeNavbarSearch();
    });
  }

  // Click outside navbar to dismiss search mode
  document.addEventListener('click', (e) => {
    if (navbar && navbar.classList.contains('search-active')) {
      if (!navbar.contains(e.target)) {
        closeNavbarSearch();
      }
    }
  });

  // Real-time search with input debounce
  if (navSearchInput) {
    navSearchInput.addEventListener('input', (e) => {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        activeFeaturedProductId = null;
        activeSearchQuery = e.target.value.trim();

        if (navSearchClearBtn) {
          navSearchClearBtn.style.display = activeSearchQuery.length > 0 ? 'flex' : 'none';
        }

        // Sync pill active states with typed search query
        if (navSearchPills) {
          navSearchPills.querySelectorAll('.nav-search-pill[data-query]').forEach(pill => {
            const q = pill.getAttribute('data-query');
            if (q && activeSearchQuery.toLowerCase() === q.toLowerCase()) {
              pill.classList.add('active');
            } else {
              pill.classList.remove('active');
            }
          });
        }

        renderProducts();
      }, 90);
    });

    // Keyboard handlers inside search input
    navSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (navSearchInput.value || activeSearchQuery) {
          navSearchInput.value = '';
          activeSearchQuery = '';
          if (navSearchClearBtn) navSearchClearBtn.style.display = 'none';
          if (navSearchPills) {
            navSearchPills.querySelectorAll('.nav-search-pill[data-query]').forEach(c => c.classList.remove('active'));
          }
          renderProducts();
        }
        closeNavbarSearch();
      } else if (e.key === 'Enter') {
        // Pressing Enter navigates smoothly to results in menu section
        const menuSection = document.getElementById('menu-section');
        if (menuSection) {
          menuSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });
  }

  // Clear button click
  if (navSearchClearBtn) {
    navSearchClearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      activeFeaturedProductId = null;
      activeSearchQuery = '';
      if (navSearchInput) {
        navSearchInput.value = '';
        navSearchInput.focus();
      }
      navSearchClearBtn.style.display = 'none';
      if (navSearchPills) {
        navSearchPills.querySelectorAll('.nav-search-pill[data-query]').forEach(c => c.classList.remove('active'));
      }
      renderProducts();
    });
  }

  // Reset all filters button in catalog status bar
  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener('click', resetAllCatalogFilters);
  }

  // Quick Trending Pills in Navbar
  if (navSearchPills) {
    navSearchPills.addEventListener('click', (e) => {
      const pill = e.target.closest('.nav-search-pill');
      if (!pill) return;

      const isDiscountPill = pill.getAttribute('data-filter') === 'discount';
      if (isDiscountPill) {
        activeFeaturedProductId = null;
        isDiscountFilterActive = !isDiscountFilterActive;
        pill.classList.toggle('active', isDiscountFilterActive);
        renderProducts();

        const menuSection = document.getElementById('menu-section');
        if (menuSection) {
          menuSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
      }

      const queryVal = pill.getAttribute('data-query');
      if (queryVal) {
        activeFeaturedProductId = null;
        if (activeSearchQuery.toLowerCase() === queryVal.toLowerCase()) {
          // Toggle off if clicked again
          activeSearchQuery = '';
          if (navSearchInput) navSearchInput.value = '';
          if (navSearchClearBtn) navSearchClearBtn.style.display = 'none';
          pill.classList.remove('active');
        } else {
          // Activate this search pill
          activeSearchQuery = queryVal;
          if (navSearchInput) navSearchInput.value = queryVal;
          if (navSearchClearBtn) navSearchClearBtn.style.display = 'flex';
          navSearchPills.querySelectorAll('.nav-search-pill[data-query]').forEach(c => c.classList.remove('active'));
          pill.classList.add('active');
        }
        renderProducts();

        const menuSection = document.getElementById('menu-section');
        if (menuSection) {
          menuSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });
  }

  // Global keyboard shortcut: '/' transforms navbar into search bar
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      openNavbarSearch();
    }
  });
}

function renderProducts() {
  const productsGrid = document.getElementById('productsGrid');
  const catalogCountEl = document.getElementById('catalogCount');
  const navSearchClearBtn = document.getElementById('navbarSearchClearBtn');
  const catalogResetWrap = document.getElementById('catalogResetWrap');
  if (!productsGrid) return;

  const allProducts = getProducts();
  const normalizedQuery = (activeSearchQuery || '').toLowerCase().trim();

  // Filter products by Category, Discount offer, and Search query
  const filteredProducts = allProducts.filter(product => {
    // 0. Only show selected product if user clicked buy now from story
    if (activeFeaturedProductId) {
      return product.id === activeFeaturedProductId;
    }

    // 1. Category Filter
    if (activeCategoryFilter !== 'All') {
      if (product.category?.toLowerCase() !== activeCategoryFilter.toLowerCase()) {
        return false;
      }
    }

    // 2. Discount Filter (Special Offers)
    if (isDiscountFilterActive) {
      const hasDiscount = (product.discount_percent && Number(product.discount_percent) > 0) ||
                          (product.original_price && Number(product.original_price) > Number(product.price)) ||
                          (product.discount_badge && product.discount_badge.trim().length > 0);
      if (!hasDiscount) return false;
    }

    // 3. Search Query Filter across name, category, description, and badges
    if (normalizedQuery) {
      const name = (product.name || '').toLowerCase();
      const cat = (product.category || '').toLowerCase();
      const desc = (product.description || '').toLowerCase();
      const badge = (product.badge || '').toLowerCase();
      const discBadge = (product.discount_badge || '').toLowerCase();

      const queryTerms = normalizedQuery.split(/\s+/).filter(Boolean);
      const isMatch = queryTerms.every(term => 
        name.includes(term) ||
        cat.includes(term) ||
        desc.includes(term) ||
        badge.includes(term) ||
        discBadge.includes(term)
      );
      if (!isMatch) return false;
    }

    return true;
  });

  // Toggle navbar search clear button
  if (navSearchClearBtn) {
    navSearchClearBtn.style.display = (normalizedQuery.length > 0 || activeFeaturedProductId) ? 'flex' : 'none';
  }

  // Toggle reset filters bar in menu section
  const isFiltered = activeCategoryFilter !== 'All' || normalizedQuery.length > 0 || isDiscountFilterActive || !!activeFeaturedProductId;
  if (catalogResetWrap) {
    catalogResetWrap.style.display = isFiltered ? 'flex' : 'none';
  }

  // Update count indicator
  if (catalogCountEl) {
    const count = filteredProducts.length;
    let countText = '';
    if (activeFeaturedProductId) {
      const selected = allProducts.find(p => p.id === activeFeaturedProductId);
      countText = `Showing selected tohfa: "${selected ? selected.name : activeSearchQuery}"`;
    } else if (normalizedQuery) {
      countText = `Found ${count} ${count === 1 ? 'gift' : 'gifts'} matching "${activeSearchQuery}"`;
      if (isDiscountFilterActive) countText += ' on special offer';
      if (activeCategoryFilter !== 'All') countText += ` in ${activeCategoryFilter}`;
    } else if (isDiscountFilterActive) {
      countText = `Showing ${count} special offer ${count === 1 ? 'curation' : 'curations'}${activeCategoryFilter !== 'All' ? ` in ${activeCategoryFilter}` : ' across all collections'}`;
    } else {
      countText = `Showing ${count} ${count === 1 ? 'curated piece' : 'curated pieces'} ${activeCategoryFilter !== 'All' ? `in ${activeCategoryFilter}` : 'across all collections'}`;
    }
    catalogCountEl.textContent = countText;
  }

  // Zero results handling
  if (filteredProducts.length === 0) {
    if (normalizedQuery || isDiscountFilterActive) {
      const escapedQuery = escapeHtml(activeSearchQuery || 'your criteria');
      productsGrid.innerHTML = `
        <div class="empty-catalog-box empty-search-box">
          <div class="empty-search-icon">🔍</div>
          <h3>No gifts found matching "${escapedQuery}"</h3>
          <p>We couldn't find any curated gifts matching your search. Try a broader term like <em>Velvet</em>, <em>Roses</em>, or explore all our bespoke collections.</p>
          <button type="button" class="btn btn-primary btn-reset-empty-search" id="emptySearchResetBtn" style="margin-top: 10px;">
            Clear Search &amp; View All Offerings
          </button>
        </div>
      `;
      const emptyResetBtn = document.getElementById('emptySearchResetBtn');
      if (emptyResetBtn) {
        emptyResetBtn.addEventListener('click', resetAllCatalogFilters);
      }
    } else {
      productsGrid.innerHTML = `
        <div class="empty-catalog-box">
          <h3>No items currently in this curation</h3>
          <p>Our artisans are crafting new pieces for this collection. Please check back soon or consult our concierge.</p>
        </div>
      `;
    }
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
  card.id = `product-${product.id}`;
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

  // Badge Corner (Promotional Badge e.g. Best Seller)
  const badgeHtml = product.badge ? `<span class="product-badge-corner">${product.badge}</span>` : '';

  // Discount Processing
  const hasDiscount = product.original_price && Number(product.original_price) > Number(product.price);
  const discountPercent = product.discount_percent || (hasDiscount ? Math.round(((product.original_price - product.price) / product.original_price) * 100) : 0);
  const discountBadge = product.discount_badge || (discountPercent ? `${discountPercent}% OFF` : '');
  const savingsAmount = hasDiscount ? (Number(product.original_price) - Number(product.price)) : 0;

  // Eye-catching Floating Discount Ribbon on Product Image
  const discountRibbonHtml = hasDiscount ? `
    <span class="product-discount-ribbon" title="${discountBadge} Special Offer">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
      ${discountBadge}
    </span>
  ` : '';

  let priceValStr = '';
  if (typeof product.price === 'number') {
    priceValStr = product.price.toLocaleString('en-IN');
  } else if (typeof product.price === 'string' && product.price.trim().startsWith('₹')) {
    priceValStr = product.price.trim().slice(1).trim();
  } else {
    priceValStr = product.price || '0';
  }

  const origStr = hasDiscount ? Number(product.original_price).toLocaleString('en-IN') : '';

  card.innerHTML = `
    <div class="product-media-container">
      ${badgeHtml}
      ${discountRibbonHtml}
      <div class="product-media-track">
        ${slidesHtml}
      </div>
      ${arrowsHtml}
      ${dotsHtml}
    </div>
    <div class="product-info">
      <div class="product-meta-top">
        <span class="product-category-tag">${product.category || 'Tohfey Exclusive'}</span>
        ${hasDiscount ? `<span class="product-save-badge">Save ₹${savingsAmount.toLocaleString('en-IN')}</span>` : ''}
      </div>
      <h3 class="product-title" title="${product.name}">${product.name}</h3>
      <p class="product-desc">${product.description || ''}</p>
      
      <div class="product-pricing-section ${hasDiscount ? 'has-discount' : ''}">
        <div class="pricing-primary-cluster">
          <span class="product-price">
            <span class="price-currency">₹</span><span class="price-val">${priceValStr}</span>
          </span>
          ${hasDiscount ? `
            <span class="product-original-price">
              <span class="price-currency">₹</span><del>${origStr}</del>
            </span>
          ` : ''}
        </div>
        ${hasDiscount ? `<span class="product-discount-pill">${discountBadge}</span>` : ''}
      </div>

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

function initHeroQuickPills() {
  const pills = document.querySelectorAll('.hero-quick-pill');
  if (!pills.length) return;

  pills.forEach(pill => {
    pill.addEventListener('click', (e) => {
      e.preventDefault();
      const targetCat = pill.getAttribute('data-cat') || 'All';
      
      pills.forEach(p => p.classList.toggle('active', p === pill));

      // Trigger matching category tab in catalog
      const targetTab = document.querySelector(`.category-tab[data-cat="${targetCat}"]`);
      if (targetTab) {
        targetTab.click();
      }

      // Smooth scroll to catalog section
      const menuSection = document.getElementById('menu-section');
      if (menuSection) {
        const navOffset = 64;
        const targetPos = menuSection.getBoundingClientRect().top + window.scrollY - navOffset;
        window.scrollTo({ top: targetPos, behavior: 'smooth' });
      }
    });
  });

  const exploreBtn = document.getElementById('heroExploreBtn');
  if (exploreBtn) {
    exploreBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const menuSection = document.getElementById('menu-section');
      if (menuSection) {
        const navOffset = 64;
        const targetPos = menuSection.getBoundingClientRect().top + window.scrollY - navOffset;
        window.scrollTo({ top: targetPos, behavior: 'smooth' });
      }
    });
  }
}

// --------------------------------------------------------------------------
// 8. Initialization
// --------------------------------------------------------------------------
initHeroSlider();
initHeroQuickPills();
initHighlightsBelt();
initCatalogMenu();
initMobileMenu();


