
const $ = selector => document.querySelector(selector);

const money = value => Number(value || 0).toLocaleString('pl-PL', {
  style: 'currency',
  currency: 'PLN'
});

const stamp = () => new Date().toLocaleString('pl-PL');

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[char]));

const client = window.supabase.createClient(
  window.JM_SUPABASE_URL,
  window.JM_SUPABASE_PUBLISHABLE_KEY
);

let products = [];
let orders = [];
let history = [];

try {
  history = JSON.parse(localStorage.getItem('jm_history') || '[]');
  if (!Array.isArray(history)) history = [];
} catch {
  history = [];
}

const STATUSES = [
  'Nowe',
  'W realizacji',
  'Wysłane',
  'Zakończone',
  'Anulowane'
];

function saveLocal() {
  localStorage.setItem('jm_history', JSON.stringify(history));
}

function log(action, detail) {
  history.unshift({
    action,
    detail,
    date: stamp()
  });

  history = history.slice(0, 300);
  saveLocal();
}

function showLogin(message = '') {
  $('#loginGate').hidden = false;
  $('#adminApp').hidden = true;
  $('#loginMessage').textContent = message;
  $('#adminState').textContent = 'WYMAGANE LOGOWANIE';
}

function showAdmin() {
  $('#loginGate').hidden = true;
  $('#adminApp').hidden = false;
  $('#adminState').textContent = 'POŁĄCZONO Z BAZĄ';
  render();
}

/* USUWANIE STAREGO KOMUNIKATU DEMO */

document.querySelectorAll('.hint').forEach(element => {
  if (element.textContent.includes('lokalny panel demonstracyjny')) {
    element.remove();
  }
});

/* MAGAZYN ROZMIARÓW */

function parseProductSizes(value) {
  const raw = String(value || '').trim();

  if (!raw) return ['Uniwersalny'];

  const parts = raw.includes(',')
    ? raw.split(',')
    : raw.split(/\s+/);

  const unique = [...new Set(
    parts.map(item => item.trim()).filter(Boolean)
  )];

  return unique.length ? unique : ['Uniwersalny'];
}

function normalizeSizeStock(value) {
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  return value;
}

function renderSizeStockFields(sizes, stock = null) {
  const container = $('#sizeStockFields');

  if (!container) return;

  const current = normalizeSizeStock(stock);

  container.innerHTML = `
    <div class="twocol">
      ${sizes.map(size => {
        const value = current &&
          Object.prototype.hasOwnProperty.call(current, size)
            ? Number(current[size])
            : '';

        return `
          <label>
            Rozmiar ${esc(size)} — ilość sztuk

            <input
              type="number"
              min="0"
              step="1"
              inputmode="numeric"
              class="size-stock-input"
              data-size="${esc(size)}"
              value="${value === '' ? '' : esc(value)}"
              placeholder="np. 2"
            >
          </label>
        `;
      }).join('')}
    </div>

    <p class="muted size-stock-help">
      Wpisz stan każdego rozmiaru. Suma zostanie zapisana jako łączny stan produktu.
    </p>
  `;
}

function readSizeStockFields() {
  const inputs = [
    ...document.querySelectorAll('.size-stock-input')
  ];

  const entries = [];
  let anyFilled = false;

  for (const input of inputs) {
    const raw = input.value.trim();

    if (raw !== '') {
      anyFilled = true;
    }

    if (raw === '') {
      entries.push({
        size: input.dataset.size,
        value: null
      });

      continue;
    }

    const value = Number(raw);

    if (!Number.isInteger(value) || value < 0) {
      throw new Error(
        `Podaj prawidłową, nieujemną liczbę sztuk dla rozmiaru ${input.dataset.size}.`
      );
    }

    entries.push({
      size: input.dataset.size,
      value
    });
  }

  return {
    entries,
    anyFilled
  };
}

/* PRODUKTY */

async function loadProducts() {
  const { data, error } = await client
    .from('producs')
    .select('id,name,description,price,image_url,category,stock,sizes,size_stock')
    .order('id', { ascending: false });

  if (error) {
    console.error('Błąd produktów:', error);

    alert(
      'Nie udało się pobrać produktów: ' +
      error.message
    );

    return;
  }

  products = data || [];
  render();
}

/* ZAMÓWIENIA */

