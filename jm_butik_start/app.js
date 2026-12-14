'use strict';

/* =====================================================
   JM MODA — GŁÓWNY SYSTEM SKLEPU
   Produkty: Supabase
   Koszyk: localStorage
   Zamówienia: Supabase Edge Function
   Dostawa: InPost
   E-maile: EmailJS
===================================================== */

const CONFIG = {
  table: 'producs',
  storageKey: 'jm-cart',
  orderEndpoint:
    'https://lzzniijivvnhlpbycyij.supabase.co/functions/v1/create-order',

  emailServiceId: 'service_7qw928n',
  emailTemplateId: 'template_krjbtr6',
  emailPublicKey: 'WRGpqpqnA4RqPKKEr'
};

let products = [];
let cart = [];
let activeCategory = 'Wszystkie';
let supabaseClient = null;
let isLoading = false;
let isSubmitting = false;

const $ = selector => document.querySelector(selector);

const money = value =>
  Number(value || 0).toLocaleString('pl-PL', {
    style: 'currency',
    currency: 'PLN'
  });

const esc = value =>
  String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);

function notify(message) {
  alert(message);
}

function getProduct(id) {
  return products.find(
    product => String(product.id) === String(id)
  );
}

function getStock(product) {
  return Math.max(0, Number(product?.stock ?? 0));
}

function getCartQuantity(productId) {
  return cart
    .filter(item => String(item.id) === String(productId))
    .reduce((sum, item) => sum + Number(item.qty || 0), 0);
}

/* =====================================================
   1. KOSZYK
===================================================== */

function loadCart() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(CONFIG.storageKey) || '[]'
    );

    cart = Array.isArray(saved)
      ? saved
          .filter(item =>
            item &&
            item.id != null &&
            item.key &&
            Number.isInteger(Number(item.qty)) &&
            Number(item.qty) > 0
          )
          .map(item => ({
            key: String(item.key),
            id: String(item.id),
            size: String(item.size || 'Uniwersalny'),
            qty: Number(item.qty)
          }))
      : [];

  } catch (error) {
    console.error('Błąd odczytu koszyka:', error);
    cart = [];
  }
}

function saveCart() {
  try {
    localStorage.setItem(
      CONFIG.storageKey,
      JSON.stringify(cart)
    );
  } catch (error) {
    console.error('Błąd zapisu koszyka:', error);
    notify('Nie udało się zapisać koszyka.');
  }

  renderCart();
}

function validateCart() {
  const cleaned = [];

  for (const item of cart) {
    const product = getProduct(item.id);

    if (!product) continue;

    const alreadyAdded = cleaned
      .filter(x => x.id === item.id)
      .reduce((sum, x) => sum + x.qty, 0);

    const available = Math.max(
      0,
      getStock(product) - alreadyAdded
    );

    const quantity = Math.min(item.qty, available);

    if (quantity > 0) {
      cleaned.push({
        ...item,
        qty: quantity
      });
    }
  }

  cart = cleaned;
}

/* =====================================================
   2. SUPABASE
===================================================== */

function connectSupabase() {
  const url = window.JM_SUPABASE_URL;
  const key = window.JM_SUPABASE_PUBLISHABLE_KEY;

  if (!window.supabase) {
    throw new Error('Nie załadowano biblioteki Supabase.');
  }

  if (!url || !key) {
    throw new Error('Brakuje konfiguracji Supabase.');
  }

  supabaseClient = window.supabase.createClient(url, key);

  return supabaseClient;
}

/* =====================================================
   3. PRODUKTY
===================================================== */

function mapProduct(product) {
  let sizes = product.sizes;

  if (typeof sizes === 'string') {
    try {
      sizes = JSON.parse(sizes);
    } catch {
      sizes = sizes.split(',').map(size => size.trim());
    }
  }

  if (!Array.isArray(sizes)) {
    sizes = ['Uniwersalny'];
  }

  sizes = sizes.filter(Boolean);

  return {
    id: String(product.id),
    name: String(product.name || 'Produkt'),
    category: String(product.category || 'Dodatki'),
    price: Number(product.price || 0),
    image: String(product.image_url || ''),
    desc: String(product.description || ''),
    stock: Math.max(0, Number(product.stock ?? 0)),
    sizes: sizes.length ? sizes : ['Uniwersalny'],
    tag: String(product.tag || '')
  };
}

