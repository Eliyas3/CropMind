/**
 * CropMind Smart Agriculture Platform - Unified Frontend Controller
 */

// Application State
const AgriState = {
  currentUser: null,
  activeView: 'home',
  products: [],
  categories: ['All', 'Cereals & Grains', 'Pulses', 'Fruits & Vegetables', 'Cash Crops', 'Oilseeds'],
  selectedProduct: null,
  activeOrder: null,
  farmerOverview: null,
  logisticsOverview: null,
  marketPrices: [],
  fpoOverview: null,
  adminMetrics: null
};

// UI Elements & Handlers
document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

async function initApp() {
  setupThemeToggle();
  setupNavigation();
  setupDemoRoleSwitcher();
  setupAdminPassModal();
  setupModals();
  await loadCurrentUser();

  // Pre-load market prices into state so the table is never blank
  AgriState.marketPrices = INLINE_MARKET_PRICES;

  // Default to URL hash or 'home'
  const hash = window.location.hash.replace('#', '') || 'home';
  navigateTo(hash);

  // Setup form submissions
  setupProductForm();
  setupOrderForm();
  setupBulkRequestForm();
  setupFpoMemberForm();
  setupLogisticsEstimator();
  setupAiScanner();
}

// ---------------- 1. USER & AUTH MANAGEMENT ----------------

async function loadCurrentUser() {
  try {
    const token = localStorage.getItem('agri_token');
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch('/api/auth/me', { headers });
    const data = await res.json();
    if (data.success && data.user) {
      AgriState.currentUser = data.user;
      renderUserHeader(data.user);
    }
  } catch (err) {
    console.error('Failed to load user session:', err);
  }
}

function renderUserHeader(user) {
  const avatarEl = document.getElementById('header-user-avatar');
  const nameEl = document.getElementById('header-user-name');
  const roleEl = document.getElementById('header-user-role');

  if (nameEl) nameEl.textContent = user.full_name || user.username;
  if (roleEl) roleEl.textContent = user.role.toUpperCase();

  if (avatarEl) {
    avatarEl.innerHTML = `<div class="user-avatar-mini"><i class="fas fa-user"></i></div>`;
  }

  // Adjust visibility of role-specific navigation pills
  const adminTabs = document.querySelectorAll('.role-admin-only');
  if (user.role === 'admin') {
    adminTabs.forEach(el => el.style.display = 'inline-flex');
  }
}

function setupDemoRoleSwitcher() {
  // Persona switcher removed per CropMind branding guidelines
  const logoutBtn = document.getElementById('logout-btn-header');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('agri_token');
      window.location.href = '/login.html';
    });
  }
}

function setupThemeToggle() {
  const btn = document.getElementById('theme-toggle-btn');
  const icon = document.getElementById('theme-toggle-icon');
  const label = document.getElementById('theme-toggle-label');

  const applyTheme = (theme) => {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      if (icon) icon.className = 'fas fa-sun';
      if (label) label.textContent = 'Light';
    } else {
      document.documentElement.removeAttribute('data-theme');
      if (icon) icon.className = 'fas fa-moon';
      if (label) label.textContent = 'Dark';
    }
  };

  const saved = localStorage.getItem('cropmind_theme') || 'light';
  applyTheme(saved);

  if (btn) {
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      const next = current === 'dark' ? 'light' : 'dark';
      localStorage.setItem('cropmind_theme', next);
      applyTheme(next);
    });
  }
}

// ---------------- 2. NAVIGATION CONTROLLER ----------------

function setupNavigation() {
  const links = document.querySelectorAll('[data-view]');
  links.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetView = link.getAttribute('data-view');
      const farmDropdown = document.getElementById('my-farm-dropdown');
      if (farmDropdown) farmDropdown.classList.remove('show');
      navigateTo(targetView);
    });
  });

  // Close My Farm dropdown when clicking outside
  document.addEventListener('click', (e) => {
    const farmDropdown = document.getElementById('my-farm-dropdown');
    const farmBtn = document.getElementById('my-farm-dropdown-btn');
    if (farmDropdown && farmBtn && !farmBtn.contains(e.target) && !farmDropdown.contains(e.target)) {
      farmDropdown.classList.remove('show');
    }
  });

  // Mobile nav toggle
  const mobileToggle = document.getElementById('mobile-toggle');
  const navMenu = document.getElementById('nav-menu');
  if (mobileToggle && navMenu) {
    mobileToggle.addEventListener('click', () => {
      navMenu.classList.toggle('mobile-open');
    });
  }

  // Handle browser back/forward
  window.addEventListener('popstate', () => {
    const hash = window.location.hash.replace('#', '') || 'home';
    navigateTo(hash, false);
  });
}

function setupAdminPassModal() {
  const form = document.getElementById('admin-pass-form');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('admin-pass-input');
    const errEl = document.getElementById('admin-pass-error');
    if (input && input.value === '1234') {
      sessionStorage.setItem('cropmind_admin_unlocked', '1');
      if (errEl) errEl.style.display = 'none';
      input.value = '';
      closeModal('modal-admin-pass');
      navigateTo('admin');
    } else {
      if (errEl) errEl.style.display = 'block';
    }
  });
}

function navigateTo(viewId, updateHistory = true) {
  if (viewId === 'admin' && sessionStorage.getItem('cropmind_admin_unlocked') !== '1') {
    const errEl = document.getElementById('admin-pass-error');
    const input = document.getElementById('admin-pass-input');
    if (errEl) errEl.style.display = 'none';
    if (input) input.value = '';
    openModal('modal-admin-pass');
    setTimeout(() => { if (input) input.focus(); }, 100);
    return;
  }

  const views = document.querySelectorAll('.view-section');
  let targetViewEl = document.getElementById(`view-${viewId}`);

  if (!targetViewEl) {
    viewId = 'home';
    targetViewEl = document.getElementById('view-home');
  }

  views.forEach(v => v.classList.remove('active'));
  targetViewEl.classList.add('active');
  AgriState.activeView = viewId;

  // Update nav menu active states
  document.querySelectorAll('.nav-link').forEach(link => {
    if (link.getAttribute('data-view') === viewId) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  // Close mobile menu if open
  const navMenu = document.getElementById('nav-menu');
  if (navMenu) navMenu.classList.remove('mobile-open');

  if (updateHistory) {
    window.location.hash = viewId;
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });

  // Trigger view data loaders
  switch (viewId) {
    case 'marketplace':
      loadMarketplaceProducts();
      break;
    case 'my-farm':
      loadFarmerDashboard();
      break;
    case 'orders':
      loadOrdersList();
      break;
    case 'logistics':
      loadLogisticsOverview();
      break;
    case 'market-prices':
      // Render inline data first so table is never blank, then fetch live
      renderPricesTable(AgriState.marketPrices.length > 0 ? AgriState.marketPrices : INLINE_MARKET_PRICES);
      loadMarketPrices();
      break;
    case 'fpo':
      loadFpoOverview();
      break;
    case 'admin':
      loadAdminDashboard();
      break;
    case 'iot-monitoring':
      // Trigger Chart resize if needed
      window.dispatchEvent(new Event('resize'));
      break;
    case 'ai-crop-advisory':
      loadAdvisoryFromSensor();
      break;
  }
}

// ---------------- 3. MARKETPLACE MODULE ----------------

async function loadMarketplaceProducts() {
  const container = document.getElementById('marketplace-products-grid');
  if (!container) return;

  container.innerHTML = `
    <div style="grid-column: 1/-1; text-align: center; padding: 40px;">
      <i class="fas fa-spinner fa-spin" style="font-size: 32px; color: var(--primary);"></i>
      <p style="margin-top: 12px; color: var(--text-muted);">Loading fresh harvest listings...</p>
    </div>
  `;

  try {
    const search = document.getElementById('market-search-input')?.value || '';
    const category = document.getElementById('market-category-filter')?.value || 'All';
    const grade = document.getElementById('market-grade-filter')?.value || 'All';
    const farming = document.getElementById('market-farming-filter')?.value || 'All';
    const sort = document.getElementById('market-sort-select')?.value || 'newest';

    let url = `/api/products?search=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}&qualityGrade=${encodeURIComponent(grade)}&farmingMethod=${encodeURIComponent(farming)}&sort=${encodeURIComponent(sort)}`;

    const res = await fetch(url);
    const data = await res.json();

    if (data.success && data.products) {
      AgriState.products = data.products;
      renderProductCards(data.products, container);
      const countEl = document.getElementById('marketplace-count');
      if (countEl) countEl.textContent = `${data.count} items available`;
    }
  } catch (err) {
    console.error('Error fetching marketplace products:', err);
    container.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--danger);">Failed to load products.</div>`;
  }
}