function normalizeItems(items) {
  if (typeof items === 'string') {
    try {
      items = JSON.parse(items);
    } catch {
      return [];
    }
  }

  return Array.isArray(items) ? items : [];
}

function normalizeOrder(row) {
  return {
    ...row,
    items: normalizeItems(row.items),

    customer: [
      row.first_name,
      row.last_name
    ].filter(Boolean).join(' ') || row.email || 'Klient',

    status: row.status || 'Nowe',

    date: row.created_at
      ? new Date(row.created_at).toLocaleString('pl-PL')
      : '—'
  };
}

async function loadOrders() {
  const { data, error } = await client
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Błąd zamówień:', error);

    orders = [];
    render();

    $('#adminState').textContent = 'BŁĄD ZAMÓWIEŃ';

    alert(
      'Nie udało się pobrać zamówień.\n' +
      error.message
    );

    return;
  }

  orders = (data || []).map(normalizeOrder);
  render();
}

/* NAWIGACJA */

function tab(name) {
  document.querySelectorAll('.tab').forEach(element => {
    element.classList.toggle(
      'shown',
      element.id === name
    );
  });

  document.querySelectorAll('.nav').forEach(element => {
    element.classList.toggle(
      'active',
      element.dataset.tab === name
    );
  });

  render();
}

document.querySelectorAll('[data-tab]').forEach(button => {
  button.onclick = () => tab(button.dataset.tab);
});

document.querySelectorAll('[data-go]').forEach(button => {
  button.onclick = () => tab(button.dataset.go);
});

/* PRODUKTY W ZAMÓWIENIU */

function renderOrderItems(items) {
  if (!items.length) {
    return '<span>Brak szczegółów produktów</span>';
  }

  return items.map(item => {
    const name = item.name || item.product_name || 'Produkt';
    const size = item.size || 'Nie podano';
    const quantity = Number(item.quantity || item.qty || 1);
    const price = Number(item.price || 0);

    return `
      <div class="order-item">
        <b>${esc(name)}</b>

        <small>
          Rozmiar: ${esc(size)}
          · Ilość: ${quantity}
          · Cena: ${money(price)}
        </small>
      </div>
    `;
  }).join('');
}

/* DANE DOSTAWY */

function renderDelivery(order) {
  const deliveryNames = {
    inpost_locker: 'Paczkomat InPost',
    inpost_courier: 'Kurier InPost'
  };

  const delivery = deliveryNames[order.delivery] ||
    order.delivery_provider ||
    order.delivery ||
    'Nie podano';

  const address = [
    order.address,
    order.postal_code,
    order.city
  ].filter(Boolean).join(', ');

  const pickup = [
    order.pickup_point_name,
    order.pickup_point_address,
    order.pickup_point_id
  ].filter(Boolean).join(' · ');

  return `
    <div><b>${esc(delivery)}</b></div>

    <div>${esc(address || 'Brak adresu')}</div>

    ${pickup
      ? `<div><small>Punkt odbioru: ${esc(pickup)}</small></div>`
      : ''
    }

    ${order.notes
      ? `<div><small>Uwagi: ${esc(order.notes)}</small></div>`
      : ''
    }
  `;
}

/* TABELA ZAMÓWIEŃ */