async function loadProducts() {
  if (isLoading) return;

  isLoading = true;

  const container = $('#products');

  if (container) {
    container.innerHTML = '<p>Ładowanie produktów...</p>';
  }

  try {
    const client = supabaseClient || connectSupabase();

    const { data, error } = await client
      .from(CONFIG.table)
      .select(
        'id,name,description,price,image_url,category,stock,sizes'
      )
      .order('name', { ascending: true });

    if (error) throw error;

    products = (data || []).map(mapProduct);

    validateCart();
    saveCart();

    window.JM_PRODUCTS_SOURCE = 'supabase';

    renderFilters();
    renderProducts();
    renderCart();

  } catch (error) {
    console.error('Błąd pobierania produktów:', error);

    products = [];
    window.JM_PRODUCTS_SOURCE = 'error';

    if (container) {
      container.innerHTML =
        '<p>Nie udało się pobrać produktów. Spróbuj ponownie później.</p>';
    }

    renderCart();

  } finally {
    isLoading = false;
  }
}

/* =====================================================
   4. KATEGORIE
===================================================== */

function renderFilters() {
  const filters = $('#filters');

  if (!filters) return;

  const categories = [
    'Wszystkie',
    ...new Set(products.map(product => product.category))
  ];

  filters.innerHTML = categories.map(category => `
    <button
      class="filter ${category === activeCategory ? 'active' : ''}"
      data-filter="${esc(category)}"
      type="button"
    >
      ${esc(category)}
    </button>
  `).join('');
}

/* =====================================================
   5. WYŚWIETLANIE PRODUKTÓW
===================================================== */

function renderProducts() {
  const container = $('#products');

  if (!container) return;

  const search = ($('#search')?.value || '')
    .trim()
    .toLowerCase();

  const shown = products.filter(product => {
    const matchesCategory =
      activeCategory === 'Wszystkie' ||
      product.category === activeCategory;

    const matchesSearch =
      product.name.toLowerCase().includes(search) ||
      product.category.toLowerCase().includes(search) ||
      product.desc.toLowerCase().includes(search);

    return matchesCategory && matchesSearch;
  });

  if (!shown.length) {
    container.innerHTML = `
      <p class="empty">
        ${products.length
          ? 'Nie znaleziono produktów.'
          : 'Aktualnie brak dostępnych produktów.'}
      </p>
    `;
    return;
  }

  container.innerHTML = shown.map(product => {
    const soldOut = getStock(product) <= 0;

    return `
      <article class="product-card">
        <div
          class="product-image"
          data-detail="${esc(product.id)}"
        >
          <img
            src="${esc(product.image)}"
            alt="${esc(product.name)}"
            loading="lazy"
          >

          ${product.tag
            ? `<span class="tag">${esc(product.tag)}</span>`
            : ''}

          ${soldOut
            ? '<span class="tag">Wyprzedany</span>'
            : ''}

          <button
            class="quick-add"
            data-add="${esc(product.id)}"
            type="button"
            ${soldOut ? 'disabled' : ''}
          >
            ${soldOut ? 'Wyprzedany' : 'Dodaj do koszyka +'}
          </button>
        </div>

        <div class="product-info">
          <h3>${esc(product.name)}</h3>
          <p>${money(product.price)}</p>
        </div>
      </article>
    `;
  }).join('');
}

/* =====================================================
   6. DODAWANIE DO KOSZYKA
===================================================== */

function addToCart(id, size) {
  const product = getProduct(id);

  if (!product) {
    notify('Nie znaleziono produktu.');
    return false;
  }

  if (getCartQuantity(id) >= getStock(product)) {
    notify('Nie ma już większej liczby sztuk tego produktu.');
    return false;
  }

  const chosenSize =
    size || product.sizes[0] || 'Uniwersalny';

  if (!product.sizes.includes(chosenSize)) {
    notify('Wybrany rozmiar jest niedostępny.');
    return false;
  }

  const key = `${id}-${chosenSize}`;
  const existing = cart.find(item => item.key === key);

  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      key,
      id: String(id),
      size: chosenSize,
      qty: 1
    });
  }

  saveCart();
  openCart();

  return true;
}

/* =====================================================
   7. ZMIANA ILOŚCI
===================================================== */