function renderProductCards(products, container) {
  if (products.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; background: #ffffff; border-radius: var(--radius-lg); border: 1px dashed var(--border);">
        <i class="fas fa-box-open" style="font-size: 48px; color: var(--text-light); margin-bottom: 16px;"></i>
        <h3 style="font-size: 18px; font-weight: 700; color: var(--text-main);">No agricultural produce found</h3>
        <p style="font-size: 14px; color: var(--text-muted); margin-top: 6px;">Try adjusting your search criteria or filters.</p>
        <button class="btn-primary" onclick="resetMarketFilters()" style="margin-top: 16px;">Reset Filters</button>
      </div>
    `;
    return;
  }

  container.innerHTML = products.map(p => {
    const mainImg = (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=600';
    const isOrganic = p.farming_method && p.farming_method.toLowerCase().includes('organic');
    const isFpo = p.seller_role === 'fpo' || p.is_fpo_aggregated;

    return `
      <div class="product-card">
        <div class="product-image-container">
          <img src="${mainImg}" alt="${p.crop_name}" class="product-img" loading="lazy">
          <div class="card-badges-top">
            <span class="badge ${isOrganic ? 'badge-success' : 'badge-primary'}">
              <i class="fas ${isOrganic ? 'fa-seedling' : 'fa-leaf'}"></i> ${p.farming_method || 'Conventional'}
            </span>
            ${isFpo ? '<span class="badge badge-warning"><i class="fas fa-users"></i> FPO Bulk Lot</span>' : ''}
          </div>
        </div>

        <div class="product-body">
          <div class="product-crop-name">${p.crop_name}</div>
          <div class="product-variety">Variety: <strong>${p.variety || 'Local Standard'}</strong> | ${p.quality_grade}</div>

          <div class="product-metrics-grid">
            <div class="metric-box">
              <span class="label">Price</span>
              <span class="val">₹${p.price_per_unit.toLocaleString()} <span style="font-size: 12px; font-weight: 500; color: var(--text-muted);">/ ${p.unit}</span></span>
            </div>
            <div class="metric-box">
              <span class="label">Stock Available</span>
              <span class="val">${p.quantity} <span style="font-size: 12px; font-weight: 500; color: var(--text-muted);">${p.unit}</span></span>
            </div>
          </div>

          <div class="seller-info-row">
            <div class="seller-avatar-icon"><i class="fas fa-user"></i></div>
            <div class="seller-meta">
              <div class="seller-name">
                ${p.seller_name} 
                ${p.seller_verified ? '<i class="fas fa-check-circle" style="color: #0284c7; font-size: 11px;" title="Verified Seller"></i>' : ''}
              </div>
              <div class="seller-loc"><i class="fas fa-map-marker-alt"></i> ${p.pickup_location}</div>
            </div>
          </div>

          <div class="product-actions">
            <button class="btn-details" onclick="openProductDetailModal(${p.id})">
              <i class="fas fa-eye"></i> View Details
            </button>
            <button class="btn-buy-now" onclick="openCheckoutModal(${p.id})">
              <i class="fas fa-shopping-cart"></i> Buy Now
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function resetMarketFilters() {
  const search = document.getElementById('market-search-input');
  const cat = document.getElementById('market-category-filter');
  const grade = document.getElementById('market-grade-filter');
  const farming = document.getElementById('market-farming-filter');
  const sort = document.getElementById('market-sort-select');

  if (search) search.value = '';
  if (cat) cat.value = 'All';
  if (grade) grade.value = 'All';
  if (farming) farming.value = 'All';
  if (sort) sort.value = 'newest';

  loadMarketplaceProducts();
}

// ---------------- 4. PRODUCT DETAILS & CHECKOUT MODALS ----------------

async function openProductDetailModal(productId) {
  const modal = document.getElementById('modal-product-detail');
  const body = document.getElementById('modal-product-detail-body');
  if (!modal || !body) return;

  body.innerHTML = `<div style="text-align: center; padding: 40px;"><i class="fas fa-spinner fa-spin fa-2x" style="color: var(--primary);"></i></div>`;
  modal.classList.add('active');

  try {
    const res = await fetch(`/api/products/${productId}`);
    const data = await res.json();
    if (!data.success || !data.product) {
      body.innerHTML = `<div style="color: var(--danger);">Failed to load product details.</div>`;
      return;
    }

    const p = data.product;
    const bench = data.benchmark;
    const mainImg = (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=600';

    body.innerHTML = `
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 20px;">
        <div>
          <img src="${mainImg}" alt="${p.crop_name}" style="width: 100%; height: 260px; object-fit: cover; border-radius: var(--radius-md);">
          <div style="display: flex; gap: 8px; margin-top: 10px;">
            ${(p.images || []).map(img => `<img src="${img}" style="width: 50px; height: 50px; border-radius: 8px; object-fit: cover; border: 1px solid var(--border);">`).join('')}
          </div>
        </div>

        <div>
          <span class="badge badge-primary">${p.category}</span>
          <h2 style="font-size: 22px; font-weight: 800; margin: 8px 0 4px; color: var(--text-main);">${p.crop_name}</h2>
          <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 14px;">Variety: ${p.variety} | Quality: ${p.quality_grade}</p>

          <div style="background: var(--bg-page); padding: 14px; border-radius: var(--radius-md); margin-bottom: 16px;">
            <div style="font-size: 12px; color: var(--text-muted); font-weight: 600; text-transform: uppercase;">Direct Farm Price</div>
            <div style="font-size: 24px; font-weight: 900; color: var(--primary);">₹${p.price_per_unit.toLocaleString()} <span style="font-size: 14px; color: var(--text-muted); font-weight: 500;">/ ${p.unit}</span></div>
            <div style="font-size: 13px; color: var(--text-muted); margin-top: 4px;">Available Harvest: <strong>${p.quantity} ${p.unit}</strong></div>
          </div>

          <div style="font-size: 13px; line-height: 1.6; color: var(--text-main); margin-bottom: 16px;">
            ${p.description}
          </div>
        </div>
      </div>

      <!-- Market Intelligence Benchmark -->
      ${bench ? `
        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: var(--radius-md); padding: 14px; margin-bottom: 20px;">
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <div style="font-size: 13px; font-weight: 700; color: #166534;">
              <i class="fas fa-chart-line"></i> Official Mandi Benchmark (${bench.mandi_name}, ${bench.state})
            </div>
            <span class="badge badge-success">Modal: ₹${bench.modal_price}/${bench.price_unit}</span>
          </div>
          <div style="font-size: 12px; color: #15803d; margin-top: 4px;">
            Range: ₹${bench.min_price} - ₹${bench.max_price} | Farmer listing is highly competitive with verified quality!
          </div>
        </div>
      ` : ''}

      <!-- Seller Profile -->
      <div style="border-top: 1px solid var(--border); padding-top: 16px; display: flex; align-items: center; justify-content: space-between;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <img src="${p.seller_avatar || 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100'}" style="width: 44px; height: 44px; border-radius: 50%; object-fit: cover;">
          <div>
            <div style="font-size: 14px; font-weight: 700; color: var(--text-main);">${p.seller_name}</div>
            <div style="font-size: 12px; color: var(--text-muted);"><i class="fas fa-map-marker-alt"></i> ${p.pickup_location}</div>
          </div>
        </div>

        <div style="display: flex; gap: 10px;">
          <button class="btn-secondary" onclick="openInquiryModal(${p.id}, '${p.crop_name}')">
            <i class="fas fa-envelope"></i> Contact / Inquire
          </button>
          <button class="btn-buy-now" onclick="closeModal('modal-product-detail'); openCheckoutModal(${p.id});">
            <i class="fas fa-shopping-cart"></i> Buy Now
          </button>
        </div>
      </div>
    `;
  } catch (err) {
    body.innerHTML = `<div style="color: var(--danger);">Failed to load product.</div>`;
  }
}

function openCheckoutModal(productId) {
  const p = AgriState.products.find(x => x.id === productId);
  if (!p) {
    showToast('Product not found');
    return;
  }

  AgriState.selectedProduct = p;
  const modal = document.getElementById('modal-checkout');
  if (!modal) return;

  document.getElementById('checkout-crop-name').textContent = p.crop_name;
  document.getElementById('checkout-seller-name').textContent = p.seller_name;
  document.getElementById('checkout-unit-price').textContent = `₹${p.price_per_unit} / ${p.unit}`;
  document.getElementById('checkout-max-qty').textContent = `Max available: ${p.quantity} ${p.unit}`;
  
  const qtyInput = document.getElementById('checkout-qty-input');
  qtyInput.value = 5;
  qtyInput.max = p.quantity;
  
  recalcCheckoutTotal();
  modal.classList.add('active');
}

function recalcCheckoutTotal() {
  const p = AgriState.selectedProduct;
  if (!p) return;

  const qty = parseFloat(document.getElementById('checkout-qty-input')?.value || 1);
  const subtotal = qty * p.price_per_unit;
  const logistics = Math.round(500 + qty * 18);
  const total = subtotal + logistics;

  document.getElementById('checkout-subtotal').textContent = `₹${subtotal.toLocaleString()}`;
  document.getElementById('checkout-logistics-fee').textContent = `₹${logistics.toLocaleString()}`;
  document.getElementById('checkout-total-val').textContent = `₹${total.toLocaleString()}`;
}

function setupOrderForm() {
  const qtyInput = document.getElementById('checkout-qty-input');
  if (qtyInput) {
    qtyInput.addEventListener('input', recalcCheckoutTotal);
  }

  const form = document.getElementById('checkout-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const p = AgriState.selectedProduct;
    if (!p) return;

    const qty = parseFloat(document.getElementById('checkout-qty-input').value);
    const address = document.getElementById('checkout-address-input').value;
    const paymentMethod = document.getElementById('checkout-payment-method').value;
    const notes = document.getElementById('checkout-notes-input').value;

    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing Order...';

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: p.id,
          quantity: qty,
          delivery_address: address,
          payment_method: paymentMethod,
          buyer_notes: notes
        })
      });

      const data = await res.json();
      if (data.success) {
        closeModal('modal-checkout');
        showToast(`🎉 Order Placed! Order ID: ${data.order_number}`);
        navigateTo('orders');
      } else {
        showToast(data.message || 'Failed to place order');
      }
    } catch (err) {
      showToast('Network error while creating order.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fas fa-check-circle"></i> Confirm & Place Order';
    }
  });
}