function table(list, editable = false) {
  if (!list.length) {
    return '<div class="empty">Brak zamówień.</div>';
  }

  return `
    <table>
      <thead>
        <tr>
          <th>NUMER</th>
          <th>KLIENT</th>
          <th>DATA</th>
          <th>KWOTA</th>
          <th>STATUS</th>

          ${editable
            ? '<th>SZCZEGÓŁY</th><th>ZMIANA STATUSU</th>'
            : ''
          }
        </tr>
      </thead>

      <tbody>
        ${list.map(order => `
          <tr>
            <td>#${esc(order.id)}</td>

            <td>
              <b>${esc(order.customer)}</b>
              <br>
              <small>${esc(order.email || '')}</small>
              <br>
              <small>${esc(order.phone || '')}</small>
            </td>

            <td>${esc(order.date)}</td>

            <td>${money(order.total)}</td>

            <td>
              <span class="pill">${esc(order.status)}</span>
            </td>

            ${editable ? `
              <td>
                <div>${renderOrderItems(order.items)}</div>
                <hr>
                <div>${renderDelivery(order)}</div>
              </td>

              <td>
                <select
                  onchange="statusOrder('${esc(order.id)}', this.value)"
                  data-order-status="${esc(order.id)}"
                >
                  ${STATUSES.map(status => `
                    <option
                      value="${esc(status)}"
                      ${order.status === status ? 'selected' : ''}
                    >
                      ${esc(status)}
                    </option>
                  `).join('')}
                </select>
              </td>
            ` : ''}
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

/* GŁÓWNE WYŚWIETLANIE */

function render() {
  if (!$('#adminApp') || $('#adminApp').hidden) return;

  $('#statProducts').textContent = products.length;

  $('#statNew').textContent = orders.filter(
    order => order.status === 'Nowe'
  ).length;

  $('#statValue').textContent = money(
    orders.reduce((sum, order) => {
      return sum + Number(order.total || 0);
    }, 0)
  );

  $('#recentOrders').innerHTML = table(
    orders.slice(0, 5)
  );

  $('#productList').innerHTML = products.length
    ? products.map(product => `
        <div class="productrow">
          <img
            src="${esc(product.image_url || '')}"
            onerror="this.style.visibility='hidden'"
          >

          <div class="grow">
            <b>${esc(product.name)}</b>

            <small>
              ${esc(product.category)}
              · ${esc(product.sizes || 'Uniwersalny')}
              · Stan: ${Number(product.stock || 0)}

              ${normalizeSizeStock(product.size_stock)
                ? ' · ' + Object.entries(
                    normalizeSizeStock(product.size_stock)
                  ).map(([size, qty]) =>
                    `${esc(size)}: ${Number(qty)}`
                  ).join(' | ')
                : ' · stary wspólny magazyn'
              }
            </small>
          </div>

          <strong>${money(product.price)}</strong>

          <div class="rowactions">
            <button onclick="editProduct('${esc(product.id)}')">
              Edytuj
            </button>

            <button onclick="deleteProduct('${esc(product.id)}')">
              Usuń
            </button>
          </div>
        </div>
      `).join('')
    : '<div class="empty">Nie ma jeszcze produktów.</div>';

  const filter = $('#orderFilter').value || 'all';

  $('#orderList').innerHTML = table(
    orders.filter(order =>
      filter === 'all' || order.status === filter
    ),
    true
  );

  $('#historyList').innerHTML = history.length
    ? history.map(entry => `
        <div class="productrow">
          <div class="grow">
            <b>${esc(entry.action)}</b>
            <small>${esc(entry.detail)}</small>
          </div>

          <small>${esc(entry.date)}</small>
        </div>
      `).join('')
    : '<div class="empty">Historia jest pusta.</div>';
}

/* LOGOWANIE */

$('#loginForm').onsubmit = async event => {
  event.preventDefault();

  const form = event.currentTarget;

  const { error } = await client.auth.signInWithPassword({
    email: form.elements.email.value,
    password: form.elements.password.value
  });

  if (error) {
    $('#loginMessage').textContent =
      'Nie udało się zalogować. Sprawdź e-mail i hasło.';

    return;
  }

  form.reset();
  showAdmin();

  await Promise.all([
    loadProducts(),
    loadOrders()
  ]);
};

$('#logoutButton').onclick = async () => {
  const { error } = await client.auth.signOut();

  if (error) {
    alert('Nie udało się wylogować: ' + error.message);
    return;
  }

  showLogin();
};

client.auth.onAuthStateChange((_event, session) => {
  if (session) {
    showAdmin();

    Promise.all([
      loadProducts(),
      loadOrders()
    ]);
  } else {
    showLogin();
  }
});

/* WYSZUKIWANIE I FILTRY */

$('#productSearch').oninput = event => {
  const query = event.target.value.toLowerCase();

  document.querySelectorAll('#productList .productrow').forEach(row => {
    row.style.display = row.textContent.toLowerCase().includes(query)
      ? 'flex'
      : 'none';
  });
};

$('#orderFilter').onchange = render;

/* ZMIANA STATUSU W SUPABASE */

window.statusOrder = async (id, status) => {
  if (!STATUSES.includes(status)) {
    alert('Nieprawidłowy status.');
    await loadOrders();
    return;
  }

  const order = orders.find(
    item => String(item.id) === String(id)
  );

  if (!order) {
    alert('Nie znaleziono zamówienia.');
    return;
  }

  const previousStatus = order.status;

  const { error } = await client
    .from('orders')
    .update({ status })
    .eq('id', id);

  if (error) {
    console.error('Błąd aktualizacji statusu:', error);

    alert(
      'Nie udało się zmienić statusu w bazie.\n' +
      error.message
    );

    await loadOrders();
    return;
  }

  order.status = status;

  log(
    'Zmieniono status zamówienia',
    '#' + id + ': ' + previousStatus + ' → ' + status
  );

  render();
};

/* FORMULARZ PRODUKTU */

$('#productForm').elements.sizes.addEventListener('input', event => {
  const previous = {};

  document.querySelectorAll('.size-stock-input').forEach(input => {
    if (input.value.trim() !== '') {
      previous[input.dataset.size] = Number(input.value);
    }
  });

  const sizes = parseProductSizes(event.target.value);

  renderSizeStockFields(sizes, previous);
});

$('#newProduct').onclick = () => openProduct();

function openProduct(product = {}) {
  const form = $('#productForm');

  form.reset();

  form.elements.id.value = product.id || '';
  form.elements.name.value = product.name || '';
  form.elements.price.value = product.price ?? '';
  form.elements.category.value = product.category || 'Sukienki';
  form.elements.sizes.value = product.sizes || 'Uniwersalny';
  form.elements.description.value = product.description || '';
  form.elements.stock.value = product.stock ?? 0;

  const sizes = parseProductSizes(form.elements.sizes.value);

  renderSizeStockFields(
    sizes,
    product.size_stock
  );

  const help = $('#sizeStockFields .size-stock-help');

  if (help && product.id && !normalizeSizeStock(product.size_stock)) {
    help.textContent =
      `Ten produkt korzysta ze starego wspólnego stanu (${Number(product.stock || 0)} szt.). ` +
      'Aby włączyć magazyn rozmiarów, wpisz rzeczywistą ilość dla KAŻDEGO rozmiaru. ' +
      'Jeśli pozostawisz wszystkie pola puste, stary stan zostanie zachowany.';
  }

  $('#modalTitle').textContent = product.id
    ? 'Edytuj produkt'
    : 'Dodaj produkt';

  $('#productModal').showModal();
}

window.editProduct = id => {
  const product = products.find(
    item => String(item.id) === String(id)
  );

  if (!product) {
    alert('Nie znaleziono produktu.');
    return;
  }

  openProduct(product);
};

/* USUWANIE PRODUKTU */

window.deleteProduct = async id => {
  const product = products.find(
    item => String(item.id) === String(id)
  );

  if (!product) return;

  if (!confirm('Czy na pewno usunąć produkt: ' + product.name + '?')) {
    return;
  }

  const { error } = await client
    .from('producs')
    .delete()
    .eq('id', id);

  if (error) {
    alert('Nie udało się usunąć produktu: ' + error.message);
    return;
  }

  log('Usunięto produkt', product.name);

  await loadProducts();
};

/* ZDJĘCIA — SUPABASE STORAGE */

async function uploadImage(file) {
  if (!file) {
    throw new Error('Nie wybrano zdjęcia.');
  }

  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error('Dozwolone formaty: JPG, PNG i WebP.');
  }

  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Maksymalny rozmiar zdjęcia to 8 MB.');
  }

  const { data: sessionData, error: sessionError } =
    await client.auth.getSession();

  if (sessionError) {
    throw new Error(sessionError.message);
  }

  const session = sessionData.session;

  if (!session) {
    throw new Error('Sesja wygasła. Zaloguj się ponownie.');
  }

  const { data: userData, error: userError } =
    await client.auth.getUser();

  if (userError || !userData.user) {
    throw new Error('Nie można potwierdzić konta administratora.');
  }

  const path = `${crypto.randomUUID()}.${({
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
  })[file.type]}`;

  const { data, error } = await client.storage
    .from('produkty-zdjecia')
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type
    });

  if (error) {
    throw new Error('Błąd przesyłania zdjęcia: ' + error.message);
  }

  if (!data?.path) {
    throw new Error('Nie otrzymano ścieżki zdjęcia.');
  }

  const { data: urlData } = client.storage
    .from('produkty-zdjecia')
    .getPublicUrl(data.path);

  if (!urlData?.publicUrl) {
    throw new Error('Nie udało się uzyskać adresu zdjęcia.');
  }

  return urlData.publicUrl;
}