function changeQuantity(key, delta) {
  const item = cart.find(x => x.key === key);

  if (!item) return;

  if (delta > 0) {
    const product = getProduct(item.id);

    if (!product) return;

    if (getCartQuantity(item.id) >= getStock(product)) {
      notify('Osiągnięto maksymalną dostępną ilość.');
      return;
    }
  }

  item.qty += delta;

  if (item.qty <= 0) {
    cart = cart.filter(x => x.key !== key);
  }

  saveCart();
}

function removeFromCart(key) {
  cart = cart.filter(item => item.key !== key);
  saveCart();
}

/* =====================================================
   8. WYŚWIETLANIE KOSZYKA
===================================================== */

function renderCart() {
  const container = $('#cartItems');
  const count = $('#cartCount');
  const totalElement = $('#cartTotal');
  const checkoutButton = $('#checkoutButton');

  if (!container) return;

  const totalQuantity = cart.reduce(
    (sum, item) => sum + item.qty,
    0
  );

  if (count) count.textContent = totalQuantity;

  if (!cart.length) {
    container.innerHTML =
      '<p class="empty">Twój koszyk jest pusty.</p>';

    if (totalElement) totalElement.textContent = money(0);
    if (checkoutButton) checkoutButton.disabled = true;

    return;
  }

  let total = 0;

  container.innerHTML = cart.map(item => {
    const product = getProduct(item.id);

    if (!product) return '';

    total += product.price * item.qty;

    const maxReached =
      getCartQuantity(item.id) >= getStock(product);

    return `
      <div class="cart-line">
        <img
          src="${esc(product.image)}"
          alt="${esc(product.name)}"
        >

        <div>
          <h4>${esc(product.name)}</h4>

          <p>
            ${money(product.price)} · ${esc(item.size)}
          </p>

          <div class="qty">
            <button
              type="button"
              data-qty="${esc(item.key)}"
              data-delta="-1"
              aria-label="Zmniejsz ilość"
            >−</button>

            <span>${item.qty}</span>

            <button
              type="button"
              data-qty="${esc(item.key)}"
              data-delta="1"
              aria-label="Zwiększ ilość"
              ${maxReached ? 'disabled' : ''}
            >+</button>
          </div>
        </div>

        <button
          class="remove"
          type="button"
          data-remove="${esc(item.key)}"
        >
          Usuń
        </button>
      </div>
    `;
  }).join('');

  if (totalElement) {
    totalElement.textContent = money(total);
  }

  if (checkoutButton) {
    checkoutButton.disabled = !cart.length;
  }
}

/* =====================================================
   9. SZCZEGÓŁY PRODUKTU
===================================================== */

function showDetail(id) {
  const product = getProduct(id);

  if (!product) return;

  const dialog = $('#productDialog');
  const container = $('#productDetail');

  if (!dialog || !container) return;

  const available = getStock(product);

  container.innerHTML = `
    <div class="detail-layout">
      <img
        src="${esc(product.image)}"
        alt="${esc(product.name)}"
      >

      <div>
        <p class="eyebrow">${esc(product.category)}</p>

        <h2>${esc(product.name)}</h2>

        <p>${esc(product.desc)}</p>

        <div class="detail-price">
          ${money(product.price)}
        </div>

        <p>
          Dostępność:
          ${available > 0 ? `${available} szt.` : 'Wyprzedany'}
        </p>

        <label for="sizeSelect">
          Wybierz rozmiar
        </label>

        <select class="size-select" id="sizeSelect">
          ${product.sizes.map(size => `
            <option value="${esc(size)}">
              ${esc(size)}
            </option>
          `).join('')}
        </select>

        <button
          class="primary full"
          id="detailAdd"
          type="button"
          ${available <= 0 ? 'disabled' : ''}
        >
          ${available > 0 ? 'Dodaj do koszyka' : 'Wyprzedany'}
        </button>
      </div>
    </div>
  `;

  dialog.showModal();

  $('#detailAdd')?.addEventListener('click', () => {
    const size = $('#sizeSelect')?.value;

    if (addToCart(id, size)) {
      dialog.close();
    }
  }, { once: true });
}

/* =====================================================
   10. OTWIERANIE I ZAMYKANIE KOSZYKA
===================================================== */

function openCart() {
  $('#cartDrawer')?.classList.add('open');
  $('#overlay')?.classList.add('show');
}