// ---------------- 5. FARMER DASHBOARD ("MY FARM") ----------------

async function loadFarmerDashboard() {
  const container = document.getElementById('farmer-listings-table-body');
  const ordersContainer = document.getElementById('farmer-incoming-orders-body');
  if (!container) return;

  try {
    const res = await fetch('/api/farmer/overview');
    const data = await res.json();

    if (data.success) {
      AgriState.farmerOverview = data;

      // Update KPI cards
      document.getElementById('farmer-kpi-active').textContent = data.stats.activeListingsCount;
      document.getElementById('farmer-kpi-qty').textContent = `${data.stats.totalProduceQuantity} Qtl`;
      document.getElementById('farmer-kpi-orders').textContent = data.stats.totalOrdersCount;
      document.getElementById('farmer-kpi-revenue').textContent = `₹${data.stats.totalRevenue.toLocaleString()}`;

      // Render Listings
      if (data.listings.length === 0) {
        container.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 24px;">No active produce listings yet. Click 'Add New Produce' to list your harvest!</td></tr>`;
      } else {
        container.innerHTML = data.listings.map(l => `
          <tr>
            <td>
              <div style="display: flex; align-items: center; gap: 10px;">
                <img src="${(l.images && l.images[0]) || 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=60'}" style="width: 40px; height: 40px; border-radius: 8px; object-fit: cover;">
                <div>
                  <strong>${l.crop_name}</strong>
                  <div style="font-size: 11px; color: var(--text-muted);">${l.variety}</div>
                </div>
              </div>
            </td>
            <td><span class="badge badge-primary">${l.category}</span></td>
            <td><strong>${l.quantity}</strong> ${l.unit}</td>
            <td><strong>₹${l.price_per_unit}</strong> / ${l.unit}</td>
            <td><span class="badge ${l.status === 'active' ? 'badge-success' : 'badge-danger'}">${l.status.toUpperCase()}</span></td>
            <td>
              <button class="btn-secondary" style="padding: 4px 8px; font-size: 12px;" onclick="openProductDetailModal(${l.id})">
                <i class="fas fa-eye"></i> View
              </button>
            </td>
          </tr>
        `).join('');
      }

      // Render Incoming Orders
      if (ordersContainer) {
        if (data.orders.length === 0) {
          ordersContainer.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 24px;">No incoming buyer orders yet.</td></tr>`;
        } else {
          ordersContainer.innerHTML = data.orders.map(o => `
            <tr>
              <td><strong>${o.order_number}</strong></td>
              <td>${o.buyer_name}<br><small style="color: var(--text-muted);">${o.buyer_location}</small></td>
              <td>${o.crop_name} (${o.quantity} ${o.unit})</td>
              <td><strong>₹${o.total_amount.toLocaleString()}</strong></td>
              <td><span class="badge ${getOrderBadgeClass(o.order_status)}">${o.order_status}</span></td>
              <td>
                ${o.order_status === 'Order Placed' ? `
                  <button class="btn-primary" style="padding: 4px 10px; font-size: 12px;" onclick="farmerActionOrder(${o.id}, 'accept')">
                    <i class="fas fa-check"></i> Accept
                  </button>
                  <button class="btn-secondary" style="padding: 4px 10px; font-size: 12px; color: var(--danger);" onclick="farmerActionOrder(${o.id}, 'reject')">
                    <i class="fas fa-times"></i> Reject
                  </button>
                ` : `
                  <button class="btn-secondary" style="padding: 4px 8px; font-size: 12px;" onclick="viewInvoiceModal(${o.id})">
                    <i class="fas fa-file-invoice"></i> Invoice
                  </button>
                `}
              </td>
            </tr>
          `).join('');
        }
      }
    }
  } catch (err) {
    console.error('Error loading farmer dashboard:', err);
  }
}