/* ZAPIS PRODUKTU */

$('#productForm').onsubmit = async event => {
  event.preventDefault();

  const form = event.currentTarget;
  const formData = new FormData(form);
  const id = String(formData.get('id') || '');

  const oldProduct = products.find(
    product => String(product.id) === id
  );

  const button = form.querySelector('button[type="submit"]');

  if (button.disabled) return;

  const originalText = button.textContent;

  button.disabled = true;
  button.textContent = 'Zapisywanie…';

  let stage = 'sprawdzanie formularza';

  try {
    const name = String(formData.get('name') || '').trim();
    const price = Number(formData.get('price'));

    if (!name) {
      throw new Error('Wpisz nazwę produktu.');
    }

    if (!Number.isFinite(price) || price < 0) {
      throw new Error('Podaj prawidłową cenę.');
    }

    const sizes = parseProductSizes(
      String(formData.get('sizes') || '')
    );

    const sizesText = sizes.join(', ');

    const { entries, anyFilled } = readSizeStockFields();

    const existingSizeStock = normalizeSizeStock(
      oldProduct?.size_stock
    );

    let size_stock = null;
    let stock = Number(oldProduct?.stock || 0);

    if (anyFilled || existingSizeStock || !id) {
      const missing = entries.filter(
        entry => entry.value === null
      );

      if (missing.length) {
        throw new Error(
          'Uzupełnij ilość dla każdego rozmiaru albo pozostaw wszystkie pola puste, aby zachować stary wspólny magazyn.'
        );
      }

      size_stock = Object.fromEntries(
        entries.map(entry => [
          entry.size,
          entry.value
        ])
      );

      stock = entries.reduce(
        (sum, entry) => sum + entry.value,
        0
      );

    } else if (oldProduct) {
      // Starszy produkt pozostaje w trybie wspólnego magazynu.
      size_stock = null;
      stock = Number(oldProduct.stock || 0);
    }

    if (!Number.isInteger(stock) || stock < 0) {
      throw new Error(
        'Stan magazynowy musi być nieujemną liczbą całkowitą.'
      );
    }

    let image_url = oldProduct?.image_url || '';

    const file = form.elements.image.files?.[0];

    if (file) {
      stage = 'przesyłanie zdjęcia';
      image_url = await uploadImage(file);
    }

    const row = {
      name,
      description: String(formData.get('description') || ''),
      price,
      image_url,
      category: String(formData.get('category') || 'Sukienki'),
      stock,
      sizes: sizesText,
      size_stock
    };

    let result;

    if (id) {
      stage = 'aktualizowanie produktu';

      result = await client
        .from('producs')
        .update(row)
        .eq('id', id);

    } else {
      stage = 'dodawanie produktu';

      result = await client
        .from('producs')
        .insert(row);
    }

    if (result.error) {
      throw result.error;
    }

    log(
      id ? 'Edytowano produkt' : 'Dodano produkt',
      row.name
    );

    $('#productModal').close();
    form.reset();

    await loadProducts();

  } catch (error) {
    console.error(
      'Błąd zapisu produktu:',
      stage,
      error
    );

    alert(
      'Nie udało się zapisać produktu.\n\n' +
      'Etap: ' + stage + '\n' +
      'Błąd: ' + (error.message || 'Nieznany błąd')
    );

  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
};

/* MODAL I HISTORIA */

$('#closeModal').onclick = () => {
  $('#productModal').close();
};

$('#cancelModal').onclick = () => {
  $('#productModal').close();
};

$('#clearHistory').onclick = () => {
  if (confirm('Wyczyścić historię działań?')) {
    history = [];
    saveLocal();
    render();
  }
};

/* START */

(async () => {
  const { data, error } = await client.auth.getSession();

  if (error) {
    console.error('Błąd sesji:', error);

    showLogin(
      'Nie udało się sprawdzić sesji. Zaloguj się ponownie.'
    );

    return;
  }

  if (data.session) {
    showAdmin();

    await Promise.all([
      loadProducts(),
      loadOrders()
    ]);

  } else {
    showLogin();
  }
})();