function closeCart() {
  $('#cartDrawer')?.classList.remove('open');
  $('#overlay')?.classList.remove('show');
}

/* =====================================================
   11. WALIDACJA ZAMÓWIENIA
===================================================== */

function validateOrder() {
  if (!cart.length) {
    throw new Error('Twój koszyk jest pusty.');
  }

  const delivery = $('#delivery')?.value;

  if (!delivery) {
    throw new Error('Wybierz sposób dostawy.');
  }

  if (
    delivery === 'inpost_locker' &&
    !document.querySelector('[name="pickupPointId"]')?.value
  ) {
    throw new Error('Wybierz paczkomat InPost przed złożeniem zamówienia.');
  }

  const quantities = new Map();

  for (const item of cart) {
    const product = getProduct(item.id);

    if (!product) {
      throw new Error('Jeden z produktów nie jest już dostępny.');
    }

    if (!product.sizes.includes(item.size)) {
      throw new Error('Wybrany rozmiar nie jest dostępny.');
    }

    quantities.set(
      item.id,
      (quantities.get(item.id) || 0) + item.qty
    );
  }

  for (const [id, quantity] of quantities) {
    const product = getProduct(id);

    if (quantity > getStock(product)) {
      throw new Error(
        `Niewystarczająca ilość produktu: ${product.name}`
      );
    }
  }
}

/* =====================================================
   12. EMAILJS — POTWIERDZENIE ZAMÓWIENIA
===================================================== */

async function sendOrderConfirmation(form, items, total, orderId) {
  if (!window.emailjs || typeof window.emailjs.send !== 'function') {
    throw new Error('Biblioteka EmailJS nie została załadowana.');
  }

  const customerName = [form.firstName, form.lastName]
    .filter(Boolean)
    .join(' ');

  const deliveryMethod = form.delivery === 'inpost_locker'
    ? 'Paczkomat InPost'
    : 'Kurier InPost';

  const deliveryAddress = [
    form.address,
    form.postalCode,
    form.city
  ].filter(Boolean).join(', ');

  const pickupPoint = form.delivery === 'inpost_locker'
    ? [form.pickupPointName, form.pickupPointAddress]
        .filter(Boolean)
        .join(' — ')
    : 'Nie dotyczy';

  const orderItems = items.map(item =>
    `${item.name} | Rozmiar: ${item.size} | Ilość: ${item.quantity} | ${money(item.price * item.quantity)}`
  ).join('\n');

  const templateParams = {
    to_email: form.email,
    order_id: orderId || 'Nie podano',
    customer_name: customerName,
    customer_email: form.email,
    customer_phone: form.phone,
    delivery_method: deliveryMethod,
    delivery_address: deliveryAddress,
    pickup_point: pickupPoint,
    order_items: orderItems,
    total: money(total),
    notes: form.notes || 'Brak',

    name: customerName,
    email: form.email,
    phone: form.phone,
    items: orderItems,
    message: form.notes || 'Brak'
  };

  return window.emailjs.send(
    CONFIG.emailServiceId,
    CONFIG.emailTemplateId,
    templateParams
  );
}

/* =====================================================
   13. SKŁADANIE ZAMÓWIENIA
===================================================== */