async function farmerActionOrder(orderId, action) {
  try {
    const res = await fetch(`/api/farmer/orders/${orderId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action })
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message);
      loadFarmerDashboard();
    } else {
      showToast(data.message || 'Action failed');
    }
  } catch (err) {
    showToast('Error performing order action');
  }
}

function setupProductForm() {
  const form = document.getElementById('add-produce-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      crop_name: document.getElementById('prod-crop-name').value,
      category: document.getElementById('prod-category').value,
      variety: document.getElementById('prod-variety').value,
      quantity: document.getElementById('prod-qty').value,
      unit: document.getElementById('prod-unit').value,
      price_per_unit: document.getElementById('prod-price').value,
      harvest_date: document.getElementById('prod-harvest-date').value,
      expected_delivery_date: document.getElementById('prod-delivery-date').value,
      quality_grade: document.getElementById('prod-grade').value,
      farming_method: document.getElementById('prod-farming-method').value,
      pickup_location: document.getElementById('prod-pickup-loc').value,
      description: document.getElementById('prod-description').value
    };

    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Publishing Listing...';

    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        closeModal('modal-add-produce');
        showToast('🌾 Fresh Produce Listed on Marketplace!');
        form.reset();
        loadFarmerDashboard();
        loadMarketplaceProducts();
      } else {
        showToast(data.message || 'Failed to create listing');
      }
    } catch (err) {
      showToast('Network error creating listing');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fas fa-check-circle"></i> Publish Produce Listing';
    }
  });
}

// ---------------- 6. ORDERS & VISUAL 8-STAGE TRACKING ----------------

async function loadOrdersList() {
  const container = document.getElementById('orders-table-body');
  if (!container) return;

  try {
    const res = await fetch('/api/orders');
    const data = await res.json();
    if (data.success && data.orders) {
      if (data.orders.length === 0) {
        container.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 30px;">No orders found. Browse the CropMind Marketplace to order directly from farmers!</td></tr>`;
        return;
      }

      container.innerHTML = data.orders.map(o => `
        <tr>
          <td><strong>${o.order_number}</strong></td>
          <td>${o.crop_name}</td>
          <td><strong>${o.quantity}</strong> ${o.unit}</td>
          <td>₹${o.total_amount.toLocaleString()}</td>
          <td><span class="badge ${getOrderBadgeClass(o.order_status)}">${o.order_status}</span></td>
          <td>${o.seller_name}</td>
          <td>
            <button class="btn-primary" style="padding: 4px 10px; font-size: 12px;" onclick="viewOrderTrackingModal(${o.id})">
              <i class="fas fa-truck"></i> Track
            </button>
            <button class="btn-secondary" style="padding: 4px 10px; font-size: 12px;" onclick="viewInvoiceModal(${o.id})">
              <i class="fas fa-file-invoice"></i> Invoice
            </button>
          </td>
        </tr>
      `).join('');
    }
  } catch (err) {
    console.error('Error fetching orders:', err);
  }
}

function getOrderBadgeClass(status) {
  switch (status) {
    case 'Delivered': return 'badge-success';
    case 'In Transit': return 'badge-info';
    case 'Vehicle Assigned':
    case 'Ready for Pickup': return 'badge-warning';
    case 'Cancelled': return 'badge-danger';
    default: return 'badge-primary';
  }
}

async function viewOrderTrackingModal(orderId) {
  const modal = document.getElementById('modal-order-tracking');
  const body = document.getElementById('modal-order-tracking-body');
  if (!modal || !body) return;

  body.innerHTML = `<div style="text-align: center; padding: 40px;"><i class="fas fa-spinner fa-spin fa-2x" style="color: var(--primary);"></i></div>`;
  modal.classList.add('active');

  try {
    const res = await fetch(`/api/orders/${orderId}`);
    const data = await res.json();
    if (!data.success || !data.order) {
      body.innerHTML = `<div style="color: var(--danger);">Failed to load order tracking.</div>`;
      return;
    }

    const o = data.order;
    const stages = [
      'Order Placed',
      'Order Accepted',
      'Ready for Pickup',
      'Vehicle Assigned',
      'Picked Up',
      'In Transit',
      'Delivered'
    ];

    let currentIdx = stages.indexOf(o.order_status);
    if (currentIdx === -1) currentIdx = 0;
    const pct = Math.round((currentIdx / (stages.length - 1)) * 100);

    body.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
        <div>
          <h3 style="font-size: 18px; font-weight: 800; color: var(--text-main);">Tracking ${o.order_number}</h3>
          <div style="font-size: 13px; color: var(--text-muted);">Crop: <strong>${o.crop_name}</strong> (${o.quantity} ${o.unit})</div>
        </div>
        <span class="badge ${getOrderBadgeClass(o.order_status)}" style="font-size: 12px; padding: 6px 14px;">${o.order_status}</span>
      </div>

      <!-- 8-Stage Visual Progress Bar -->
      <div class="tracking-stepper">
        <div class="stepper-progress-fill" style="width: ${pct}%;"></div>
        ${stages.map((stage, i) => {
          let nodeClass = '';
          if (i < currentIdx) nodeClass = 'completed';
          else if (i === currentIdx) nodeClass = 'active';

          return `
            <div class="step-node ${nodeClass}">
              <div class="step-circle">
                <i class="fas ${i < currentIdx ? 'fa-check' : (i === currentIdx ? 'fa-truck-moving' : 'fa-circle')}"></i>
              </div>
              <div class="step-label">${stage}</div>
            </div>
          `;
        }).join('')}
      </div>

      <!-- Shipment Details -->
      <div style="background: var(--bg-page); border-radius: var(--radius-md); padding: 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 24px;">
        <div>
          <h4 style="font-size: 14px; font-weight: 700; color: var(--primary); margin-bottom: 8px;"><i class="fas fa-map-marker-alt"></i> Route & Locations</h4>
          <p style="font-size: 13px; color: var(--text-main); margin-bottom: 6px;"><strong>Origin:</strong> ${o.pickup_location}</p>
          <p style="font-size: 13px; color: var(--text-main);"><strong>Destination:</strong> ${o.delivery_address}</p>
          <p style="font-size: 12px; color: var(--text-muted); margin-top: 8px;">Est. Distance: ${o.distance_km || 240} km | Cost: ₹${(o.delivery_cost || 1800).toLocaleString()}</p>
        </div>

        <div>
          <h4 style="font-size: 14px; font-weight: 700; color: var(--primary); margin-bottom: 8px;"><i class="fas fa-truck"></i> Transport Partner</h4>
          <p style="font-size: 13px; color: var(--text-main); margin-bottom: 4px;"><strong>Company:</strong> ${o.logistics_company || 'GreenRoute Agri Transport'}</p>
          <p style="font-size: 13px; color: var(--text-main); margin-bottom: 4px;"><strong>Vehicle:</strong> ${o.vehicle_type || 'Standard 10 Ton'} (${o.vehicle_number || 'RJ-14-GB-9902'})</p>
          <p style="font-size: 13px; color: var(--text-main);"><strong>Driver:</strong> ${o.driver_name || 'Baldev Gurjar'} (${o.driver_phone || '+91 98292 00222'})</p>
        </div>
      </div>

      <div style="margin-top: 18px; padding: 14px; background: #e0f2fe; border: 1px solid #bae6fd; border-radius: var(--radius-md); font-size: 13px; color: #0369a1;">
        <i class="fas fa-info-circle"></i> <strong>Live Status Update:</strong> ${o.tracking_notes || 'Shipment moving on schedule.'}
      </div>
    `;
  } catch (err) {
    body.innerHTML = `<div style="color: var(--danger);">Failed to load tracking data.</div>`;
  }
}

async function viewInvoiceModal(orderId) {
  const modal = document.getElementById('modal-invoice');
  const body = document.getElementById('modal-invoice-body');
  if (!modal || !body) return;

  body.innerHTML = `<div style="text-align: center; padding: 40px;"><i class="fas fa-spinner fa-spin fa-2x" style="color: var(--primary);"></i></div>`;
  modal.classList.add('active');

  try {
    const res = await fetch(`/api/orders/${orderId}`);
    const data = await res.json();
    if (!data.success || !data.order) {
      body.innerHTML = `<div style="color: var(--danger);">Failed to load invoice.</div>`;
      return;
    }

    const o = data.order;
    body.innerHTML = `
      <div id="printable-invoice" class="invoice-box">
        <div style="display: flex; justify-content: space-between; border-bottom: 2px solid var(--primary); padding-bottom: 16px; margin-bottom: 20px;">
          <div>
            <h2 style="font-size: 24px; font-weight: 800; color: var(--primary);"><i class="fas fa-leaf"></i> CropMind Tax Invoice</h2>
            <div style="font-size: 12px; color: var(--text-muted);">From Farm to Market. Better Connections.</div>
          </div>
          <div style="text-align: right;">
            <h3 style="font-size: 16px; font-weight: 700;">INVOICE: ${o.order_number}</h3>
            <div style="font-size: 12px; color: var(--text-muted);">Date: ${new Date(o.created_at || Date.now()).toLocaleDateString()}</div>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 24px;">
          <div>
            <h4 style="font-size: 12px; color: var(--text-muted); text-transform: uppercase;">Seller (Farmer / FPO)</h4>
            <div style="font-size: 15px; font-weight: 700; color: var(--text-main);">${o.seller_name}</div>
            <div style="font-size: 13px; color: var(--text-muted);">${o.pickup_location}</div>
            <div style="font-size: 13px; color: var(--text-muted);">Contact: ${o.seller_phone}</div>
          </div>

          <div>
            <h4 style="font-size: 12px; color: var(--text-muted); text-transform: uppercase;">Buyer Details</h4>
            <div style="font-size: 15px; font-weight: 700; color: var(--text-main);">${o.buyer_name}</div>
            <div style="font-size: 13px; color: var(--text-muted);">${o.delivery_address}</div>
            <div style="font-size: 13px; color: var(--text-muted);">Contact: ${o.buyer_phone}</div>
          </div>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
          <thead>
            <tr style="background: var(--bg-page); border-bottom: 1px solid var(--border);">
              <th style="padding: 10px; text-align: left; font-size: 12px;">Item & Description</th>
              <th style="padding: 10px; text-align: center; font-size: 12px;">Qty</th>
              <th style="padding: 10px; text-align: right; font-size: 12px;">Unit Price</th>
              <th style="padding: 10px; text-align: right; font-size: 12px;">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom: 1px solid var(--border-light);">
              <td style="padding: 12px 10px; font-size: 14px;">
                <strong>${o.crop_name}</strong>
                <div style="font-size: 12px; color: var(--text-muted);">Quality: ${o.quality_grade || 'Grade A'} | Method: ${o.farming_method || 'Conventional'}</div>
              </td>
              <td style="padding: 12px 10px; text-align: center; font-size: 14px;">${o.quantity} ${o.unit}</td>
              <td style="padding: 12px 10px; text-align: right; font-size: 14px;">₹${o.unit_price}</td>
              <td style="padding: 12px 10px; text-align: right; font-size: 14px; font-weight: 700;">₹${o.subtotal.toLocaleString()}</td>
            </tr>
            <tr style="border-bottom: 1px solid var(--border-light);">
              <td style="padding: 12px 10px; font-size: 14px;">Agri Logistics & Farm Gate Dispatch</td>
              <td style="padding: 12px 10px; text-align: center; font-size: 14px;">1 Lot</td>
              <td style="padding: 12px 10px; text-align: right; font-size: 14px;">₹${o.logistics_fee}</td>
              <td style="padding: 12px 10px; text-align: right; font-size: 14px; font-weight: 700;">₹${o.logistics_fee.toLocaleString()}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" style="padding: 14px 10px; text-align: right; font-weight: 800; font-size: 16px;">Grand Total:</td>
              <td style="padding: 14px 10px; text-align: right; font-weight: 900; font-size: 18px; color: var(--primary);">₹${o.total_amount.toLocaleString()}</td>
            </tr>
          </tfoot>
        </table>

        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: var(--text-muted); border-top: 1px solid var(--border); padding-top: 14px;">
          <div>Payment Mode: <strong>${o.payment_method}</strong> | Status: <strong>${o.payment_status}</strong></div>
          <button class="btn-primary" onclick="window.print()" style="padding: 6px 14px; font-size: 12px;">
            <i class="fas fa-print"></i> Print Invoice
          </button>
        </div>
      </div>
    `;
  } catch (err) {
    body.innerHTML = `<div style="color: var(--danger);">Failed to load invoice.</div>`;
  }
}

// ---------------- 7. LOGISTICS & TRANSPORTATION ----------------

async function loadLogisticsOverview() {
  const fleetContainer = document.getElementById('logistics-fleet-grid');
  const deliveriesContainer = document.getElementById('logistics-deliveries-body');
  if (!fleetContainer) return;

  try {
    const res = await fetch('/api/logistics/overview');
    const data = await res.json();
    if (data.success) {
      AgriState.logisticsOverview = data;

      // Vehicles grid
      fleetContainer.innerHTML = data.vehicles.map(v => `
        <div style="background: #ffffff; border: 1px solid var(--border); border-radius: var(--radius-md); padding: 18px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <span class="badge ${v.status === 'available' ? 'badge-success' : 'badge-warning'}">${v.status.toUpperCase()}</span>
            <span style="font-size: 12px; font-weight: 700; color: var(--primary);">₹${v.rate_per_km}/km</span>
          </div>
          <h4 style="font-size: 15px; font-weight: 700; color: var(--text-main); margin-bottom: 4px;">${v.vehicle_type}</h4>
          <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 10px;">Reg: <strong>${v.vehicle_number}</strong> | Cap: <strong>${v.capacity_tonnes} T</strong></p>
          <div style="font-size: 12px; color: var(--text-muted); border-top: 1px solid var(--border-light); padding-top: 8px;">
            Driver: <strong>${v.driver_name}</strong> (${v.driver_phone})
          </div>
        </div>
      `).join('');

      // Deliveries table
      if (deliveriesContainer) {
        if (data.deliveries.length === 0) {
          deliveriesContainer.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 24px;">No active transport consignments.</td></tr>`;
        } else {
          deliveriesContainer.innerHTML = data.deliveries.map(d => `
            <tr>
              <td><strong>${d.order_number}</strong></td>
              <td>${d.crop_name} (${d.quantity} ${d.unit})</td>
              <td>${d.pickup_address}<br><small style="color: var(--primary);">To: ${d.drop_address}</small></td>
              <td>${d.vehicle_type || 'Mini Truck'} (${d.vehicle_number || 'N/A'})</td>
              <td><span class="badge ${getOrderBadgeClass(d.status)}">${d.status}</span></td>
              <td>
                <select class="form-select" style="padding: 4px 8px; font-size: 12px; width: 140px;" onchange="updateDeliveryStatus(${d.id}, this.value)">
                  <option value="" disabled selected>Update Status</option>
                  <option value="Ready for Pickup">Ready for Pickup</option>
                  <option value="Vehicle Assigned">Vehicle Assigned</option>
                  <option value="Picked Up">Picked Up</option>
                  <option value="In Transit">In Transit</option>
                  <option value="Delivered">Delivered</option>
                </select>
              </td>
            </tr>
          `).join('');
        }
      }
    }
  } catch (err) {
    console.error('Error fetching logistics:', err);
  }
}

async function updateDeliveryStatus(deliveryId, newStatus) {
  try {
    const res = await fetch('/api/logistics/update-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        delivery_id: deliveryId,
        status: newStatus,
        tracking_notes: `Delivery updated to ${newStatus} by logistics partner dispatch desk.`
      })
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message);
      loadLogisticsOverview();
    } else {
      showToast(data.message || 'Update failed');
    }
  } catch (err) {
    showToast('Failed to update status');
  }
}

function setupLogisticsEstimator() {
  const form = document.getElementById('logistics-estimator-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const distance = document.getElementById('est-distance').value;
    const weight = document.getElementById('est-weight').value;
    const vehicleType = document.getElementById('est-vehicle-type').value;

    try {
      const res = await fetch('/api/logistics/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          distance_km: distance,
          weight_tonnes: weight,
          vehicle_type: vehicleType
        })
      });
      const data = await res.json();
      if (data.success) {
        const est = data.estimate;
        document.getElementById('estimator-result').style.display = 'block';
        document.getElementById('est-total-cost').textContent = `₹${est.total_estimated_cost.toLocaleString()}`;
        document.getElementById('est-breakdown').innerHTML = `
          Base Transit: ₹${est.base_transport_cost.toLocaleString()} | Handling: ₹${est.handling_fee} | Insurance: ₹${est.transit_insurance}
        `;
      }
    } catch (err) {
      showToast('Error estimating cost');
    }
  });
}

// ---------------- 8. MARKET PRICES INTELLIGENCE ----------------