async function submitOrder(event) {
  event.preventDefault();

  if (isSubmitting) return;

  const formElement = event.target;
  const button = event.submitter ||
    formElement.querySelector('[type="submit"]');

  if (!button) return;

  isSubmitting = true;

  const oldText = button.textContent;

  button.disabled = true;
  button.textContent = 'Wysyłanie zamówienia...';

  try {
    validateOrder();

    if (!formElement.reportValidity()) {
      return;
    }

    const form = Object.fromEntries(
      new FormData(formElement).entries()
    );

    const items = cart.map(item => {
      const product = getProduct(item.id);

      return {
        id: String(product.id),
        name: product.name,
        price: Number(product.price),
        size: item.size,
        quantity: item.qty
      };
    });

    const total = items.reduce(
      (sum, item) =>
        sum + item.price * item.quantity,
      0
    );

    const response = await fetch(CONFIG.orderEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ...form,
        items,
        total
      })
    });

    let result;

    try {
      result = await response.json();
    } catch {
      throw new Error('Serwer zwrócił nieprawidłową odpowiedź.');
    }

    if (!response.ok || !result.success) {
      throw new Error(
        result.error || 'Nie udało się złożyć zamówienia.'
      );
    }

    const orderId = result.order?.id;

    // Najpierw zapis w Supabase, potem wysyłka e-mail.
    // Błąd EmailJS nie anuluje zapisanego zamówienia.
    let emailSent = false;

    try {
      await sendOrderConfirmation(form, items, total, orderId);
      emailSent = true;
    } catch (emailError) {
      console.error(
        'Zamówienie zapisano, ale nie udało się wysłać e-maila:',
        emailError
      );
    }

    $('#successText').textContent = emailSent
      ? `Zamówienie nr ${orderId || ''} zostało zapisane. Potwierdzenie wysłaliśmy na adres ${form.email}.`
      : `Zamówienie nr ${orderId || ''} zostało zapisane, ale nie udało się wysłać potwierdzenia e-mail.`;

    $('#checkoutDialog')?.close();
    $('#successDialog')?.showModal();

    cart = [];
    saveCart();

    formElement.reset();
    clearPickupPoint();
    updateDeliverySection();

  } catch (error) {
    console.error('Błąd zamówienia:', error);

    notify(
      'Nie udało się złożyć zamówienia: ' +
      error.message
    );

  } finally {
    isSubmitting = false;
    button.disabled = false;
    button.textContent = oldText;
  }
}

/* =====================================================
   14. INPOST — WYBÓR PACZKOMATU
===================================================== */

function clearPickupPoint() {
  const fields = [
    'pickupPointId',
    'pickupPointName',
    'pickupPointAddress',
    'pickupPointLat',
    'pickupPointLng'
  ];

  fields.forEach(name => {
    const field = document.querySelector(
      `[name="${name}"]`
    );

    if (field) field.value = '';
  });

  const selected = $('#selectedPickupPoint');

  if (selected) {
    selected.textContent = 'Nie wybrano jeszcze paczkomatu.';
  }
}

function handleInpostPointSelection(eventOrPoint) {
  const point = eventOrPoint?.detail || eventOrPoint;

  if (!point) return;

  const address = point.address || {};
  const details = point.address_details || {};

  const addressText = [
    address.line1,
    address.line2
  ].filter(Boolean).join(', ') ||
  [
    details.street,
    details.building_number,
    details.post_code,
    details.city
  ].filter(Boolean).join(', ');

  const values = {
    pickupPointId: point.name || point.id || '',
    pickupPointName: point.name || '',
    pickupPointAddress: addressText,
    pickupPointLat: point.location?.latitude ?? '',
    pickupPointLng: point.location?.longitude ?? ''
  };

  Object.entries(values).forEach(([name, value]) => {
    const field = document.querySelector(
      `[name="${name}"]`
    );

    if (field) field.value = value;
  });

  const selected = $('#selectedPickupPoint');

  if (selected) {
    selected.textContent =
      `Wybrany paczkomat: ${point.name || point.id} — ${addressText}`;
  }
}

/* Geowidget wywołuje tę funkcję przez onpoint. */
window.handleInpostPointSelection =
  handleInpostPointSelection;

/* =====================================================
   15. OBSŁUGA DOSTAWY
===================================================== */

function updateDeliverySection() {
  const deliverySelect = $('#delivery');
  const lockerSection = $('#lockerSection');

  if (!deliverySelect || !lockerSection) return;

  const isLocker =
    deliverySelect.value === 'inpost_locker';

  lockerSection.hidden = !isLocker;

  if (!isLocker) {
    clearPickupPoint();
  }
}

/* =====================================================
   16. OBSŁUGA ZDARZEŃ
===================================================== */