// In-memory cached dataset so the table is never blank
const INLINE_MARKET_PRICES = [
  { crop_name: 'Tomato (Roma & Hybrid Red)', category: 'Fruits & Vegetables', mandi_name: 'Azadpur Mandi', state: 'Delhi', min_price: 1250, max_price: 1700, modal_price: 1480, trend: 'down', trend_percentage: 2.5, source: 'AGMARKNET Official' },
  { crop_name: 'Tomato (Local Desi Fresh)', category: 'Fruits & Vegetables', mandi_name: 'Dindori APMC', state: 'Maharashtra', min_price: 1180, max_price: 1550, modal_price: 1360, trend: 'stable', trend_percentage: 0.0, source: 'eNAM Portal' },
  { crop_name: 'Sharbati Wheat (Grade A)', category: 'Cereals & Grains', mandi_name: 'Sehore Mandi', state: 'Madhya Pradesh', min_price: 2550, max_price: 3150, modal_price: 2820, trend: 'up', trend_percentage: 3.1, source: 'AGMARKNET Official' },
  { crop_name: 'Milling Wheat (Lokwan)', category: 'Cereals & Grains', mandi_name: 'Khanna Mandi', state: 'Punjab', min_price: 2420, max_price: 2780, modal_price: 2620, trend: 'up', trend_percentage: 2.4, source: 'AGMARKNET Official' },
  { crop_name: 'Basmati Rice (Pusa 1121)', category: 'Cereals & Grains', mandi_name: 'Karnal APMC', state: 'Haryana', min_price: 4450, max_price: 5200, modal_price: 4850, trend: 'up', trend_percentage: 1.2, source: 'eNAM Portal' },
  { crop_name: 'Nashik Red Onion', category: 'Fruits & Vegetables', mandi_name: 'Lasalgaon Mandi', state: 'Maharashtra', min_price: 1650, max_price: 2150, modal_price: 1920, trend: 'up', trend_percentage: 4.2, source: 'AGMARKNET Official' },
  { crop_name: 'Table Potato (Kufri Jyoti)', category: 'Fruits & Vegetables', mandi_name: 'Agra Mandi', state: 'Uttar Pradesh', min_price: 1150, max_price: 1480, modal_price: 1320, trend: 'stable', trend_percentage: 0.5, source: 'AGMARKNET Official' },
  { crop_name: 'Yellow Maize (Hybrid Corn)', category: 'Cereals & Grains', mandi_name: 'Davanagere APMC', state: 'Karnataka', min_price: 1980, max_price: 2280, modal_price: 2140, trend: 'down', trend_percentage: 1.2, source: 'eNAM Portal' },
  { crop_name: 'Black Mustard Seed', category: 'Oilseeds', mandi_name: 'Alwar Mandi', state: 'Rajasthan', min_price: 5200, max_price: 5700, modal_price: 5450, trend: 'up', trend_percentage: 2.0, source: 'AGMARKNET Official' },
  { crop_name: 'Raw Cotton (Shankar-6)', category: 'Cash Crops', mandi_name: 'Rajkot Yard', state: 'Gujarat', min_price: 6950, max_price: 7500, modal_price: 7220, trend: 'up', trend_percentage: 1.8, source: 'AGMARKNET Official' }
];

function renderPricesTable(prices) {
  const container = document.getElementById('market-prices-table-body');
  if (!container) return;

  if (!prices || prices.length === 0) {
    container.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 24px; color: var(--text-muted);">No matching records for the selected filter.</td></tr>`;
    return;
  }

  container.innerHTML = prices.map(p => {
    let trendIcon = `<i class="fas fa-minus" style="color: #64748b;"></i>`;
    if (p.trend === 'up') trendIcon = `<i class="fas fa-arrow-up" style="color: #16a34a;"></i> +${p.trend_percentage}%`;
    else if (p.trend === 'down') trendIcon = `<i class="fas fa-arrow-down" style="color: #ef4444;"></i> -${Math.abs(p.trend_percentage)}%`;
    else trendIcon = `<i class="fas fa-minus" style="color: #64748b;"></i> ${p.trend_percentage > 0 ? '+' : ''}${p.trend_percentage}%`;

    return `
      <tr>
        <td><strong>${p.crop_name}</strong><br><small style="color: var(--text-muted);">${p.category}</small></td>
        <td>${p.mandi_name}<br><small style="color: var(--text-muted);">${p.state}</small></td>
        <td>₹${p.min_price}</td>
        <td>₹${p.max_price}</td>
        <td><strong style="color: var(--primary); font-size: 15px;">₹${p.modal_price}</strong></td>
        <td>${trendIcon}</td>
        <td><span class="badge badge-info" style="font-size: 10px;">${p.source || 'AGMARKNET'}</span></td>
      </tr>
    `;
  }).join('');

  const badge = document.getElementById('market-prices-count-badge');
  if (badge) badge.textContent = `${prices.length} Mandi${prices.length !== 1 ? 's' : ''} Shown`;
}

async function loadMarketPrices() {
  // Immediately render inline data so the table is never blank
  if (AgriState.marketPrices.length === 0) {
    AgriState.marketPrices = INLINE_MARKET_PRICES;
  }
  renderPricesTable(AgriState.marketPrices);

  // Then attempt to fetch from server and update
  try {
    const res = await fetch('/api/market-prices');
    const data = await res.json();
    if (data.success && data.prices && data.prices.length > 0) {
      AgriState.marketPrices = data.prices;
      filterMarketPrices(); // apply any active filters
    }
  } catch (err) {
    console.warn('Could not refresh market prices from server, using local dataset:', err.message);
  }
}

function filterMarketPrices() {
  const cropSel = document.getElementById('mandi-crop-select');
  const stateSel = document.getElementById('mandi-state-select');
  const cropFilter = cropSel ? cropSel.value : 'All';
  const stateFilter = stateSel ? stateSel.value : 'All';

  let prices = AgriState.marketPrices.length > 0 ? AgriState.marketPrices : INLINE_MARKET_PRICES;

  if (cropFilter && cropFilter !== 'All') {
    prices = prices.filter(p => p.crop_name.toLowerCase().includes(cropFilter.toLowerCase()));
  }
  if (stateFilter && stateFilter !== 'All') {
    prices = prices.filter(p => p.state.toLowerCase().includes(stateFilter.toLowerCase()));
  }

  renderPricesTable(prices);
}


// ---------------- 9. FPO MANAGEMENT MODULE ----------------

async function loadFpoOverview() {
  const membersBody = document.getElementById('fpo-members-table-body');
  const listingsBody = document.getElementById('fpo-listings-table-body');
  if (!membersBody) return;

  try {
    const res = await fetch('/api/fpo/overview');
    const data = await res.json();
    if (data.success) {
      AgriState.fpoOverview = data;

      document.getElementById('fpo-name-display').textContent = data.fpo.name;
      document.getElementById('fpo-reg-display').textContent = `Reg: ${data.fpo.registration_no} | ${data.fpo.district}, ${data.fpo.state}`;
      document.getElementById('fpo-total-members').textContent = data.membersCount;
      document.getElementById('fpo-total-stock').textContent = `${data.totalAggregatedStock} Qtl`;

      // Members table
      membersBody.innerHTML = data.members.map(m => `
        <tr>
          <td><strong>${m.farmer_name}</strong></td>
          <td>${m.contact}</td>
          <td>${m.village}</td>
          <td>${m.land_size_acres} Acres</td>
          <td>${m.crops}</td>
          <td>${m.joined_date}</td>
        </tr>
      `).join('');

      // Listings table
      if (listingsBody) {
        if (data.listings.length === 0) {
          listingsBody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">No bulk aggregate listings created yet.</td></tr>`;
        } else {
          listingsBody.innerHTML = data.listings.map(l => `
            <tr>
              <td><strong>${l.crop_name}</strong></td>
              <td>${l.quantity} ${l.unit}</td>
              <td>₹${l.price_per_unit} / ${l.unit}</td>
              <td><span class="badge badge-warning">${l.source_farm_count || 1} Farms Combined</span></td>
              <td><span class="badge badge-success">${l.status.toUpperCase()}</span></td>
            </tr>
          `).join('');
        }
      }
    }
  } catch (err) {
    console.error('Error fetching FPO overview:', err);
  }
}

function setupFpoMemberForm() {
  const form = document.getElementById('fpo-add-member-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      farmer_name: document.getElementById('fpo-mem-name').value,
      contact: document.getElementById('fpo-mem-phone').value,
      village: document.getElementById('fpo-mem-village').value,
      land_size_acres: document.getElementById('fpo-mem-land').value,
      crops: document.getElementById('fpo-mem-crops').value
    };

    try {
      const res = await fetch('/api/fpo/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        closeModal('modal-fpo-add-member');
        showToast('Farmer Member Enrolled with FPO!');
        form.reset();
        loadFpoOverview();
      }
    } catch (err) {
      showToast('Error registering member');
    }
  });
}

// ---------------- 10. AI PLANT DISEASE DETECTION (SWIN TRANSFORMER) ----------------

let selectedDiseaseImageFile = null;

/**
 * Checks AI inference service health and loads model metadata.
 */
async function checkAiServiceHealth() {
  const badge = document.getElementById('ai-service-status-badge');
  try {
    const res = await fetch('/api/disease/health');
    const data = await res.json();
    if (res.ok && data.status === 'ok') {
      if (badge) {
        badge.className = 'badge badge-success';
        badge.innerHTML = `<i class="fas fa-check-circle"></i> AI Service: Online (${data.device || 'CPU'})`;
      }
      loadAiModelMetrics();
    } else {
      if (badge) {
        badge.className = 'badge badge-danger';
        badge.innerHTML = `<i class="fas fa-exclamation-circle"></i> AI Service: Model Unavailable`;
      }
    }
  } catch (err) {
    if (badge) {
      badge.className = 'badge badge-danger';
      badge.innerHTML = `<i class="fas fa-times-circle"></i> AI Service: Offline`;
    }
  }
}

async function loadAiModelMetrics() {
  try {
    const res = await fetch('/api/disease/metrics');
    if (!res.ok) return;
    const data = await res.json();
    if (data.success) {
      const archEl = document.getElementById('ai-model-arch');
      const accEl = document.getElementById('ai-model-acc');
      const classesBadge = document.getElementById('ai-model-classes-badge');
      const noteEl = document.getElementById('ai-model-note');
      const yoloTextEl = document.getElementById('ai-yolo-status-text');

      if (archEl && data.architecture) archEl.textContent = data.architecture;
      if (accEl && data.target_accuracy_pct != null) accEl.textContent = `${data.target_accuracy_pct}%`;
      if (classesBadge && data.num_classes != null) classesBadge.textContent = `${data.num_classes} Classes`;
      if (noteEl && data.note) noteEl.textContent = data.note;
      if (yoloTextEl && data.yolo_status) yoloTextEl.textContent = data.yolo_status;
    }
  } catch (err) {
    console.warn('Could not load AI model metrics:', err.message);
  }
}

/**
 * Handle file selected/dropped by user.
 */
function handleLeafFileUpload(files) {
  if (!files || files.length === 0) return;
  const file = files[0];
  if (!file.type.startsWith('image/')) {
    showToast('Please upload a valid image file (JPG/PNG).');
    return;
  }

  selectedDiseaseImageFile = file;

  const filenameEl = document.getElementById('ai-selected-filename');
  if (filenameEl) filenameEl.textContent = `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;

  const reader = new FileReader();
  reader.onload = (e) => {
    const wrapper = document.getElementById('ai-leaf-canvas-wrapper');
    const img = document.getElementById('ai-analyzed-leaf-img');
    if (wrapper) wrapper.style.display = 'block';
    if (img) img.src = e.target.result;
  };
  reader.readAsDataURL(file);

  const scanBtn = document.getElementById('ai-run-scan-btn');
  if (scanBtn) scanBtn.disabled = false;
}

/**
 * Sends the uploaded image to POST /api/disease/predict and renders results.
 */
async function runRealDiseasePrediction() {
  if (!selectedDiseaseImageFile) {
    showToast('Please upload a plant leaf image first.');
    return;
  }

  const scanBtn = document.getElementById('ai-run-scan-btn');
  const loadingEl = document.getElementById('ai-loading-indicator');
  const resultBox = document.getElementById('ai-diagnosis-result-box');
  const idleBox = document.getElementById('ai-idle-placeholder');
  const errorBox = document.getElementById('ai-error-box');

  if (scanBtn) {
    scanBtn.disabled = true;
    scanBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Classifying Image...';
  }
  if (idleBox) idleBox.style.display = 'none';
  if (errorBox) errorBox.style.display = 'none';
  if (resultBox) resultBox.style.display = 'none';
  if (loadingEl) loadingEl.style.display = 'block';

  try {
    const formData = new FormData();
    formData.append('image', selectedDiseaseImageFile);

    const res = await fetch('/api/disease/predict', {
      method: 'POST',
      body: formData
    });
    const data = await res.json();

    if (loadingEl) loadingEl.style.display = 'none';

    if (!res.ok || !data.success) {
      if (errorBox) {
        errorBox.style.display = 'block';
        document.getElementById('ai-error-title').textContent = res.status === 503 ? 'AI Service Offline' : 'Classification Error';
        document.getElementById('ai-error-message').textContent =
          data.error || 'Could not reach the Python AI inference service. Start it with:';
      }
      return;
    }

    // Populate primary prediction
    if (resultBox) resultBox.style.display = 'block';

    // Low confidence / unsupported crop warning (e.g., Pepper, Rice, Wheat)
    const lowConfBox = document.getElementById('ai-low-confidence-warning');
    const lowConfText = document.getElementById('ai-low-confidence-text');
    if (lowConfBox) {
      if (data.low_confidence && data.warning) {
        lowConfBox.style.display = 'block';
        if (lowConfText) lowConfText.textContent = data.warning;
      } else {
        lowConfBox.style.display = 'none';
      }
    }

    const conf = Number(data.confidence || 0).toFixed(2);
    const circleEl = document.getElementById('ai-res-confidence-circle');
    if (circleEl) {
      circleEl.textContent = `${Math.round(Number(conf))}%`;
      circleEl.style.borderColor = Number(conf) >= 75 ? '#22c55e' : Number(conf) >= 50 ? '#f59e0b' : '#ef4444';
      circleEl.style.color       = Number(conf) >= 75 ? '#166534' : Number(conf) >= 50 ? '#92400e' : '#991b1b';
      circleEl.style.background  = Number(conf) >= 75 ? '#dcfce7' : Number(conf) >= 50 ? '#fef9c3' : '#fee2e2';
    }

    const sevTag = document.getElementById('ai-res-severity-tag');
    if (sevTag) {
      const sev = data.severity || 'Unknown';
      sevTag.textContent = `Severity: ${sev}`;
      sevTag.className = `badge ${sev === 'High' ? 'badge-danger' : sev === 'Moderate' ? 'badge-warning' : 'badge-info'}`;
    }

    const cropTag = document.getElementById('ai-res-crop-tag');
    if (cropTag) cropTag.textContent = `Crop: ${data.crop || 'Unknown'}`;

    const diseaseEl = document.getElementById('ai-res-disease-name');
    if (diseaseEl) diseaseEl.textContent = data.display_name || data.predicted_class || '—';

    const confTextEl = document.getElementById('ai-res-confidence-text');
    if (confTextEl) confTextEl.textContent = `${conf}% (${data.inference_ms || '--'} ms)`;

    // Top 5 predictions
    const top5Container = document.getElementById('ai-top5-container');
    if (top5Container) {
      const top5 = data.top5 || [];
      top5Container.innerHTML = top5.map((item, idx) => {
        const label = (item.class || '').replace(/___/g, ' → ').replace(/_/g, ' ');
        const pct = Number(item.confidence || 0).toFixed(2);
        const barColor = idx === 0 ? 'var(--primary)' : '#94a3b8';
        return `
          <div>
            <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;">
              <span style="font-weight:${idx === 0 ? '700' : '500'};color:var(--text-main);">${idx + 1}. ${label}</span>
              <span style="font-weight:700;color:${idx === 0 ? 'var(--primary)' : 'var(--text-muted)'};">${pct}%</span>
            </div>
            <div style="height:6px;background:#e2e8f0;border-radius:999px;overflow:hidden;">
              <div style="height:100%;width:${Math.min(100, Number(pct))}%;background:${barColor};border-radius:999px;"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    // Advisory disease_info
    const info = data.disease_info || {};
    const sympEl = document.getElementById('ai-res-symptoms');
    const causeEl = document.getElementById('ai-res-causes');
    const treatEl = document.getElementById('ai-res-treatment');
    const prevEl = document.getElementById('ai-res-prevention');
    const fertEl = document.getElementById('ai-res-fertilizers-container');

    if (sympEl) sympEl.textContent = info.symptoms || 'No symptom notes available.';
    if (causeEl) causeEl.textContent = info.causes || 'No cause notes available.';
    if (treatEl) treatEl.textContent = info.treatment || 'No treatment notes available.';
    if (prevEl) prevEl.textContent = info.prevention || 'No prevention notes available.';
    if (fertEl) fertEl.textContent = info.fertilizers || 'No fertilizer guidance available.';

    resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    if (loadingEl) loadingEl.style.display = 'none';
    if (errorBox) {
      errorBox.style.display = 'block';
      document.getElementById('ai-error-title').textContent = 'AI Service Unreachable';
      document.getElementById('ai-error-message').textContent =
        'Failed to connect to the disease detection endpoint. Ensure the Python AI service is running:';
    }
  } finally {
    if (scanBtn) {
      scanBtn.disabled = false;
      scanBtn.innerHTML = '<i class="fas fa-microscope"></i> Run AI Disease Classification';
    }
  }
}