function initializeEvents() {
  $('#products')?.addEventListener('click', event => {
    const add = event.target.closest('[data-add]');
    const detail = event.target.closest('[data-detail]');

    if (add) {
      event.stopPropagation();
      addToCart(add.dataset.add);
      return;
    }

    if (detail) {
      showDetail(detail.dataset.detail);
    }
  });

  $('#filters')?.addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');

    if (!button) return;

    activeCategory = button.dataset.filter;

    renderFilters();
    renderProducts();
  });

  document.querySelectorAll('.nav [data-filter]')
    .forEach(link => {
      link.addEventListener('click', () => {
        activeCategory = link.dataset.filter;
        renderFilters();
        renderProducts();
      });
    });

  $('#search')?.addEventListener('input', renderProducts);

  $('#cartItems')?.addEventListener('click', event => {
    const quantityButton = event.target.closest('[data-qty]');
    const removeButton = event.target.closest('[data-remove]');

    if (quantityButton) {
      changeQuantity(
        quantityButton.dataset.qty,
        Number(quantityButton.dataset.delta)
      );
    }

    if (removeButton) {
      removeFromCart(removeButton.dataset.remove);
    }
  });

  $('#openCart')?.addEventListener('click', openCart);
  $('#closeCart')?.addEventListener('click', closeCart);
  $('#overlay')?.addEventListener('click', closeCart);

  $('#closeProduct')?.addEventListener('click', () => {
    $('#productDialog')?.close();
  });

  $('#closeCheckout')?.addEventListener('click', () => {
    $('#checkoutDialog')?.close();
  });

  $('#checkoutButton')?.addEventListener('click', () => {
    if (!cart.length) {
      notify('Twój koszyk jest pusty.');
      return;
    }

    closeCart();
    updateDeliverySection();
    $('#checkoutDialog')?.showModal();
  });

  $('#checkoutForm')?.addEventListener(
    'submit',
    submitOrder
  );

  $('#delivery')?.addEventListener(
    'change',
    updateDeliverySection
  );

  $('#finishOrder')?.addEventListener('click', () => {
    $('#successDialog')?.close();
  });

  $('#mobileMenu')?.addEventListener('click', () => {
    $('#nav')?.classList.toggle('open');
  });

  document.querySelectorAll('[data-category-link]')
    .forEach(tile => {
      tile.addEventListener('click', () => {
        activeCategory = tile.dataset.categoryLink;
        renderFilters();
        renderProducts();
      });
    });
}

/* =====================================================
   16A. ZGODY COOKIES — JM MODA
===================================================== */

function initializeCookieConsent() {
  const banner = document.getElementById('jmCookieBanner');
  if (!banner) return;

  const settings = document.getElementById('jmCookieSettings');
  const analytics = document.getElementById('jmCookieAnalytics');
  const marketing = document.getElementById('jmCookieMarketing');
  const storageKey = 'jm-cookie-consent-v1';

  const hideBanner = () => {
    banner.hidden = true;
    if (settings) settings.hidden = true;
  };

  const saveConsent = (analyticsAllowed, marketingAllowed) => {
    const consent = {
      necessary: true,
      analytics: Boolean(analyticsAllowed),
      marketing: Boolean(marketingAllowed),
      updatedAt: new Date().toISOString()
    };

    try {
      localStorage.setItem(storageKey, JSON.stringify(consent));
    } catch (error) {
      console.error('Nie udało się zapisać ustawień cookies:', error);
    }

    window.JM_COOKIE_CONSENT = consent;
    window.dispatchEvent(new CustomEvent('jm-cookie-consent-updated', {
      detail: consent
    }));

    hideBanner();
  };

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');

    if (saved && saved.necessary === true &&
        typeof saved.analytics === 'boolean' &&
        typeof saved.marketing === 'boolean') {
      window.JM_COOKIE_CONSENT = saved;
      hideBanner();
    } else {
      banner.hidden = false;
    }
  } catch (error) {
    console.warn('Nie udało się odczytać zgód cookies:', error);
    banner.hidden = false;
  }

  document.getElementById('jmCookieAccept')?.addEventListener('click', () => {
    saveConsent(true, true);
  });

  document.getElementById('jmCookieReject')?.addEventListener('click', () => {
    saveConsent(false, false);
  });

  document.getElementById('jmCookiePreferences')?.addEventListener('click', () => {
    if (settings) settings.hidden = !settings.hidden;
  });

  document.getElementById('jmCookieSave')?.addEventListener('click', () => {
    saveConsent(Boolean(analytics?.checked), Boolean(marketing?.checked));
  });
}

/* =====================================================
   17. URUCHOMIENIE SKLEPU
===================================================== */

async function initializeStore() {
     initializeCookieConsent();
  loadCart();
  initializeEvents();

  if ($('#year')) {
    $('#year').textContent = new Date().getFullYear();
  }

  updateDeliverySection();
  renderCart();

  await loadProducts();
}

if (document.readyState === 'loading') {
  document.addEventListener(
    'DOMContentLoaded',
    initializeStore
  );
} else {
  initializeStore();
}