function setupAiScanner() {
  checkAiServiceHealth();

  const fileInput = document.getElementById('ai-file-input');
  if (fileInput) {
    fileInput.addEventListener('change', (e) => handleLeafFileUpload(e.target.files));
  }

  const scanBtn = document.getElementById('ai-run-scan-btn');
  if (scanBtn) {
    scanBtn.addEventListener('click', runRealDiseasePrediction);
  }

  // Wire up drag-and-drop on the dropzone
  const dropzone = document.getElementById('ai-dropzone') || document.querySelector('.scanner-dropzone');
  if (dropzone) {
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.style.borderColor = 'var(--secondary)';
      dropzone.style.background  = 'var(--primary-light)';
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.style.borderColor = '';
      dropzone.style.background  = '';
    });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.style.borderColor = '';
      dropzone.style.background  = '';
      handleLeafFileUpload(e.dataTransfer.files);
    });
  }
}

function triggerSellYourHarvest(prefillData) {
  openModal('modal-add-produce');
  if (prefillData) {
    if (document.getElementById('prod-crop-name')) document.getElementById('prod-crop-name').value = prefillData.crop_name || 'Sharbati Wheat';
    if (document.getElementById('prod-category')) document.getElementById('prod-category').value = prefillData.category || 'Cereals & Grains';
    if (document.getElementById('prod-price')) document.getElementById('prod-price').value = prefillData.price || 2650;
    if (document.getElementById('prod-grade')) document.getElementById('prod-grade').value = prefillData.grade || 'Grade A';
    if (document.getElementById('prod-qty')) document.getElementById('prod-qty').value = 50;
  }
}

async function loadAdvisoryFromSensor() {
  // Syncs the advisory view with the latest IoT sensor readings
  try {
    const res = await fetch('/api/latest');
    const data = await res.json();
    if (data) {
      const cropEl = document.getElementById('advisory-suggested-crop');
      const waterEl = document.getElementById('advisory-watering-guide');
      const diseaseEl = document.getElementById('advisory-health-risk');

      if (cropEl) cropEl.textContent = data.crop || 'Wheat, Vegetables';
      if (waterEl) waterEl.innerHTML = data.recommendation || 'Conditions Normal';
      if (diseaseEl) diseaseEl.innerHTML = data.disease || 'Low Disease Risk';
    }
  } catch (e) {}
}

// ---------------- 11. BULK PURCHASE REQUESTS ----------------

function setupBulkRequestForm() {
  const form = document.getElementById('bulk-request-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      crop_name: document.getElementById('bulk-crop-name').value,
      required_quantity: document.getElementById('bulk-qty').value,
      unit: document.getElementById('bulk-unit').value,
      target_price_per_unit: document.getElementById('bulk-target-price').value,
      delivery_location: document.getElementById('bulk-location').value,
      needed_by_date: document.getElementById('bulk-date').value,
      additional_notes: document.getElementById('bulk-notes').value
    };

    try {
      const res = await fetch('/api/bulk-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        closeModal('modal-bulk-request');
        showToast('Bulk Demand Broadcasted to Farmers & FPOs!');
        form.reset();
      }
    } catch (err) {
      showToast('Error broadcasting request');
    }
  });
}

function openInquiryModal(productId, cropName) {
  openModal('modal-inquiry');
  document.getElementById('inquiry-crop-title').textContent = cropName;
  document.getElementById('inquiry-prod-id').value = productId;
}

// ---------------- 12. ADMIN DASHBOARD ----------------

async function loadAdminDashboard() {
  try {
    const res = await fetch('/api/admin/metrics');
    const data = await res.json();
    if (data.success) {
      AgriState.adminMetrics = data;
      const m = data.metrics;

      document.getElementById('admin-total-farmers').textContent = m.totalFarmers;
      document.getElementById('admin-total-buyers').textContent = m.totalBuyers;
      document.getElementById('admin-total-fpos').textContent = m.totalFpos;
      document.getElementById('admin-active-listings').textContent = m.activeListings;
      document.getElementById('admin-total-orders').textContent = m.totalOrders;
      document.getElementById('admin-gmv').textContent = `₹${m.platformGMV.toLocaleString()}`;

      // Users table
      const usersBody = document.getElementById('admin-users-table-body');
      if (usersBody) {
        usersBody.innerHTML = data.users.map(u => `
          <tr>
            <td><strong>${u.full_name || u.username}</strong></td>
            <td><span class="badge badge-primary">${u.role.toUpperCase()}</span></td>
            <td>${u.location || 'India'}</td>
            <td>${u.phone || 'N/A'}</td>
            <td>
              <span class="badge ${u.is_verified ? 'badge-verified' : 'badge-warning'}">
                ${u.is_verified ? '<i class="fas fa-check"></i> VERIFIED' : 'PENDING'}
              </span>
            </td>
            <td>
              <button class="btn-secondary" style="padding: 4px 8px; font-size: 11px;" onclick="toggleUserVerify(${u.id}, ${u.is_verified ? 0 : 1})">
                ${u.is_verified ? 'Revoke' : 'Verify'}
              </button>
            </td>
          </tr>
        `).join('');
      }
    }
  } catch (err) {
    console.error('Error fetching admin dashboard:', err);
  }
}

async function toggleUserVerify(userId, newStatus) {
  try {
    const res = await fetch('/api/admin/verify-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId, is_verified: newStatus })
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message);
      loadAdminDashboard();
    }
  } catch (e) {
    showToast('Failed to update verification');
  }
}

// ---------------- 13. MODAL HELPERS & TOASTS ----------------

function setupModals() {
  document.querySelectorAll('.modal-close-btn, .modal-cancel-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const modal = e.target.closest('.modal-overlay');
      if (modal) modal.classList.remove('active');
    });
  });

  // Close modal when clicking outside modal-container
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.classList.remove('active');
    });
  });
}

function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.add('active');
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('active');
}

function showToast(message) {
  let toast = document.getElementById('agri-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'agri-toast';
    toast.className = 'toast-msg';
    document.body.appendChild(toast);
  }
  toast.innerHTML = `<i class="fas fa-check-circle" style="color: var(--secondary);"></i> ${message}`;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3500);
}

