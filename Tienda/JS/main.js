/* ===== DERECK MAIN.JS ===== */

const WHATSAPP_NUMBER = "51970530749";

// --- Rutas según carpeta ---
// Como el sitio ahora vive repartido en HTML/Panel_Principal, HTML/Categorias
// y HTML/Componentes, un mismo main.js necesita saber desde qué carpeta se
// cargó la página para armar rutas relativas correctas hacia las demás.
// Es función (no constante) porque con la navegación sin recarga la URL
// cambia mientras el script sigue vivo: una constante quedaba desactualizada
// y rompía los enlaces de las migas de pan.
const onIndexPage = () => /\/Panel_Principal\//i.test(location.pathname);

// --- Recargo por talla ---
// Si una talla debe costar más (ej. XL usa más tela), agrégala aquí.
// Esto aplica a TODOS los productos que tengan esa talla, a menos que
// el producto tenga su propio recargo con el atributo data-size-extra
// (ver README, sección "Precio distinto según talla").
const SIZE_SURCHARGES = {
  "XL": 10,
  "XXL": 15
};

// Devuelve el recargo (en soles) que corresponde a una talla para un producto dado
function getSizeExtra(product, size) {
  if (!size) return 0;
  if (product.sizeExtra && Object.prototype.hasOwnProperty.call(product.sizeExtra, size)) {
    return Number(product.sizeExtra[size]) || 0;
  }
  return SIZE_SURCHARGES[size] || 0;
}

// Precio final de una unidad, según la talla seleccionada
function currentUnitPrice() {
  if (!currentProduct) return 0;
  return currentProduct.price + getSizeExtra(currentProduct, currentProduct.selectedSize);
}

// --- State ---
let cart = JSON.parse(localStorage.getItem('dereckCart') || '[]');
let wishlist = JSON.parse(localStorage.getItem('dereckWishlist') || '[]');
let currentProduct = null;
let modalQty = 1;

// --- Init ---
// ============================================================
// DYNAMIC PRODUCT LOADER
// Loads products from each category HTML file so index.html
// "Todos" is always in sync — just edit jeans.html, buzos.html, etc.
// ============================================================
const CATEGORY_FILES = [
  '../Categorias/jeans.html',
  '../Categorias/buzos.html',
  '../Categorias/polos.html',
  '../Categorias/poleras.html',
  '../Categorias/casacas.html',
  '../Categorias/shorts.html',
  '../Categorias/zapatillas.html',
  '../Categorias/gorras.html',
  '../Categorias/ofertas.html',
];

// Traduce el valor de data-category de una tarjeta (ej. "zapatilla") al
// archivo de categoría donde vive, para las migas de pan de la vista de
// producto (el nombre legible ya existe en CATEGORY_LABELS, más abajo).
const CATEGORY_FILE_BY_KEY = {
  jeans: 'jeans.html',
  buzo: 'buzos.html',
  polo: 'polos.html',
  polera: 'poleras.html',
  casaca: 'casacas.html',
  short: 'shorts.html',
  zapatilla: 'zapatillas.html',
  gorra: 'gorras.html',
};

async function loadAllProducts() {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;

  // Only run on index (grid starts with the loading spinner)
  if (!grid.querySelector('.grid-loading')) return;

  const parser = new DOMParser();
  const allCards = [];

  for (const file of CATEGORY_FILES) {
    try {
      const res = await fetch(file);
      if (!res.ok) continue;
      const html = await res.text();
      const doc = parser.parseFromString(html, 'text/html');
      const cards = doc.querySelectorAll('.product-card');
      cards.forEach(card => allCards.push(card.outerHTML));
    } catch (e) {
      console.warn(`No se pudo cargar ${file}:`, e);
    }
  }

  grid.innerHTML = allCards.join('\n');
}

function initProductCards() {
  document.querySelectorAll('.product-card').forEach(card => {
    card.style.cursor = 'pointer';
    const imgWrap = card.querySelector('.product-image-wrap');

    card.addEventListener('click', (e) => {
      if (e.target.closest('.heart-btn') || e.target.closest('.wishlist-heart')) return;

      if (e.target.closest('.quick-add')) {
        e.preventDefault();
        openProductModal(card.querySelector('.quick-add'));
        return;
      }

      if (imgWrap && !imgWrap.classList.contains('overlay-active')) {
        e.preventDefault();
        document.querySelectorAll('.product-image-wrap.overlay-active').forEach(el => {
          if (el !== imgWrap) el.classList.remove('overlay-active');
        });
        imgWrap.classList.add('overlay-active');
      }
    });
  });
}

// ============================================================
// 🛒❤️ CARGA DEL CARRITO Y FAVORITOS COMO COMPONENTES INDEPENDIENTES
// Cada uno vive en su propio archivo (components/carrito.html,
// components/favoritos.html) con su propio CSS (css/carrito.css,
// css/favoritos.css). Se inyectan aquí para no duplicar el HTML
// en las 10 páginas del sitio.
// ============================================================
async function loadCartAndWishlist() {
  const cartMount = document.getElementById('cartMount');
  const wishlistMount = document.getElementById('wishlistMount');
  if (!cartMount && !wishlistMount) return;

  try {
    const [cartHTML, wishlistHTML] = await Promise.all([
      fetch('../Componentes/carrito.html').then(r => r.text()),
      fetch('../Componentes/favoritos.html').then(r => r.text())
    ]);
    if (cartMount) cartMount.outerHTML = cartHTML;
    if (wishlistMount) wishlistMount.outerHTML = wishlistHTML;
  } catch (e) {
    console.warn('No se pudo cargar el carrito/favoritos:', e);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  // Se ubica primero, antes que nada: no depende del carrito, los
  // productos ni ninguna petición de red, así la barra de categorías
  // aparece ya en su lugar correcto lo antes posible (sin quedar en
  // blanco esperando al resto de la carga).
  initCategoryPillsScroll();  // ◀▶ flechas de la barra de categorías (solo páginas de categoría)
  initCategoryAjaxNav();      // 🔀 cambiar de categoría sin recargar la página (el header/barra no se tocan)

  await loadCartAndWishlist();   // 🛒❤️ inyecta los componentes de carrito y favoritos
  updateCartBadge();
  updateWishlistBadge();
  initMainMenu();             // ☰ menú principal (JS/menu.js)
  initAccount();              // 👤 botón "Mi cuenta" del header (JS/cuenta.js)
  initPanelKeys();            // Esc y foco dentro del carrito / favoritos
  initSort();
  initSearch();
  initSearchAutocomplete();

  // Load products dynamically from category files (only runs on index.html,
  // en las páginas de categoría el grid ya viene con las tarjetas puestas)
  await loadAllProducts();
  applyHomeView();            // ✨ index.html?vista=nuevos -> solo productos Nuevos

  // A partir de aquí el grid ya tiene todas las tarjetas (en cualquier página)
  initProductCards();
  restoreWishlistHearts();
  enhanceProductCards();      // ⭐ estrellas de reseña + 📦 indicador de stock
  renderCategoryShowcase();   // 🗂️ fotos de "Busca por categoría" (solo home)
  renderRecentlyViewed();     // 🕒 vistos recientemente
  insertBreadcrumbs();        // 🧭 migas de pan (solo páginas de categoría)
  initHeroCarousel();         // 🎠 carrusel principal (solo home)
  initTileSlideshow();        // 🖼️ fotos de producto rotando en "Arma tu look" (solo home)
  buildSizeGuideModal();      // 📏 guía de tallas (modal global)
  buildReviewModal();         // 📝 escribir reseña (modal global)
  buildAddedToCartModal();    // 🛒 confirmación "Producto agregado a tu Carro"
  buildLoginModal();          // 👤 iniciar sesión / crear cuenta (modal global)
  checkAutoOpenFromQuery();   // abre un producto si venimos del buscador global

  // Tapping anywhere outside a product card hides any open "Comprar" icon
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.product-card')) {
      document.querySelectorAll('.product-image-wrap.overlay-active').forEach(el => el.classList.remove('overlay-active'));
    }
  });

  document.getElementById('cartToggle')?.addEventListener('click', openCart);
  document.querySelector('.wishlist-btn')?.addEventListener('click', openWishlist);
});

// --- Search ---
function initSearch() {
  const searchBtn = document.getElementById('searchBtn');
  const searchBar = document.getElementById('searchBar');
  const searchInput = document.getElementById('searchInput');
  if (!searchBtn) return;
  searchBtn.addEventListener('click', () => {
    searchBar.classList.toggle('active');
    if (searchBar.classList.contains('active')) searchInput.focus();
  });
  searchInput?.addEventListener('input', () => {
    const q = searchInput.value.toLowerCase();
    document.querySelectorAll('.product-card').forEach(card => {
      const name = card.querySelector('.product-name')?.textContent.toLowerCase() || '';
      card.classList.toggle('hidden', q.length > 0 && !name.includes(q));
    });
  });
}

// --- Sort ---
function initSort() {
  const sel = document.getElementById('sortSelect');
  if (!sel) return;
  sel.addEventListener('change', () => {
    const grid = document.getElementById('productsGrid');
    if (!grid) return;
    const cards = Array.from(grid.querySelectorAll('.product-card'));
    cards.sort((a, b) => {
      const va = parseFloat(a.dataset.price), vb = parseFloat(b.dataset.price);
      const na = a.querySelector('.product-name')?.textContent || '';
      const nb = b.querySelector('.product-name')?.textContent || '';
      if (sel.value === 'price-asc') return va - vb;
      if (sel.value === 'price-desc') return vb - va;
      if (sel.value === 'name') return na.localeCompare(nb);
      return 0;
    });
    cards.forEach(c => grid.appendChild(c));
  });
}

// ============================================================
// CATEGORY FILTER — no page reload
// ============================================================
const CATEGORY_LABELS = {
  all: 'Nuestros Productos',
  jeans: 'Jeans',
  buzo: 'Buzos',
  polo: 'Polos',
  polera: 'Poleras',
  casaca: 'Casacas',
  short: 'Shorts',
  zapatilla: 'Zapatillas',
  gorra: 'Gorras',
  oferta: 'Ofertas'
};

function filterCategory(filter, btn) {
  document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
  if (btn) btn.classList.add('active');

  document.querySelectorAll('.product-card').forEach(card => {
    const cats = (card.dataset.category || '').toLowerCase();
    if (filter === 'all') {
      card.classList.remove('hidden');
    } else {
      card.classList.toggle('hidden', !cats.includes(filter));
    }
  });

  const titleEl = document.getElementById('productsSectionTitle');
  if (titleEl) titleEl.textContent = CATEGORY_LABELS[filter] || 'Nuestros Productos';
}

    function filterNuevos() {
      document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
      document.querySelectorAll('.product-card').forEach(card => {
        const tag = card.querySelector('.product-tag:not(.oferta-tag)');
        const esNuevo = !!tag && tag.textContent.trim().toLowerCase() === 'nuevo';
        card.classList.toggle('hidden', !esNuevo);
      });
      const titleEl = document.getElementById('productsSectionTitle');
      if (titleEl) titleEl.textContent = 'Nuevos';
    }

function toggleWishlist(btn) {
  const card = btn.closest('.product-card');
  if (!card) return;

  const name = card.dataset.name;
  const price = card.dataset.price;
  const img = card.dataset.img || null;

  const icon = btn.querySelector('i');
  const idx = wishlist.findIndex(w => w.name === name);

  if (idx === -1) {
    // Agregar
    wishlist.push({
      name, price: parseFloat(price), img,
      original: card.dataset.original ? parseFloat(card.dataset.original) : null,  // para mostrar el -27% en Favoritos
      category: card.dataset.category || ''
    });
    btn.classList.add('active');
    icon.classList.replace('far', 'fas');
    showToast(`"${name}" guardado en favoritos ♥`);
  } else {
    // Quitar
    wishlist.splice(idx, 1);
    btn.classList.remove('active');
    icon.classList.replace('fas', 'far');
    showToast(`"${name}" eliminado de favoritos`);
  }

  localStorage.setItem('dereckWishlist', JSON.stringify(wishlist));
  updateWishlistBadge();
}

function updateWishlistBadge() {
  const badge = document.getElementById('wishlistCount');
  if (badge) badge.textContent = wishlist.length;
}

// Restaurar corazones al cargar la página
function restoreWishlistHearts() {
  document.querySelectorAll('.product-card').forEach(card => {
    const name = card.dataset.name;
    const inWishlist = wishlist.some(w => w.name === name);
    if (inWishlist) {
      const btn = card.querySelector('.wishlist-heart');
      if (btn) {
        btn.classList.add('active');
        const icon = btn.querySelector('i');
        icon?.classList.replace('far', 'fas');
      }
    }
  });
}

// ============================================================
// 🪟 PANELES "MI CARRITO" Y "MIS FAVORITOS"
// Utilidades compartidas + cada panel. Estilos: CSS/Componentes/paneles.css,
// carrito.css y favoritos.css. Estructura HTML: HTML/Componentes/*.html
// ============================================================
let __panelLastFocus = null;

const fmtMoney = (v) => 'S/ ' + (Math.round((parseFloat(v) || 0) * 100) / 100).toFixed(2);

// % de descuento de una prenda (0 si no tiene). Solo cuenta si el precio original es mayor al actual.
function discountPct(item) {
  return item.original && item.original > item.price ? Math.round((1 - item.price / item.original) * 100) : 0;
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Foto de la prenda (o un ícono si no hay)
function panelThumb(item) {
  return item.img ? `<img src="${escapeHtml(item.img)}" alt="${escapeHtml(item.name)}" loading="lazy"/>` : '<i class="fas fa-tshirt" style="font-size:1.4rem"></i>';
}

// Precio con el original tachado y la etiqueta roja (-27%) cuando hay descuento
function priceBlock(item, cls, withTag = true) {
  const pct = discountPct(item);
  return `<p class="${cls}"><strong>${fmtMoney(item.price)}</strong>${pct ? ` <s>${fmtMoney(item.original)}</s>${withTag ? ` <span class="tag-sale">-${pct}%</span>` : ''}` : ''}</p>`;
}

function panelOpen(sidebarId, overlayId) {
  const sb = document.getElementById(sidebarId);
  if (!sb) return;
  __panelLastFocus = document.activeElement;
  sb.classList.add('open');
  sb.setAttribute('aria-hidden', 'false');
  document.getElementById(overlayId)?.classList.add('open');
  document.body.style.overflow = 'hidden';
  sb.focus({ preventScroll: true });   // el foco entra al panel (sin anillo visible); Tab llega al botón de cerrar
}

function panelClose(sidebarId, overlayId) {
  const sb = document.getElementById(sidebarId);
  const wasOpen = sb?.classList.contains('open');
  sb?.classList.remove('open');
  sb?.setAttribute('aria-hidden', 'true');
  document.getElementById(overlayId)?.classList.remove('open');
  document.body.style.overflow = '';
  if (wasOpen && __panelLastFocus && document.contains(__panelLastFocus)) __panelLastFocus.focus({ preventScroll: true });
  if (wasOpen) __panelLastFocus = null;
}

// Esc cierra el panel abierto y el foco no se escapa de él mientras está abierto
function initPanelKeys() {
  document.addEventListener('keydown', (e) => {
    const open = document.querySelector('.cart-sidebar.open, .wishlist-sidebar.open');
    if (!open) return;
    if (e.key === 'Escape') { open.id === 'cartSidebar' ? closeCart() : closeWishlist(); return; }
    if (e.key !== 'Tab') return;
    const f = Array.from(open.querySelectorAll('a[href], button:not([disabled])')).filter(el => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}

// Abre la ficha de una prenda aunque sea de OTRA categoría (y por eso no esté en esta página):
// si no está en el DOM se busca en el catálogo completo y se va a su página.
async function openProductByName(name) {
  const card = Array.from(document.querySelectorAll('.product-card')).find(c => c.dataset.name === name);
  if (card) {
    const btn = card.querySelector('.quick-add');
    if (btn) openProductModal(btn);
    return;
  }
  const index = await buildSearchIndex();
  const hit = index.find(p => p.name === name);
  if (hit) goToSearchResult(hit.file, name);
  else showToast('No encontramos esa prenda en el catálogo');
}

// ---------- Mis favoritos ----------
function openWishlist() {
  renderWishlistItems(true);
  panelOpen('wishlistSidebar', 'wishlistOverlay');
}

function closeWishlist() {
  panelClose('wishlistSidebar', 'wishlistOverlay');
}

function renderWishlistItems(animate = false) {
  const container = document.getElementById('wishlistItems');
  if (!container) return;
  const headCount = document.getElementById('wishlistHeadCount');
  if (headCount) headCount.textContent = wishlist.length ? `(${wishlist.length})` : '';
  container.classList.toggle('is-empty', wishlist.length === 0);

  if (wishlist.length === 0) {
    container.onclick = null;
    container.innerHTML = `
      <div class="wishlist-empty">
        <div class="wishlist-empty-icon"><i class="fas fa-heart"></i></div>
        <h3>No tienes favoritos aún</h3>
        <p>Toca el corazón ♥ en las prendas que te gustan y las encontrarás aquí cuando quieras.</p>
        <a href="#nuevos" class="btn btn-primary" onclick="closeWishlist()">Ver Productos</a>
        ${renderEmptySuggestions('wishlist')}
      </div>`;
    return;
  }

  // (en favoritos la etiqueta roja -27% va sobre la foto, por eso el precio no la repite)
  container.innerHTML = wishlist.map((item, i) => {
    const pct = discountPct(item);
    return `
    <article class="wl-card${animate ? ' is-entering' : ''}" data-index="${i}" style="--i:${Math.min(i, 8)}">
      <div class="wl-media">
        <button type="button" class="wl-img" data-act="view" aria-label="Ver ${escapeHtml(item.name)}">${panelThumb(item)}</button>
        ${pct ? `<span class="tag-sale">-${pct}%</span>` : ''}
        <button type="button" class="wl-remove" data-act="remove" aria-label="Quitar ${escapeHtml(item.name)} de favoritos"><i class="fas fa-times"></i></button>
      </div>
      <button type="button" class="wl-name" data-act="view">${escapeHtml(item.name)}</button>
      ${priceBlock(item, 'wl-price', false)}
      <button type="button" class="btn btn-primary wl-add" data-act="add"><i class="fas fa-shopping-bag"></i> Elegir talla y color</button>
    </article>`;
  }).join('');

  container.onclick = (e) => {
    const btn = e.target.closest('[data-act]');
    const card = btn?.closest('.wl-card');
    if (!btn || !card) return;
    const i = +card.dataset.index;
    if (btn.dataset.act === 'remove') removeFromWishlist(i);
    else if (btn.dataset.act === 'add') addToCartFromWishlist(i);
    else viewWishlistProduct(i);
  };
}

function removeFromWishlist(index) {
  const item = wishlist[index];
  if (!item) return;
  const card = document.querySelector(`#wishlistItems .wl-card[data-index="${index}"]`);
  if (card?.classList.contains('is-removing')) return;

  const finish = () => {
    wishlist.splice(index, 1);
    localStorage.setItem('dereckWishlist', JSON.stringify(wishlist));
    updateWishlistBadge();
    renderWishlistItems();
    // Actualizar el corazón en la tarjeta del catálogo
    document.querySelectorAll('.product-card').forEach(c => {
      if (c.dataset.name === item.name) {
        const btn = c.querySelector('.wishlist-heart');
        btn?.classList.remove('active');
        btn?.querySelector('i')?.classList.replace('fas', 'far');
      }
    });
  };
  if (!card || prefersReducedMotion()) { finish(); return; }
  card.classList.add('is-removing');
  setTimeout(finish, 260);
}

function viewWishlistProduct(index) {
  const item = wishlist[index];
  if (!item) return;
  closeWishlist();
  setTimeout(() => openProductByName(item.name), 300);
}

function addToCartFromWishlist(index) {
  const item = wishlist[index];
  if (!item) return;
  showToast(`Selecciona talla y color para "${item.name}"`);
  viewWishlistProduct(index);
}

// ============================================================
// 🛍️ SUGERENCIAS PARA CARRITO/FAVORITOS VACÍOS (estilo Oechsle)
// ============================================================
function getSuggestedProducts(n, excludeNames = []) {
  const cards = Array.from(document.querySelectorAll('.product-card'))
    .filter(c => !excludeNames.includes(c.dataset.name));
  return cards.sort(() => Math.random() - 0.5).slice(0, n);
}

function renderEmptySuggestions(context) {
  const cards = getSuggestedProducts(4);
  if (cards.length === 0) return '';
  return `
    <div class="empty-suggestions">
      <p class="empty-suggestions-title">Quizás te interese</p>
      <div class="empty-suggestions-grid">
        ${cards.map(c => `
          <button type="button" class="es-item" onclick="openSuggestedProduct('${c.dataset.name.replace(/'/g, "\\'")}','${context}')">
            <div class="es-img">${c.dataset.img ? `<img src="${c.dataset.img}" alt="${c.dataset.name}"/>` : '<i class="fas fa-tshirt"></i>'}</div>
            <span class="es-name">${c.dataset.name}</span>
            <span class="es-price">S/ ${c.dataset.price}</span>
          </button>`).join('')}
      </div>
    </div>`;
}

function openSuggestedProduct(name, context) {
  const card = Array.from(document.querySelectorAll('.product-card')).find(c => c.dataset.name === name);
  if (!card) return;
  const btn = card.querySelector('.quick-add');
  if (context === 'wishlist') closeWishlist(); else closeCart();
  setTimeout(() => { if (btn) openProductModal(btn); }, 300);
}

// ============================================================
// PRODUCT MODAL
// ============================================================
// Map of common color names (ES/EN) to hex values for swatches
const COLOR_MAP = {
  'negro': '#111111', 'black': '#111111',
  'blanco': '#ffffff', 'white': '#f5f5f5',
  'rojo': '#e53935', 'red': '#e53935',
  'azul': '#1565c0', 'blue': '#1565c0',
  'azul marino': '#0d1b4b', 'marino': '#0d1b4b', 'navy': '#0d1b4b',
  'verde': '#2e7d32', 'green': '#2e7d32',
  'verde olivo': '#6d7c2f', 'olivo': '#6d7c2f', 'olive': '#6d7c2f',
  'amarillo': '#f9a825', 'yellow': '#f9a825',
  'naranja': '#e65100', 'orange': '#e65100',
  'rosado': '#e91e8c', 'rosa': '#e91e8c', 'pink': '#e91e8c',
  'morado': '#6a1b9a', 'purple': '#6a1b9a', 'lila': '#ab47bc',
  'gris': '#757575', 'gray': '#757575', 'grey': '#757575',
  'gris claro': '#bdbdbd', 'plomo': '#9e9e9e',
  'beige': '#d4b896', 'crema': '#f5e6d3',
  'café': '#5d4037', 'camel': '#c19a6b', 'marrón': '#795548', 'marron': '#795548',
  'khaki': '#bfaf72', 'caqui': '#bfaf72',
  'celeste': '#29b6f6', 'turquesa': '#00897b',
  'coral': '#ff7043', 'salmon': '#ff8a65',
  'único': null, 'unico': null, 'única': null, 'unica': null,
};

function getColorHex(name) {
  return COLOR_MAP[name.toLowerCase().trim()] || null;
}

function updateModalSummary() {
  if (!currentProduct) return;
  document.getElementById('modalQty').textContent = modalQty;
  document.getElementById('sumName').textContent = currentProduct.name;
  const sz = currentProduct.selectedSize || '—';
  const cl = currentProduct.selectedColor || '—';
  document.getElementById('sumOptions').textContent = `${sz} · ${cl}`;
  document.getElementById('sumQty').textContent = modalQty;
  document.getElementById('sumTotal').textContent = `S/ ${(currentUnitPrice() * modalQty).toFixed(2)}`;
  document.getElementById('modalSelectedSize').textContent = currentProduct.selectedSize || '— elige una';
  document.getElementById('modalSelectedColor').textContent = currentProduct.selectedColor || '— elige uno';
}

function openProductModal(btn) {
  const card = btn.closest('.product-card');
  if (!card) return;

  let sizeExtra = {};
  if (card.dataset.sizeExtra) {
    try { sizeExtra = JSON.parse(card.dataset.sizeExtra); }
    catch (e) { console.warn('data-size-extra inválido en', card.dataset.name, e); }
  }

  // Fotos de detalle opcionales (hasta 3): data-img2, data-img3, data-img4
  const gallery = [card.dataset.img2, card.dataset.img3, card.dataset.img4].filter(Boolean);

  openModalWithData({
    name: card.dataset.name,
    price: parseFloat(card.dataset.price),
    original: card.dataset.original ? parseFloat(card.dataset.original) : null,
    colors: (card.dataset.colors || 'Único').split(',').map(c => c.trim()),
    sizes: (card.dataset.sizes || 'Única').split(',').map(s => s.trim()),
    sizeExtra: sizeExtra,
    category: card.dataset.category || '',
    imgSrc: card.dataset.img || card.querySelector('img.product-img')?.getAttribute('src') || null,
    gallery: gallery
  });
}

// Abre el modal a partir de datos "sueltos" (no requiere una tarjeta en el DOM
// de esta página). Lo usan: relacionados, vistos recientemente y el buscador global.
function openModalWithData(data) {
  currentProduct = {
    name: data.name,
    price: parseFloat(data.price),
    original: data.original ? parseFloat(data.original) : null,
    colors: Array.isArray(data.colors) ? data.colors : String(data.colors || 'Único').split(',').map(c => c.trim()),
    sizes: Array.isArray(data.sizes) ? data.sizes : String(data.sizes || 'Única').split(',').map(s => s.trim()),
    sizeExtra: data.sizeExtra || {},
    category: data.category || '',
    selectedColor: null,
    selectedSize: null,
    imgSrc: data.img || data.imgSrc || null,
    gallery: Array.isArray(data.gallery) ? data.gallery : []
  };
  modalQty = 1;

  ensureModalExtras();

  document.getElementById('modalProductName').textContent = currentProduct.name;
  document.getElementById('modalProductPrice').textContent = `S/ ${currentProduct.price.toFixed(2)}`;

  const origEl = document.getElementById('modalOriginalPrice');
  origEl.innerHTML = currentProduct.original
    ? `<s style="color:var(--gray-400);font-weight:400;font-size:0.88rem">S/ ${currentProduct.original}</s>`
    : '';

  // ⭐ Reseñas
  const { rating, reviews } = getProductRating(currentProduct.name);
  const starsEl = document.getElementById('modalRatingStars');
  const countEl = document.getElementById('modalRatingCount');
  if (starsEl) starsEl.innerHTML = starsHTML(rating);
  if (countEl) countEl.textContent = reviews === 0 ? 'Sin reseñas todavía' : `${rating.toFixed(1)} · ${reviews} reseña${reviews === 1 ? '' : 's'}`;

  // 📦 Stock
  const stock = getStockCount(currentProduct.name);
  const stockEl = document.getElementById('modalStock');
  if (stockEl) {
    if (stock <= 5) {
      stockEl.innerHTML = `<i class="fas fa-fire"></i> ¡Solo quedan ${stock} unidades!`;
      stockEl.className = 'modal-stock low';
    } else {
      stockEl.innerHTML = `<i class="fas fa-check-circle"></i> Disponible — envío en 24-48h`;
      stockEl.className = 'modal-stock ok';
    }
    stockEl.style.display = 'flex';
  }

  // 🔍 Imagen con zoom (lightbox)
  const modalImgWrap = document.getElementById('modalImgWrap');
  if (currentProduct.imgSrc) {
    modalImgWrap.classList.remove('placeholder-img');
    modalImgWrap.innerHTML = `<img src="${currentProduct.imgSrc}" alt="${currentProduct.name}"/><span class="modal-zoom-hint"><i class="fas fa-search-plus"></i> Ver en grande</span><button type="button" class="modal-photo-arrow left" aria-label="Foto anterior" onclick="event.stopPropagation(); prevModalPhoto()"><i class="fas fa-chevron-left"></i></button><button type="button" class="modal-photo-arrow right" aria-label="Foto siguiente" onclick="event.stopPropagation(); nextModalPhoto()"><i class="fas fa-chevron-right"></i></button>`;
    modalImgWrap.style.cursor = 'zoom-in';
    modalImgWrap.onclick = () => openLightbox(modalImgWrap.querySelector('img').getAttribute('src'), currentProduct.name);
  } else {
    modalImgWrap.classList.add('placeholder-img');
    modalImgWrap.innerHTML = `<i class="fas fa-image"></i><span>Sin imagen</span>`;
    modalImgWrap.style.cursor = '';
    modalImgWrap.onclick = null;
  }
  renderModalGallery(); // 🖼️ miniaturas (principal + hasta 3 fotos de detalle)

  // Sizes (muestra el recargo junto a la talla, si aplica: ej. "XL +S/10")
  const sizesWrap = document.getElementById('modalSizes');
  sizesWrap.innerHTML = currentProduct.sizes.map(s => {
    const extra = getSizeExtra(currentProduct, s);
    const label = extra > 0 ? `${s} <small>+S/${extra}</small>` : s;
    return `<button class="option-btn" onclick="selectOption('size','${s}',this)">${label}</button>`;
  }).join('');

  // Colors — swatches when hex known, pill text otherwise
  const colorsWrap = document.getElementById('modalColors');
  colorsWrap.innerHTML = currentProduct.colors.map(c => {
    const hex = getColorHex(c);
    if (hex) {
      const border = c.toLowerCase().includes('blanco') || c.toLowerCase().includes('white')
        ? 'border:1.5px solid #ddd;'
        : '';
      return `<button class="color-swatch-btn" style="background:${hex};${border}" title="${c}" onclick="selectOption('color','${c}',this)"></button>`;
    }
    return `<button class="color-text-btn" onclick="selectOption('color','${c}',this)">${c}</button>`;
  }).join('');

  // Auto-select if only one option
  if (currentProduct.sizes.length === 1) {
    currentProduct.selectedSize = currentProduct.sizes[0];
    sizesWrap.querySelector('button')?.classList.add('selected');
  }
  if (currentProduct.colors.length === 1) {
    currentProduct.selectedColor = currentProduct.colors[0];
    colorsWrap.querySelector('button')?.classList.add('selected');
  }

  updateModalSummary();
  __opinionesShownCount = REVIEWS_VISIBLE_STEP; // reinicia el paginado de opiniones
  renderModalExtras();       // 🧾 Complementa el outfit + sugerencias + opiniones
  saveRecentlyViewed(currentProduct); // 🕒 vistos recientemente

  document.getElementById('productModal').classList.add('open');
  document.body.classList.add('product-view-open'); // oculta el listado/hero y el footer
  window.scrollTo({ top: 0, behavior: 'auto' }); // arranca la vista de producto desde arriba, con el header visible
}

function closeProductModal() {
  document.getElementById('productModal').classList.remove('open');
  document.body.classList.remove('product-view-open');
  window.scrollTo({ top: 0, behavior: 'auto' });
  currentProduct = null;
  document.querySelectorAll('.product-image-wrap.overlay-active').forEach(el => el.classList.remove('overlay-active'));
  renderRecentlyViewed(); // refresca la fila con el producto que se acaba de ver
}

// Crea (una sola vez) los bloques nuevos dentro del modal: reseñas, stock,
// link a guía de tallas y contenedor de relacionados. Así no hay que tocar
// el HTML de las 10 páginas — se inyectan por JS sobre la estructura existente.
function ensureModalExtras() {
  if (document.getElementById('modalRating')) return;
 
  // ⭐ Sugerencia de la prenda mejor calificada, arriba de todo (antes de
  // las migas de pan), como un banner destacado — y 🧭 migas de pan justo
  // debajo. Ambas viven en su propia fila del grid, separadas de la foto,
  // así que agregarlas nunca achica ni reacomoda la imagen del producto.
  const productModalForTop = document.getElementById('productModal');
  if (productModalForTop && !document.getElementById('bestReviewSuggestion')) {
    productModalForTop.insertAdjacentHTML('afterbegin', `
      <button type="button" class="best-review-suggestion" id="bestReviewSuggestion" style="display:none" aria-label="Ver prenda mejor calificada"></button>
      <nav class="pdp-breadcrumbs" id="pdpBreadcrumbs"></nav>`);
  }
 
  const h3 = document.getElementById('modalProductName');
  if (h3) {
    h3.insertAdjacentHTML('afterend', `
      <div class="modal-rating" id="modalRating">
        <span class="stars" id="modalRatingStars"></span>
        <span class="rating-text" id="modalRatingCount"></span>
        <button type="button" class="write-review-link" onclick="openReviewModal()"><i class="fas fa-pen"></i> Escribir una reseña</button>
      </div>`);
  }

  const priceRow = document.querySelector('.modal-price-row');
  if (priceRow && !document.getElementById('modalStock')) {
    priceRow.insertAdjacentHTML('afterend', `<div class="modal-stock" id="modalStock" style="display:none"></div>`);
  }

  const sizesWrap = document.getElementById('modalSizes');
  const sizeLabel = sizesWrap?.previousElementSibling;
  if (sizeLabel && !document.getElementById('sizeGuideLink')) {
    sizeLabel.insertAdjacentHTML('afterend', `<button type="button" id="sizeGuideLink" class="size-guide-link" onclick="openSizeGuide()"><i class="fas fa-ruler-combined"></i> Ver guía de tallas</button>`);
  }
  
  // Envuelve la imagen principal con una columna de miniaturas a la izquierda
  // (galería estilo Falabella: foto principal + fotos de detalle).
  const imgWrap = document.getElementById('modalImgWrap');
  if (imgWrap && !document.getElementById('modalGallery')) {
    const gallery = document.createElement('div');
    gallery.className = 'modal-gallery';
    gallery.id = 'modalGallery';
    imgWrap.parentNode.insertBefore(gallery, imgWrap);
    const thumbsCol = document.createElement('div');
    thumbsCol.className = 'modal-thumbs';
    thumbsCol.id = 'modalThumbs';
    gallery.appendChild(thumbsCol);
    gallery.appendChild(imgWrap);
  }

  const productModalEl = document.getElementById('productModal');
  if (productModalEl && !document.getElementById('modalRelated')) {
    productModalEl.insertAdjacentHTML('beforeend', `<div class="modal-related" id="modalRelated"></div>`);
  }
}

// Construye la columna de miniaturas (foto principal + hasta 3 fotos de
// detalle). Si el producto todavía no tiene fotos de detalle propias
// (data-img2/data-img3/data-img4 en su tarjeta), se repite la foto
// principal como marcador temporal para mantener la galería completa.
function renderModalGallery() {
  const thumbsCol = document.getElementById('modalThumbs');
  if (!thumbsCol || !currentProduct) return;

  if (!currentProduct.imgSrc) { thumbsCol.innerHTML = ''; thumbsCol.style.display = 'none'; return; }

  const extra = (currentProduct.gallery || []).slice(0, 3);
  while (extra.length < 3) extra.push(currentProduct.imgSrc);
  const photos = [currentProduct.imgSrc, ...extra];

  thumbsCol.style.display = 'flex';
  thumbsCol.innerHTML = photos.map((src, i) => `
    <button type="button" class="modal-thumb-btn ${i === 0 ? 'active' : ''}" onclick="selectModalPhoto(${i})" aria-label="Ver foto ${i + 1}">
      <img src="${src}" alt="Foto ${i + 1} de ${currentProduct.name}" onerror="this.onerror=null;this.src='${currentProduct.imgSrc}'"/>
    </button>`).join('');
}

function selectModalPhoto(idx) {
  const thumbsCol = document.getElementById('modalThumbs');
  if (!thumbsCol) return;
  const buttons = thumbsCol.querySelectorAll('.modal-thumb-btn');
  buttons.forEach(b => b.classList.remove('active'));
  const btn = buttons[idx];
  if (!btn) return;
  btn.classList.add('active');
  const src = btn.querySelector('img')?.getAttribute('src');
  const mainImg = document.querySelector('#modalImgWrap img');
  if (mainImg && src) mainImg.setAttribute('src', src);
}

// Flechas de la imagen principal: avanzan/retroceden entre las mismas fotos
// que muestran las miniaturas, con vuelta al inicio/final (carrusel circular).
function getModalPhotoButtons() {
  const thumbsCol = document.getElementById('modalThumbs');
  return thumbsCol ? Array.from(thumbsCol.querySelectorAll('.modal-thumb-btn')) : [];
}

function prevModalPhoto() {
  const buttons = getModalPhotoButtons();
  if (buttons.length < 2) return;
  const current = buttons.findIndex(b => b.classList.contains('active'));
  const idx = current === -1 ? 0 : current;
  selectModalPhoto((idx - 1 + buttons.length) % buttons.length);
}

function nextModalPhoto() {
  const buttons = getModalPhotoButtons();
  if (buttons.length < 2) return;
  const current = buttons.findIndex(b => b.classList.contains('active'));
  const idx = current === -1 ? 0 : current;
  selectModalPhoto((idx + 1) % buttons.length);
}

function selectOption(type, value, btn) {
  const wrapId = type === 'size' ? 'modalSizes' : 'modalColors';
  document.getElementById(wrapId).querySelectorAll('button').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  if (type === 'size') currentProduct.selectedSize = value;
  if (type === 'color') currentProduct.selectedColor = value;
  updateModalSummary();
}

function changeQty(delta) {
  modalQty = Math.max(1, modalQty + delta);
  updateModalSummary();
}

function validateSelection() {
  if (!currentProduct.selectedSize) { showToast('Por favor selecciona una talla'); return false; }
  if (!currentProduct.selectedColor) { showToast('Por favor selecciona un color'); return false; }
  return true;
}

const MAX_CART_QTY = 10;

function sendToCart() {
  if (!validateSelection()) return;

  const existing = cart.find(i =>
    i.name === currentProduct.name &&
    i.size === currentProduct.selectedSize &&
    i.color === currentProduct.selectedColor
  );

  const unitPrice = currentUnitPrice();
  let index;

  if (existing) {
    existing.qty = Math.min(MAX_CART_QTY, existing.qty + modalQty);
    index = cart.indexOf(existing);
  } else {
    cart.push({
      name: currentProduct.name,
      price: unitPrice,
      original: currentProduct.original || null,
      category: currentProduct.category || '',
      size: currentProduct.selectedSize,
      color: currentProduct.selectedColor,
      qty: Math.min(MAX_CART_QTY, modalQty),
      img: currentProduct.imgSrc
    });
    index = cart.length - 1;
  }

  saveCart();
  updateCartBadge();
  closeProductModal();
  showAddedToCartModal(index);
}

function buyNowWhatsApp() {
  if (!validateSelection()) return;
  const total = currentUnitPrice() * modalQty;
  const msg = `Hola DERECK 👋%0A%0AQuiero comprar:%0A` +
    `🛍️ *${currentProduct.name}*%0A` +
    `▫️ Talla: ${currentProduct.selectedSize}%0A` +
    `▫️ Color: ${currentProduct.selectedColor}%0A` +
    `▫️ Cantidad: ${modalQty}%0A` +
    `▫️ Precio: S/ ${total.toFixed(2)}%0A%0A¿Está disponible?`;
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`, '_blank');
  closeProductModal();
}

function removeFromCart(index) {
  if (!cart[index]) return;
  const row = document.querySelector(`#cartItems .cart-item[data-index="${index}"]`);
  if (row?.classList.contains('is-removing')) return;

  const finish = () => {
    cart.splice(index, 1);
    saveCart();
    updateCartBadge();
    renderCartItems();
  };
  if (!row || prefersReducedMotion()) { finish(); return; }
  row.style.maxHeight = row.offsetHeight + 'px'; // punto de partida del pliegue
  void row.offsetWidth;
  row.classList.add('is-removing');
  setTimeout(finish, 330);
}

function changeCartQty(index, delta) {
  const item = cart[index];
  if (!item) return;
  item.qty = Math.min(MAX_CART_QTY, Math.max(1, item.qty + delta));
  saveCart();
  updateCartBadge();
  renderCartItems();
  // el panel se redibuja: el foco vuelve al mismo control (o a su opuesto si llegó al límite)
  const row = `#cartItems .cart-item[data-index="${index}"]`;
  const same = document.querySelector(`${row} [data-act="${delta > 0 ? 'inc' : 'dec'}"]`);
  (same && !same.disabled ? same : document.querySelector(`${row} [data-act="${delta > 0 ? 'dec' : 'inc'}"]`))?.focus();
}

function saveCart() {
  localStorage.setItem('dereckCart', JSON.stringify(cart));
}

function updateCartBadge() {
  const total = cart.reduce((s, i) => s + i.qty, 0);
  const badge = document.getElementById('cartCount');
  if (badge) badge.textContent = total;
}

function renderCartItems(animate = false) {
  const container = document.getElementById('cartItems');
  const body = document.getElementById('cartBody');
  const footer = document.getElementById('cartFooter');
  if (!container) return;

  const units = cart.reduce((s, i) => s + i.qty, 0);
  const headCount = document.getElementById('cartHeadCount');
  if (headCount) headCount.textContent = units ? `(${units})` : '';

  if (cart.length === 0) {
    body?.classList.add('is-empty');
    if (footer) footer.hidden = true;
    container.onclick = null;
    container.innerHTML = `
      <div class="cart-empty">
        <div class="cart-empty-icon"><i class="fas fa-shopping-bag"></i></div>
        <h3>Tu carrito está vacío</h3>
        <p>Agrega tus prendas favoritas y arma tu pedido — te lo mandamos directo a WhatsApp con todo listo.</p>
        <a href="#nuevos" class="btn btn-primary" onclick="closeCart()">Ver Productos</a>
        ${renderEmptySuggestions('cart')}
      </div>`;
    return;
  }

  body?.classList.remove('is-empty');
  container.innerHTML = cart.map((item, i) => `
    <article class="cart-item${animate ? ' is-entering' : ''}" data-index="${i}" style="--i:${Math.min(i, 8)}">
      <button type="button" class="ci-media" data-act="view" aria-label="Ver ${escapeHtml(item.name)}">${panelThumb(item)}</button>
      <div class="ci-body">
        <div class="ci-top">
          <button type="button" class="ci-name" data-act="view">${escapeHtml(item.name)}</button>
          <button type="button" class="ci-remove" data-act="remove" aria-label="Quitar ${escapeHtml(item.name)} del carrito"><i class="far fa-trash-can"></i><span>Quitar</span></button>
        </div>
        <p class="ci-meta">Talla <strong>${escapeHtml(item.size)}</strong><span class="ci-dot">·</span>Color <strong>${escapeHtml(item.color)}</strong></p>
        ${priceBlock(item, 'ci-price')}
        <div class="ci-bottom">
          <div class="qty" role="group" aria-label="Cantidad de ${escapeHtml(item.name)}">
            <button type="button" data-act="dec" aria-label="Disminuir cantidad"${item.qty <= 1 ? ' disabled' : ''}>−</button>
            <output aria-live="polite">${item.qty}</output>
            <button type="button" data-act="inc" aria-label="Aumentar cantidad"${item.qty >= MAX_CART_QTY ? ' disabled' : ''}>+</button>
          </div>
          <strong class="ci-line">${fmtMoney(item.price * item.qty)}</strong>
        </div>
      </div>
    </article>`).join('');

  container.onclick = (e) => {
    const btn = e.target.closest('[data-act]');
    const row = btn?.closest('.cart-item');
    if (!btn || !row) return;
    const i = +row.dataset.index;
    const act = btn.dataset.act;
    if (act === 'remove') removeFromCart(i);
    else if (act === 'inc') changeCartQty(i, 1);
    else if (act === 'dec') changeCartQty(i, -1);
    else viewCartProduct(cart[i].name);
  };

  // Resumen: precio regular − descuentos = total
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const regular = cart.reduce((s, i) => s + (i.original && i.original > i.price ? i.original : i.price) * i.qty, 0);
  const savings = regular - total;
  document.getElementById('cartSubLabel').textContent = `Productos (${units})`;
  document.getElementById('cartSubtotal').textContent = fmtMoney(regular);
  document.getElementById('cartSavingsRow').hidden = savings < 0.005;
  document.getElementById('cartSavings').textContent = '− ' + fmtMoney(savings);
  document.getElementById('cartTotal').textContent = fmtMoney(total);
  if (footer) {
    footer.hidden = false;
    footer.classList.toggle('is-entering', animate);
    footer.style.setProperty('--i', 2);
  }
}

function viewCartProduct(name) {
  closeCart();
  setTimeout(() => openProductByName(name), 300);
}

function openCart() {
  renderCartItems(true);
  panelOpen('cartSidebar', 'cartOverlay');
}

function closeCart() {
  panelClose('cartSidebar', 'cartOverlay');
}

function checkoutWhatsApp() {
  if (cart.length === 0) return;
  let msg = `Hola DERECK 👋%0A%0AQuiero hacer el siguiente pedido:%0A%0A`;
  cart.forEach(item => {
    msg += `🛍️ *${item.name}*%0A▫️ Talla: ${item.size} | Color: ${item.color} | Cant: ${item.qty}%0A▫️ Subtotal: S/ ${(item.price * item.qty).toFixed(2)}%0A%0A`;
  });
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  msg += `💰 *Total: S/ ${total.toFixed(2)}*%0A%0APor favor confírmenme disponibilidad y forma de envío. ¡Gracias!`;
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`, '_blank');
}

// --- Toast ---
function showToast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2600);
}

/* ============================================================
   NIVEL 1 — Mejoras estilo "gran tienda" (Saga Falabella-like)
   Todo lo de aquí en adelante se inyecta por JS sobre el HTML
   existente, así que funciona igual en las 10 páginas sin tener
   que duplicar código HTML en cada una.
   ============================================================ */

// --- Hash simple y determinístico (mismo producto = mismo rating/stock siempre) ---
function hashStr(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

// ============================================================
// ⭐ RESEÑAS Y CALIFICACIÓN
// (Por ahora se guardan en localStorage, en blanco hasta que alguien
//  reseñe. Cuando haya backend, reemplazar getStoredReviews/saveReview
//  por llamadas a la base de datos real.)
// ============================================================
function getStoredReviews(name) {
  try {
    const all = JSON.parse(localStorage.getItem('dereckReviews') || '{}');
    return all[name] || [];
  } catch (e) { return []; }
}

function saveReview(name, review) {
  let all = {};
  try { all = JSON.parse(localStorage.getItem('dereckReviews') || '{}'); } catch (e) {}
  if (!all[name]) all[name] = [];
  all[name].unshift(review); // la más nueva primero
  localStorage.setItem('dereckReviews', JSON.stringify(all));
}

function getProductRating(name) {
  const list = getStoredReviews(name);
  if (list.length === 0) return { rating: 0, reviews: 0 };
  const avg = list.reduce((sum, r) => sum + r.rating, 0) / list.length;
  return { rating: Math.round(avg * 10) / 10, reviews: list.length };
}

function starsHTML(rating) {
  let html = '';
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  for (let i = 1; i <= 5; i++) {
    if (i <= full) html += '<i class="fas fa-star"></i>';
    else if (i === full + 1 && half) html += '<i class="fas fa-star-half-alt"></i>';
    else html += '<i class="far fa-star"></i>';
  }
  return html;
}

// Marcado reutilizable para el badge de calificación (tarjeta y modal)
function ratingBadgeHTML(rating, reviews) {
  return reviews === 0
    ? `<span class="stars">${starsHTML(0)}</span><span class="rating-count">Sin reseñas</span>`
    : `<span class="stars">${starsHTML(rating)}</span><span class="rating-count">(${reviews})</span>`;
}

function refreshProductRatingUI(name) {
  const { rating, reviews } = getProductRating(name);
  document.querySelectorAll('.product-card').forEach(card => {
    if (card.dataset.name !== name) return;
    const el = card.querySelector('.product-rating');
    if (el) el.innerHTML = ratingBadgeHTML(rating, reviews);
  });
  if (currentProduct && currentProduct.name === name) {
    const starsEl = document.getElementById('modalRatingStars');
    const countEl = document.getElementById('modalRatingCount');
    if (starsEl) starsEl.innerHTML = starsHTML(rating);
    if (countEl) countEl.textContent = reviews === 0 ? 'Sin reseñas todavía' : `${rating.toFixed(1)} · ${reviews} reseña${reviews === 1 ? '' : 's'}`;
    renderReviewsSection(); // refresca el bloque de "Opiniones de este producto"
  }
}

const REVIEWS_VISIBLE_STEP = 3;
let __opinionesShownCount = REVIEWS_VISIBLE_STEP;

function getRatingBreakdown(name) {
  const list = getStoredReviews(name);
  const counts = [0, 0, 0, 0, 0]; // índice 0 = 1★ ... índice 4 = 5★
  list.forEach(r => { if (r.rating >= 1 && r.rating <= 5) counts[r.rating - 1]++; });
  const total = list.length;
  const avg = total === 0 ? 0 : list.reduce((s, r) => s + r.rating, 0) / total;
  return { counts, total, avg: Math.round(avg * 10) / 10 };
}

function timeAgo(dateStr) {
  const then = new Date(dateStr).getTime();
  if (isNaN(then)) return '';
  const days = Math.max(0, Math.floor((Date.now() - then) / 86400000));
  if (days < 1) return 'hoy';
  if (days === 1) return 'hace 1 día';
  if (days < 7) return `hace ${days} días`;
  if (days < 14) return 'hace 1 semana';
  if (days < 30) return `hace ${Math.floor(days / 7)} semanas`;
  if (days < 60) return 'hace 1 mes';
  if (days < 365) return `hace ${Math.floor(days / 30)} meses`;
  const years = Math.floor(days / 365);
  return years === 1 ? 'hace 1 año' : `hace ${years} años`;
}

function generateAISummary(list) {
  if (list.length === 0) return null;
  const total = list.length;
  const positive = list.filter(r => r.rating >= 4).length;
  const withPhoto = list.filter(r => r.photo).length;
  const pct = Math.round((positive / total) * 100);
  const phrases = list.map(r => r.phrase).filter(Boolean).slice(0, 3);

  let text;
  if (pct >= 80) {
    text = `La mayoría de los clientes (${pct}%) calificó este producto con 4 o 5 estrellas. `;
  } else if (pct >= 50) {
    text = `Cerca del ${pct}% de los clientes calificó este producto positivamente (4 o 5 estrellas). `;
  } else {
    text = `Las opiniones sobre este producto son variadas, con un ${pct}% de calificaciones de 4 o 5 estrellas. `;
  }
  if (phrases.length > 0) {
    text += `Algunos comentarios destacan: ${phrases.map(p => `"${p}"`).join(', ')}. `;
  }
  if (withPhoto > 0) {
    text += `${withPhoto} ${withPhoto === 1 ? 'cliente compartió' : 'clientes compartieron'} fotos del producto.`;
  }
  return text.trim();
}

function toggleReviewVote(productName, idx, type) {
  let votes = {};
  try { votes = JSON.parse(localStorage.getItem('dereckReviewVotes') || '{}'); } catch (e) {}
  const key = `${productName}__${idx}`;
  const current = votes[key] || null;
  votes[key] = current === type ? null : type;
  localStorage.setItem('dereckReviewVotes', JSON.stringify(votes));
  renderReviewsSection();
}

function getReviewVote(productName, idx) {
  try {
    const votes = JSON.parse(localStorage.getItem('dereckReviewVotes') || '{}');
    return votes[`${productName}__${idx}`] || null;
  } catch (e) { return null; }
}

function showMoreOpiniones() {
  __opinionesShownCount += REVIEWS_VISIBLE_STEP;
  renderReviewsSection();
}

function renderReviewsSection() {
  const mount = document.getElementById('pdpReviewsSection');
  if (!mount || !currentProduct) return;

  const name = currentProduct.name;
  const list = getStoredReviews(name);
  const { counts, total, avg } = getRatingBreakdown(name);

  if (total === 0) {
    mount.innerHTML = `
      <div class="pdp-section">
        <div class="pdp-section-title"><i class="fas fa-comment-dots"></i> Opiniones de este producto</div>
        <div class="opiniones-empty">
          <p>Todavía no hay reseñas para este producto. ¡Sé el primero en compartir tu opinión!</p>
          <button type="button" class="btn btn-ghost" style="color:var(--brand);border-color:var(--brand)" onclick="openReviewModal()">
            <i class="fas fa-pen"></i> Escribir la primera reseña
          </button>
        </div>
      </div>`;
    return;
  }

  const barsHTML = [5, 4, 3, 2, 1].map(star => {
    const c = counts[star - 1];
    const pct = total === 0 ? 0 : Math.round((c / total) * 100);
    return `
      <div class="op-bar-row">
        <span class="op-star-label">${star} <i class="fas fa-star" style="color:var(--black);font-size:0.6rem"></i></span>
        <span class="op-bar-track"><span class="op-bar-fill" style="width:${pct}%"></span></span>
        <span class="op-bar-count">${c}</span>
      </div>`;
  }).join('');

  const fitValues = { pequena: 15, fiel: 50, grande: 85 };
  const fitList = list.map(r => r.fit).filter(f => fitValues[f] !== undefined);
  let fitHTML = '';
  if (fitList.length > 0) {
    const avgFitPos = fitList.reduce((s, f) => s + fitValues[f], 0) / fitList.length;
    fitHTML = `
      <div class="op-fit">
        <div class="op-fit-label">¿Cómo describirías la talla?</div>
        <div class="op-fit-track"><span class="op-fit-dot" style="left:${avgFitPos}%"></span></div>
        <div class="op-fit-ends"><span>Pequeña</span><span>Grande</span></div>
      </div>`;
  }

  const aiSummary = generateAISummary(list);
  const aiHTML = aiSummary ? `
    <div class="op-ai-summary">
      <p>${aiSummary}</p>
      <span class="op-ai-badge"><i class="fas fa-wand-magic-sparkles"></i> Generado con Inteligencia Artificial</span>
    </div>` : '';

  const visible = list.slice(0, __opinionesShownCount);
  const reviewsHTML = visible.map((r, idx) => {
    const vote = getReviewVote(name, idx);
    return `
    <div class="op-review-card">
      <div class="op-review-head">
        <div class="op-review-who">
          <span class="op-review-name">${r.reviewerName ? r.reviewerName : 'Cliente Dereck'}</span>
          <span class="op-review-stars">${starsHTML(r.rating)}</span>
        </div>
        <span class="op-review-date">${timeAgo(r.date)}</span>
      </div>
      ${r.phrase ? `<p class="op-review-phrase">${r.phrase}</p>` : ''}
      ${r.text ? `<p class="op-review-text">${r.text}</p>` : ''}
      ${r.photo ? `<img class="op-review-photo" src="${r.photo}" alt="Foto de la reseña"/>` : ''}
      <div class="op-review-votes">
        <button type="button" class="op-vote-btn ${vote === 'up' ? 'active' : ''}" onclick="toggleReviewVote('${name.replace(/'/g, "\\'")}',${idx},'up')" aria-label="Útil"><i class="fas fa-thumbs-up"></i></button>
        <button type="button" class="op-vote-btn ${vote === 'down' ? 'active' : ''}" onclick="toggleReviewVote('${name.replace(/'/g, "\\'")}',${idx},'down')" aria-label="No útil"><i class="fas fa-thumbs-down"></i></button>
        <span class="op-vote-count">¿Te resultó útil esta reseña?</span>
      </div>
    </div>`;
  }).join('');

  const showMoreHTML = list.length > visible.length
    ? `<button type="button" class="op-show-more" onclick="showMoreOpiniones()">Ver más opiniones (${list.length - visible.length})</button>`
    : '';

  mount.innerHTML = `
    <div class="pdp-section">
      <div class="pdp-section-title"><i class="fas fa-comment-dots"></i> Opiniones de este producto</div>
      <div class="opiniones-summary">
        <div class="op-score">
          <div class="op-score-num">${avg.toFixed(1)}<span>/5</span></div>
          <span class="stars">${starsHTML(avg)}</span>
          <div class="op-score-count">${total} comentario${total === 1 ? '' : 's'}</div>
        </div>
        <div class="op-bars">${barsHTML}</div>
        ${fitHTML}
      </div>
      ${aiHTML}
      <div class="op-reviews-list">${reviewsHTML}</div>
      ${showMoreHTML}
    </div>`;
}

// ============================================================
// 📦 STOCK
// ============================================================
function getStockCount(name) {
  const h = hashStr((name || '') + '::stock');
  return 2 + (h % 30); // entre 2 y 31 unidades
}

// Agrega estrellas + badge de stock bajo a cada tarjeta ya presente en el DOM
function enhanceProductCards() {
  document.querySelectorAll('.product-card').forEach(card => {
    const name = card.dataset.name || '';

    const info = card.querySelector('.product-info');
    if (info && !info.querySelector('.product-rating')) {
      const { rating, reviews } = getProductRating(name);
      const ratingEl = document.createElement('div');
      ratingEl.className = 'product-rating';
      ratingEl.innerHTML = ratingBadgeHTML(rating, reviews);
      const priceEl = info.querySelector('.product-price');
      if (priceEl) info.insertBefore(ratingEl, priceEl);
      else info.appendChild(ratingEl);
    }

    const imgWrap = card.querySelector('.product-image-wrap');
    const stock = getStockCount(name);
    if (imgWrap && stock <= 5 && !imgWrap.querySelector('.stock-badge')) {
      const badge = document.createElement('span');
      badge.className = 'product-tag stock-badge';
      badge.innerHTML = `<i class="fas fa-fire"></i> ¡Solo ${stock}!`;
      imgWrap.appendChild(badge);
    }
  });
}

function getRelatedCards(excludeNames = [], limit = 4) {
  if (!currentProduct) return [];
  const cats = (currentProduct.category || '').split(' ').filter(Boolean);
  return Array.from(document.querySelectorAll('.product-card'))
    .filter(c => {
      if (excludeNames.includes(c.dataset.name)) return false;
      const cCats = (c.dataset.category || '').split(' ').filter(Boolean);
      return cCats.some(cat => cats.includes(cat));
    })
    .sort(() => Math.random() - 0.5)
    .slice(0, limit);
}

function renderModalExtras() {
  renderProductBreadcrumbs();
  renderOutfitComplement();
  renderSuggestCarousel();
  renderBestReviewSuggestion();
  renderReviewsSection();
}

function renderProductBreadcrumbs() {
  const nav = document.getElementById('pdpBreadcrumbs');
  if (!nav || !currentProduct) return;

  const catKey = (currentProduct.category || '').split(' ').find(k => CATEGORY_FILE_BY_KEY[k]);
  const catLabel = catKey ? CATEGORY_LABELS[catKey] : null;
  const catFile = catKey ? CATEGORY_FILE_BY_KEY[catKey] : null;
  const homeHref = onIndexPage() ? 'index.html' : '../Panel_Principal/index.html';
  const catHref = catFile ? (onIndexPage() ? '../Categorias/' + catFile : catFile) : null;

  nav.innerHTML = `
    <a href="${homeHref}"><i class="fas fa-home"></i> Inicio</a>
    ${catLabel ? `<span class="bc-sep">/</span><a href="${catHref}">${catLabel}</a>` : ''}
    <span class="bc-sep">/</span>
    <span class="bc-current" title="${currentProduct.name}">${currentProduct.name}</span>`;
}

function getBestReviewedCard(excludeNames = []) {
  const allCards = Array.from(document.querySelectorAll('.product-card'))
    .filter(c => !excludeNames.includes(c.dataset.name));

  const cats = (currentProduct?.category || '').split(' ').filter(Boolean);
  let pool = allCards;
  if (cats.length) {
    const sameCategory = allCards.filter(c => {
      const cCats = (c.dataset.category || '').split(' ').filter(Boolean);
      return cCats.some(cat => cats.includes(cat));
    });
    if (sameCategory.length) pool = sameCategory;
  }

  let best = null;
  let bestScore = -1;
  pool.forEach(c => {
    const { rating, reviews } = getProductRating(c.dataset.name);
    if (reviews === 0) return; // solo prendas con reseñas reales
    const score = rating * 1000 + reviews; // desempata por cantidad de reseñas
    if (score > bestScore) { bestScore = score; best = c; }
  });
  return best;
}

function renderBestReviewSuggestion() {
  const mount = document.getElementById('bestReviewSuggestion');
  if (!mount || !currentProduct) return;

  const bestCard = getBestReviewedCard([currentProduct.name]);
  if (!bestCard) { mount.style.display = 'none'; mount.innerHTML = ''; return; }

  const name = bestCard.dataset.name;
  const price = parseFloat(bestCard.dataset.price);
  const { rating, reviews } = getProductRating(name);

 mount.style.display = 'flex';
  mount.innerHTML = `
    <span class="brs-badge">Sugerencia</span>
    ${bestCard.dataset.img ? `<img src="${bestCard.dataset.img}" alt="${name}"/>` : `<span class="brs-icon"><i class="fas fa-tshirt"></i></span>`}
    <span class="brs-body">
      <span class="brs-label"><i class="fas fa-award"></i> Mejor calificado</span>
      <span class="brs-name">${name}</span>
      <span class="brs-rating"><span class="stars">${starsHTML(rating)}</span> ${rating.toFixed(1)} (${reviews})</span>
    </span>
    <span class="brs-price">S/ ${price.toFixed(2)}</span>`;
  mount.onclick = () => openRelatedProduct(name);
}

// ============================================================
// 🧥 COMPLEMENTA EL OUTFIT
// Sugiere prendas de OTRAS categorías (no más de lo mismo): si miras una
// casaca propone zapatillas, una gorra, un buzo, jeans... Cada prenda tiene
// su lista de categorías que combinan, en orden de prioridad. Para editar
// qué combina con qué, basta cambiar OUTFIT_PAIRINGS.
// ============================================================
const OUTFIT_SIZE = 4; // cuántas sugerencias (cada una de una categoría distinta)
const OUTFIT_PAIRINGS = {
  jeans:     ['polera', 'zapatilla', 'gorra', 'casaca', 'polo', 'buzo'],
  buzo:      ['jeans', 'zapatilla', 'gorra', 'short', 'casaca'],
  polo:      ['jeans', 'zapatilla', 'gorra', 'short', 'casaca'],
  polera:    ['jeans', 'zapatilla', 'gorra', 'casaca', 'short'],
  casaca:    ['zapatilla', 'gorra', 'buzo', 'jeans', 'polo', 'short'],
  short:     ['polo', 'zapatilla', 'gorra', 'polera', 'buzo'],
  zapatilla: ['jeans', 'polo', 'gorra', 'casaca', 'short', 'buzo'],
  gorra:     ['polo', 'jeans', 'zapatilla', 'casaca', 'buzo', 'polera'],
};

// "casaca oferta" -> "casaca" (la etiqueta "oferta" no es una categoría de prenda)
function primaryCategory(cat) {
  return (cat || '').split(' ').filter(k => k && k !== 'oferta')[0] || '';
}

function outfitEsc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Productos presentes en la página actual (en el inicio son todos; en una categoría, solo esa)
function outfitPoolFromDom() {
  return Array.from(document.querySelectorAll('.product-card')).map(c => ({
    name: c.dataset.name, price: c.dataset.price, img: c.dataset.img || '',
    category: c.dataset.category || '', file: null
  }));
}

// Elige hasta OUTFIT_SIZE productos, uno por categoría distinta a la de la prenda actual
function pickOutfitItems(pool, current) {
  const mine = primaryCategory(current.category);
  const byCat = {};
  const seen = new Set();
  pool.forEach(p => {
    const cat = primaryCategory(p.category);
    if (!cat || cat === mine || p.name === current.name || seen.has(p.name)) return;
    seen.add(p.name);
    (byCat[cat] = byCat[cat] || []).push(p);
  });
  // primero las que combinan según OUTFIT_PAIRINGS; el resto sirve de respaldo
  const order = (OUTFIT_PAIRINGS[mine] || []).concat(Object.keys(byCat));
  const picks = [];
  const used = new Set();
  for (const cat of order) {
    if (used.has(cat) || !byCat[cat]) continue;
    used.add(cat);
    picks.push(byCat[cat][Math.floor(Math.random() * byCat[cat].length)]);
    if (picks.length === OUTFIT_SIZE) break;
  }
  return picks;
}

function paintOutfit(picks) {
  const mount = document.getElementById('pdpOutfitMount');
  if (!mount || !currentProduct) return;
  if (picks.length === 0) { mount.innerHTML = ''; return; }

  const money = v => 'S/ ' + (parseFloat(v) || 0).toFixed(2);
  const label = cat => CATEGORY_LABELS[primaryCategory(cat)] || '';
  const imgOrIcon = (src, alt) => src ? `<img src="${outfitEsc(src)}" alt="${outfitEsc(alt)}"/>` : '<i class="fas fa-tshirt"></i>';

  const currentItem = `
    <div class="outfit-item is-current">
      <div class="outfit-thumb">
        ${imgOrIcon(currentProduct.imgSrc, currentProduct.name)}
        <span class="outfit-current-tag">Este producto</span>
      </div>
      <span class="outfit-brand">${label(currentProduct.category)}</span>
      <span class="outfit-name">${outfitEsc(currentProduct.name)}</span>
      <span class="outfit-price">${money(currentProduct.price)}</span>
    </div>`;

  const items = picks.map(p => `
    <span class="outfit-plus" aria-hidden="true"><i class="fas fa-plus"></i></span>
    <button type="button" class="outfit-item" data-outfit-name="${outfitEsc(p.name)}" data-outfit-file="${outfitEsc(p.file || '')}">
      <div class="outfit-thumb">${imgOrIcon(p.img, p.name)}</div>
      <span class="outfit-brand">${label(p.category)}</span>
      <span class="outfit-name">${outfitEsc(p.name)}</span>
      <span class="outfit-price">${money(p.price)}</span>
    </button>`).join('');

  mount.innerHTML = `
    <div class="pdp-section" id="pdpOutfitSection">
      <div class="pdp-section-title"><i class="fas fa-shopping-bag"></i> Complementa el Outfit</div>
      <div class="outfit-row">${currentItem}${items}</div>
    </div>`;
  mount.onclick = (e) => {
    const btn = e.target.closest('[data-outfit-name]');
    if (btn) openRelatedProduct(btn.dataset.outfitName, btn.dataset.outfitFile);
  };
}

function renderOutfitComplement() {
  const container = document.getElementById('modalRelated');
  if (!container || !currentProduct) return;

  // Los contenedores de las otras secciones se crean ya (renderSuggestCarousel los necesita);
  // el outfit se rellena enseguida o, si hay que traer datos, unos instantes después.
  container.innerHTML = `<div id="pdpOutfitMount"></div><div id="pdpSuggestSection"></div><div id="pdpReviewsSection"></div>`;

  const forName = currentProduct.name;
  const domPool = outfitPoolFromDom();
  const fromDom = pickOutfitItems(domPool, currentProduct);

  // En el inicio la página ya tiene todo el catálogo: aparece al instante
  if (fromDom.length >= OUTFIT_SIZE) { paintOutfit(fromDom); return; }

  // En una categoría solo hay prendas de esa categoría: se trae el catálogo completo (se guarda en caché)
  buildSearchIndex().then(index => {
    if (!currentProduct || currentProduct.name !== forName) return; // ya se abrió otro producto
    const picks = pickOutfitItems(index.length ? index : domPool, currentProduct);
    paintOutfit(picks);
  });
}

function renderSuggestCarousel() {
  const mount = document.getElementById('pdpSuggestSection');
  if (!mount || !currentProduct) return;

  const excluded = [currentProduct.name];
  document.querySelectorAll('.outfit-item:not(.is-current) .outfit-name').forEach(el => excluded.push(el.textContent));

  let cards = getRelatedCards(excluded, 8);
  if (cards.length < 6) {
    const extra = getSuggestedProducts(8, excluded.concat(cards.map(c => c.dataset.name)));
    cards = cards.concat(extra).slice(0, 8);
  }
  if (cards.length === 0) { mount.innerHTML = ''; return; }

  mount.innerHTML = `
    <div class="pdp-section" id="pdpSuggestWrap">
      <div class="pdp-section-title"><i class="fas fa-eye"></i> Varias personas también miran</div>
      <div class="suggest-carousel-wrap">
        <button type="button" class="suggest-arrow left" onclick="scrollSuggestCarousel(-1)" aria-label="Anterior"><i class="fas fa-chevron-left"></i></button>
        <div class="suggest-carousel" id="suggestCarouselTrack">
          ${cards.map(c => {
            const name = c.dataset.name;
            const price = parseFloat(c.dataset.price);
            const original = c.dataset.original ? parseFloat(c.dataset.original) : null;
            const discount = original ? Math.round(100 - (price / original) * 100) : null;
            const { rating, reviews } = getProductRating(name);
            return `
            <button type="button" class="suggest-card" onclick="openRelatedProduct('${name.replace(/'/g, "\\'")}')">
              <div class="suggest-thumb">
                ${c.dataset.img ? `<img src="${c.dataset.img}" alt="${name}"/>` : '<i class="fas fa-tshirt"></i>'}
                ${discount ? `<span class="suggest-discount-badge">-${discount}%</span>` : ''}
              </div>
              <span class="suggest-brand">Dereck</span>
              <span class="suggest-name">${name}</span>
              <span class="suggest-rating"><span class="stars">${starsHTML(rating)}</span><span class="count">(${reviews})</span></span>
              <span class="suggest-price-row">
                <span class="suggest-price">S/ ${price.toFixed(2)}</span>
                ${original ? `<span class="suggest-original">S/ ${original}</span>` : ''}
              </span>
            </button>`;
          }).join('')}
        </div>
        <button type="button" class="suggest-arrow right" onclick="scrollSuggestCarousel(1)" aria-label="Siguiente"><i class="fas fa-chevron-right"></i></button>
      </div>
    </div>`;
}

function scrollSuggestCarousel(dir) {
  const track = document.getElementById('suggestCarouselTrack');
  if (track) track.scrollBy({ left: dir * 300, behavior: 'smooth' });
}

function openRelatedProduct(name, file) {
  const card = Array.from(document.querySelectorAll('.product-card')).find(c => c.dataset.name === name);
  if (!card) {
    // Es de otra categoría: se abre en su página (el mismo mecanismo que usa el buscador)
    if (file) goToSearchResult(file, name);
    return;
  }
  const btn = card.querySelector('.quick-add');
  closeProductModal();
  setTimeout(() => { if (btn) openProductModal(btn); }, 200);
}

function saveRecentlyViewed(p) {
  try {
    let list = JSON.parse(localStorage.getItem('dereckRecentlyViewed') || '[]');
    list = list.filter(x => x.name !== p.name);
    list.unshift({
      name: p.name, price: p.price, original: p.original,
      img: p.imgSrc, colors: p.colors, sizes: p.sizes,
      sizeExtra: p.sizeExtra, category: p.category
    });
    localStorage.setItem('dereckRecentlyViewed', JSON.stringify(list.slice(0, 10)));
  } catch (e) { console.warn('No se pudo guardar "vistos recientemente"', e); }
}

function renderRecentlyViewed() {
  const list = JSON.parse(localStorage.getItem('dereckRecentlyViewed') || '[]');
  const existing = document.getElementById('recentlyViewedSection');

  if (list.length === 0) { existing?.remove(); return; }

  const html = `
    <section class="recently-viewed-section" id="recentlyViewedSection">
      <div class="container">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">Tu historial</p>
            <h2>Vistos Recientemente</h2>
          </div>
        </div>
        <div class="recently-viewed-track">
          ${list.map((p, idx) => `
            <button type="button" class="rv-card" onclick="openRecentlyViewedItem(${idx})">
              <div class="rv-img">${p.img ? `<img src="${p.img}" alt="${p.name}"/>` : '<i class="fas fa-tshirt"></i>'}</div>
              <span class="rv-name">${p.name}</span>
              <span class="rv-price">S/ ${p.price}</span>
            </button>`).join('')}
        </div>
      </div>
    </section>`;

  if (existing) {
    existing.outerHTML = html;
  } else {
    const anchor = document.querySelector('.products-section');
    anchor?.insertAdjacentHTML('afterend', html);
  }
}

function openRecentlyViewedItem(idx) {
  const list = JSON.parse(localStorage.getItem('dereckRecentlyViewed') || '[]');
  const p = list[idx];
  if (p) openModalWithData(p);
}

function ensureLightbox() {
  if (document.getElementById('dereckLightbox')) return;
  const div = document.createElement('div');
  div.id = 'dereckLightbox';
  div.className = 'dereck-lightbox';
  div.innerHTML = `
    <button class="lightbox-close" onclick="closeLightbox()" aria-label="Cerrar"><i class="fas fa-times"></i></button>
    <img id="lightboxImg" src="" alt="" onclick="this.classList.toggle('zoomed')"/>
    <p class="lightbox-hint">Click en la imagen para hacer zoom</p>`;
  div.addEventListener('click', (e) => { if (e.target === div) closeLightbox(); });
  document.body.appendChild(div);
}

function openLightbox(src, alt) {
  if (!src) return;
  ensureLightbox();
  const img = document.getElementById('lightboxImg');
  img.src = src; img.alt = alt || '';
  img.classList.remove('zoomed');
  document.getElementById('dereckLightbox').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  document.getElementById('dereckLightbox')?.classList.remove('open');
  document.body.style.overflow = '';
}

let __searchIndexCache = null;
async function buildSearchIndex() {
  if (__searchIndexCache) return __searchIndexCache;
  const parser = new DOMParser();
  const index = [];
  for (const file of CATEGORY_FILES) {
    try {
      const res = await fetch(file);
      if (!res.ok) continue;
      const html = await res.text();
      const doc = parser.parseFromString(html, 'text/html');
      doc.querySelectorAll('.product-card').forEach(card => {
        index.push({
          name: card.dataset.name,
          price: card.dataset.price,
          img: card.dataset.img || '',
          category: card.dataset.category || '',
          file
        });
      });
    } catch (e) { /* silencioso: si un archivo falla, seguimos con los demás */ }
  }
  __searchIndexCache = index;
  return index;
}

function initSearchAutocomplete() {
  const bar = document.getElementById('searchBar');
  const input = document.getElementById('searchInput');
  if (!bar || !input) return;

  let dropdown = document.getElementById('searchAutocomplete');
  if (!dropdown) {
    dropdown = document.createElement('div');
    dropdown.id = 'searchAutocomplete';
    dropdown.className = 'search-autocomplete';
    bar.appendChild(dropdown);
  }

  let debounceTimer;
  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    const q = input.value.trim().toLowerCase();
    if (q.length < 2) { dropdown.classList.remove('active'); dropdown.innerHTML = ''; return; }

    debounceTimer = setTimeout(async () => {
      const index = await buildSearchIndex();
      const allMatches = index.filter(p => (p.name || '').toLowerCase().includes(q));
      const matches = allMatches.slice(0, 6);

      const itemsHTML = matches.map(p => {
        const { rating } = getProductRating(p.name);
        const cat = (p.category || '').split(' ')[0] || '';
        return `
          <button type="button" class="sa-item" onclick="goToSearchResult('${p.file}','${p.name.replace(/'/g, "\\'")}')">
            <div class="sa-img">${p.img ? `<img src="${p.img}" alt="${p.name}"/>` : '<i class="fas fa-tshirt"></i>'}</div>
            <div class="sa-info">
              <span class="sa-name">${p.name}</span>
              <span class="sa-meta"><span class="stars">${starsHTML(rating)}</span>${cat ? `<span class="sa-cat">${cat}</span>` : ''}</span>
            </div>
            <span class="sa-price">S/ ${p.price}</span>
          </button>`;
      }).join('');

      const remaining = allMatches.length - matches.length;
      const viewAllHTML = remaining > 0 ? `<div class="sa-viewall">+${remaining} resultado${remaining === 1 ? '' : 's'} más — sigue escribiendo para afinar</div>` : '';

      dropdown.innerHTML = matches.length === 0
        ? `<div class="sa-empty"><i class="fas fa-search"></i> Sin resultados para "${input.value}"</div>`
        : itemsHTML + viewAllHTML;
      dropdown.classList.add('active');
    }, 180);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-bar')) dropdown.classList.remove('active');
  });
}

function goToSearchResult(file, name) {
  // Se resuelve la ruta ("../Categorias/x.html") para compararla de verdad
  // con la página actual; antes nunca coincidía y siempre recargaba.
  const target = new URL(file, location.href);
  if (target.pathname === location.pathname) {
    checkAutoOpenFromQuery(name);
    document.getElementById('searchBar')?.classList.remove('active');
  } else {
    PageTransition.leaveThenGo(`${target.pathname}?open=${encodeURIComponent(name)}`);
  }
}

// Si llegamos a una página con "?open=NombreDelProducto" (desde el buscador
// global), abrimos ese producto automáticamente en cuanto carguen las tarjetas.
function checkAutoOpenFromQuery(forceName) {
  const params = new URLSearchParams(window.location.search);
  const name = forceName || params.get('open');
  if (!name) return;
  setTimeout(() => {
    const card = Array.from(document.querySelectorAll('.product-card')).find(c => c.dataset.name === name);
    if (card) {
      const btn = card.querySelector('.quick-add');
      if (btn) openProductModal(btn);
    }
  }, 300);
}

function renderCategoryShowcase() {
  const cards = document.querySelectorAll('.category-shop-card[data-shop-category]');
  if (!cards.length) return; // no estamos en index.html
 
  const allCards = Array.from(document.querySelectorAll('.product-card'));
 
  cards.forEach(card => {
    const key = card.dataset.shopCategory;
    const productCard = allCards.find(c => (c.dataset.category || '').split(' ').includes(key));
    const img = productCard?.dataset.img;
    const imgWrap = card.querySelector('.csc-img');
    if (img && imgWrap) {
      imgWrap.classList.remove('placeholder-img');
      imgWrap.innerHTML = `<img src="${img}" alt="${card.querySelector('.csc-label')?.textContent || ''}"/>`;
    }
  });
}
function scrollCategoryPills(dir) {
  const track = document.getElementById('categoryPillsTrack');
  if (track) track.scrollBy({ left: dir * 340, behavior: 'smooth' });
}

// ============================================================
// 🔀 CAMBIAR DE CATEGORÍA SIN RECARGAR LA PÁGINA
// Al hacer clic en una pestaña, se trae por detrás (fetch) el HTML de
// esa página y se reemplaza SOLO el contenido de abajo (#pageContent).
// El header, la barra de categorías y el footer son los mismos nodos
// de siempre — nunca se vuelven a dibujar — así que no hay ningún
// parpadeo ni movimiento posible en ellos, solo cambian las fotos.
//
// OJO: esto necesita que el sitio se vea desde un servidor (http://…),
// no abriendo el archivo .html directo por doble clic (file://). Si lo
// pruebas con doble clic, el navegador bloquea el fetch por seguridad
// y el sitio simplemente navega normal (con recarga), como respaldo.
// ============================================================
// ¿Este enlace lleva a una página del sitio (Inicio o una categoría)?
function getSitePageUrl(link) {
  if (!link || link.target === '_blank' || link.hasAttribute('download')) return null;
  const raw = link.getAttribute('href');
  if (!raw || raw.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(raw)) return null;
  const url = new URL(raw, location.href);
  if (url.protocol !== location.protocol || url.host !== location.host) return null;
  return /\/HTML\/(Panel_Principal|Categorias)\/[^/]+\.html$/i.test(url.pathname) ? url : null;
}

// Un solo manejador para TODOS los enlaces internos (menú, barra de
// categorías, logo, footer, migas, banners): así todos pasan por la misma
// animación y llegan a la misma vista, sin importar desde dónde se pulsen.
function initCategoryAjaxNav() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest('a[href]');
    const url = getSitePageUrl(link);
    if (!url) return;

    // Misma página y misma vista: no se recarga; solo se baja a la ancla si hay
    if (url.pathname === location.pathname && url.search === location.search) {
      e.preventDefault();
      // Desde la vista de producto, "Inicio / Jeans" en las migas cierra el producto
      if (document.body.classList.contains('product-view-open')) closeProductModal();
      if (url.hash) document.getElementById(url.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    e.preventDefault();
    goToCategory(url.href, link.closest('.pill') ? link : null, true);
  });

  window.addEventListener('popstate', () => {
    goToCategory(location.href, null, false);
  });
}

// Vista "Nuevos": index.html?vista=nuevos muestra solo los productos con etiqueta Nuevo
function applyHomeView() {
  if (!onIndexPage()) return;
  if (new URLSearchParams(location.search).get('vista') === 'nuevos') filterNuevos();
}

async function goToCategory(url, clickedPill, pushHistory) {
  const oldContent = document.getElementById('pageContent');
  // Sin #pageContent o abierto con doble clic (file://, donde fetch está
  // bloqueado): navegación normal, pero con la salida animada.
  if (!url || !oldContent || location.protocol === 'file:') { PageTransition.leaveThenGo(url); return; }

  const target = new URL(url, location.href);

  // El fetch corre en paralelo con el fundido de salida (no suma espera)
  const prepare = async () => {
    const res = await fetch(target.href);
    if (!res.ok) throw new Error('respuesta no OK');
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    if (!doc.getElementById('pageContent')) throw new Error('la página no tiene #pageContent');
    return doc;
  };

  const apply = (doc) => {
    stopHeroAutoplay();
    oldContent.innerHTML = doc.getElementById('pageContent').innerHTML;
    document.title = doc.title;

    document.body.classList.remove('product-view-open');
    document.getElementById('productModal')?.classList.remove('open');
    currentProduct = null;

    // La URL se actualiza ANTES de re-inicializar: varias funciones leen location
    if (pushHistory) history.pushState({}, '', target.href);

    const track = document.getElementById('categoryPillsTrack');
    track?.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    const targetPill = clickedPill
      || Array.from(track?.querySelectorAll('.pill') || []).find(p => new URL(p.href).pathname === target.pathname);
    targetPill?.classList.add('active');

    document.querySelector('.categories-strip')?.classList.toggle('home-categories-strip', onIndexPage());
    updateMainMenuCurrent();
  };

  try {
    await PageTransition.swap(prepare, apply);

    await loadAllProducts();
    applyHomeView();
    initProductCards();
    restoreWishlistHearts();
    enhanceProductCards();
    renderCategoryShowcase();
    renderRecentlyViewed();
    insertBreadcrumbs();
    initSort();
    initHeroCarousel();   // en el home: el carrusel es nuevo tras el cambio y hay que activarlo
    initTileSlideshow();

    const anchor = target.hash && document.getElementById(target.hash.slice(1));
    if (anchor) anchor.scrollIntoView({ behavior: 'auto' });
    else window.scrollTo({ top: 0, behavior: 'auto' });
  } catch (err) {
    console.warn('Navegación sin recarga falló, se navega normal:', err);
    window.location.href = target.href;
  }
}

function initCategoryPillsScroll() {
  const track = document.getElementById('categoryPillsTrack');
  const leftBtn = document.querySelector('.pills-arrow.left');
  const rightBtn = document.querySelector('.pills-arrow.right');
  if (!track || !leftBtn || !rightBtn) return; // no estamos en una página de categoría
 
  // Deja siempre visible la pestaña activa (Gorras, Ofertas, etc.) en
  // vez de que la barra vuelva a empezar desde "Todos" en cada página.
  // El CSS de la barra tiene "scroll-behavior: smooth" (para que las
  // flechas ◀▶ se muevan suave cuando el usuario las usa a propósito),
  // pero esa misma propiedad anima TAMBIÉN este posicionamiento inicial
  // — por eso se veía "viajar" la barra en Gorras/Ofertas. Se apaga el
  // scroll suave un instante, se posiciona al toque, y se vuelve a
  // encender para que las flechas sigan animándose como corresponde.
  const activePill = track.querySelector('.pill.active');
  if (activePill) {
    const prevBehavior = track.style.scrollBehavior;
    track.style.scrollBehavior = 'auto';
    const target = activePill.offsetLeft - (track.clientWidth - activePill.offsetWidth) / 2;
    track.scrollLeft = Math.max(0, target);
    track.style.scrollBehavior = prevBehavior || '';
  }

  // Recién ahora se muestra la barra (estaba oculta por CSS): ya quedó
  // posicionada, así que el usuario nunca llega a ver el "Todos" del
  // principio ni el salto hacia la pestaña activa.
  track.classList.add('is-positioned');
 
  function updateArrows() {
    const maxScroll = track.scrollWidth - track.clientWidth - 2;
    leftBtn.classList.toggle('is-hidden', track.scrollLeft <= 4);
    rightBtn.classList.toggle('is-hidden', maxScroll <= 4 || track.scrollLeft >= maxScroll);
  }
 
  track.addEventListener('scroll', updateArrows);
  window.addEventListener('resize', updateArrows);
  updateArrows();
}
 
function insertBreadcrumbs() {
  const hero = document.querySelector('.category-hero');
  if (!hero || document.getElementById('dereckBreadcrumbs')) return;

  const catName = hero.querySelector('h1')?.textContent.trim() || document.title.replace('DERECK — ', '');
  const nameCased = catName.charAt(0).toUpperCase() + catName.slice(1).toLowerCase();

  const nav = document.createElement('nav');
  nav.id = 'dereckBreadcrumbs';
  nav.className = 'breadcrumbs';
  nav.innerHTML = `
    <div class="container breadcrumbs-inner">
      <a href="../Panel_Principal/index.html"><i class="fas fa-home"></i> Inicio</a>
      <span class="bc-sep">/</span>
      <span class="bc-current">${nameCased}</span>
    </div>`;
  hero.insertAdjacentElement('afterend', nav);
}

function initHeroCarousel() {
  const track = document.getElementById('heroTrack');
  if (!track) return; // no estamos en index.html

  window.__heroTotal = track.querySelectorAll('.hero-slide').length;
  window.__heroIndex = 0;

  const carousel = document.getElementById('heroCarousel');
  const startAutoplay = () => {
    stopHeroAutoplay();
    window.__heroTimer = setInterval(() => {
      goToHeroSlide((window.__heroIndex + 1) % window.__heroTotal);
    }, 6000);
  };
  carousel?.addEventListener('mouseenter', stopHeroAutoplay);
  carousel?.addEventListener('mouseleave', startAutoplay);
  startAutoplay();
}

function stopHeroAutoplay() {
  if (window.__heroTimer) clearInterval(window.__heroTimer);
}

function goToHeroSlide(i) {
  const track = document.getElementById('heroTrack');
  if (!track) return;
  window.__heroIndex = i;
  track.style.transform = `translateX(-${i * 100}%)`;
  document.querySelectorAll('.hero-dot').forEach((d, idx) => d.classList.toggle('active', idx === i));
}

function nextHeroSlide() {
  if (!window.__heroTotal) return;
  goToHeroSlide((window.__heroIndex + 1) % window.__heroTotal);
}

function prevHeroSlide() {
  if (!window.__heroTotal) return;
  goToHeroSlide((window.__heroIndex - 1 + window.__heroTotal) % window.__heroTotal);
}

const TILE_IMAGE_SETS = {
  jeans: [
    '../../IMAGENES/Productos/Jeans/jean-slim-fit.jpeg', '../../IMAGENES/Productos/Jeans/jean-baggy.jpeg',
    '../../IMAGENES/Productos/Jeans/jean-recto-clásico.jpeg', '../../IMAGENES/Productos/Jeans/jean-cargo.jpeg',
    '../../IMAGENES/Productos/Jeans/jean-skinny.jpeg', '../../IMAGENES/Productos/Jeans/jean-straight.jpeg',
    '../../IMAGENES/Productos/Jeans/jean-wide-leg.jpeg', '../../IMAGENES/Productos/Jeans/jean-mom-fit-hombre.jpeg',
    '../../IMAGENES/Productos/Jeans/jean-destroyed.jpeg', '../../IMAGENES/Productos/Jeans/jean-premium-denim.jpeg',
    '../../IMAGENES/Productos/Jeans/jean-loose-fit.jpeg', '../../IMAGENES/Productos/Jeans/jean-regular-fit.jpeg',
    '../../IMAGENES/Productos/Jeans/jean-tapered.jpeg', '../../IMAGENES/Productos/Jeans/jean-vintage-wash.jpeg',
    '../../IMAGENES/Productos/Jeans/jean-urban-denim.jpeg',
  ],
  casacasBuzos: [
    '../../IMAGENES/Productos/Casacas/casaca-bomber.jpeg', '../../IMAGENES/Productos/Casacas/casaca-windbreaker.jpeg',
    '../../IMAGENES/Productos/Casacas/casaca-urban.jpeg', '../../IMAGENES/Productos/Casacas/casaca-cargo.jpeg',
    '../../IMAGENES/Productos/Casacas/casaca-denim.jpeg', '../../IMAGENES/Productos/Casacas/casaca-puffer.jpeg',
    '../../IMAGENES/Productos/Casacas/casaca-track.jpeg', '../../IMAGENES/Productos/Casacas/casaca-heritage.jpeg',
    '../../IMAGENES/Productos/Casacas/casaca-street.jpeg', '../../IMAGENES/Productos/Casacas/casaca-premium.jpeg',
    '../../IMAGENES/Productos/Casacas/casaca-crown.jpeg', '../../IMAGENES/Productos/Casacas/casaca-oversize.jpeg',
    '../../IMAGENES/Productos/Casacas/casaca-technical.jpeg', '../../IMAGENES/Productos/Casacas/casaca-varsity.jpeg',
    '../../IMAGENES/Productos/Casacas/casaca-essential.jpeg',
    '../../IMAGENES/Productos/Buzos/buzo-crown-premium.jpeg', '../../IMAGENES/Productos/Buzos/buzo-oversize.jpeg',
    '../../IMAGENES/Productos/Buzos/buzo-heritage.jpeg', '../../IMAGENES/Productos/Buzos/buzo-urban-fit.jpeg',
    '../../IMAGENES/Productos/Buzos/buzo-essential.jpeg', '../../IMAGENES/Productos/Buzos/buzo-street-style.jpeg',
    '../../IMAGENES/Productos/Buzos/buzo-classic-fit.jpeg', '../../IMAGENES/Productos/Buzos/buzo-comfort.jpeg',
    '../../IMAGENES/Productos/Buzos/buzo-tech-fleece.jpeg', '../../IMAGENES/Productos/Buzos/buzo-minimal.jpeg',
    '../../IMAGENES/Productos/Buzos/buzo-sport.jpeg', '../../IMAGENES/Productos/Buzos/buzo-relax-fit.jpeg',
    '../../IMAGENES/Productos/Buzos/buzo-bold.jpeg', '../../IMAGENES/Productos/Buzos/buzo-signature.jpeg',
    '../../IMAGENES/Productos/Buzos/buzo-premium-cotton.jpeg',
  ],
  zapatillasGorras: [
    '../../IMAGENES/Productos/Zapatillas/zapatilla-urban-runner.jpeg', '../../IMAGENES/Productos/Zapatillas/zapatilla-street.jpeg',
    '../../IMAGENES/Productos/Zapatillas/zapatilla-classic.jpeg', '../../IMAGENES/Productos/Zapatillas/zapatilla-chunky.jpeg',
    '../../IMAGENES/Productos/Zapatillas/zapatilla-low-top.jpeg', '../../IMAGENES/Productos/Zapatillas/zapatilla-high-top.jpeg',
    '../../IMAGENES/Productos/Zapatillas/zapatilla-premium.jpeg', '../../IMAGENES/Productos/Zapatillas/zapatilla-sport.jpeg',
    '../../IMAGENES/Productos/Zapatillas/zapatilla-essential.jpeg', '../../IMAGENES/Productos/Zapatillas/zapatilla-crown.jpeg',
    '../../IMAGENES/Productos/Zapatillas/zapatilla-comfort.jpeg', '../../IMAGENES/Productos/Zapatillas/zapatilla-bold.jpeg',
    '../../IMAGENES/Productos/Zapatillas/zapatilla-minimal.jpeg', '../../IMAGENES/Productos/Zapatillas/zapatilla-heritage.jpeg',
    '../../IMAGENES/Productos/Zapatillas/zapatilla-signature.jpeg',
    '../../IMAGENES/Productos/Gorras/gorra-snapback.jpeg', '../../IMAGENES/Productos/Gorras/gorra-crown-classic.jpeg',
    '../../IMAGENES/Productos/Gorras/gorra-trucker.jpeg', '../../IMAGENES/Productos/Gorras/gorra-dad-hat.jpeg',
    '../../IMAGENES/Productos/Gorras/gorra-urban.jpeg', '../../IMAGENES/Productos/Gorras/gorra-bordada.jpeg',
    '../../IMAGENES/Productos/Gorras/gorra-premium.jpeg', '../../IMAGENES/Productos/Gorras/gorra-essential.jpeg',
    '../../IMAGENES/Productos/Gorras/gorra-street.jpeg', '../../IMAGENES/Productos/Gorras/gorra-minimal.jpeg',
    '../../IMAGENES/Productos/Gorras/gorra-signature.jpeg', '../../IMAGENES/Productos/Gorras/gorra-bold.jpeg',
    '../../IMAGENES/Productos/Gorras/gorra-comfort.jpeg', '../../IMAGENES/Productos/Gorras/gorra-basic.jpeg',
    '../../IMAGENES/Productos/Gorras/gorra-heritage.jpeg',
  ],
};

function shuffleArray(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function initTileSlideshow() {
  const tiles = document.querySelectorAll('.tile[data-tile-images]');
  if (!tiles.length) return; // no estamos en index.html

  tiles.forEach(tile => {
    const setKey = tile.dataset.tileImages;
    const images = shuffleArray(TILE_IMAGE_SETS[setKey] || []);
    const layers = tile.querySelectorAll('.tile-bg');
    if (!images.length || layers.length < 2) return;

    let photoIndex = 0;
    let activeLayer = 0;

    const showPhoto = (i, tries = 0) => {
      if (tries >= images.length) return; // ninguna foto de esta categoría existe todavía
      const nextLayer = layers[(activeLayer + 1) % 2];
      const curLayer = layers[activeLayer];
      nextLayer.onload = () => {
        nextLayer.classList.add('visible');
        curLayer.classList.remove('visible');
        activeLayer = (activeLayer + 1) % 2;
      };
      nextLayer.onerror = () => {
        const next = (i + 1) % images.length;
        photoIndex = next;
        showPhoto(next, tries + 1);
      };
      nextLayer.src = images[i];
    };

    showPhoto(photoIndex);
    setInterval(() => {
      photoIndex = (photoIndex + 1) % images.length;
      showPhoto(photoIndex);
    }, 4000);
  });
}

// ============================================================
// 📏 GUÍA DE TALLAS (modal global)
// ============================================================
function buildSizeGuideModal() {
  if (document.getElementById('sizeGuideModal')) return;

  const overlay = document.createElement('div');
  overlay.id = 'sizeGuideOverlay';
  overlay.className = 'size-guide-overlay';
  overlay.onclick = closeSizeGuide;

  const modal = document.createElement('div');
  modal.id = 'sizeGuideModal';
  modal.className = 'size-guide-modal';
  modal.innerHTML = `
    <button class="modal-close" onclick="closeSizeGuide()" aria-label="Cerrar"><i class="fas fa-times"></i></button>
    <h3><i class="fas fa-ruler-combined"></i> Guía de Tallas</h3>
    <div class="size-guide-tabs">
      <button class="sg-tab active" onclick="switchSizeGuideTab('superior', this)">Parte Superior</button>
      <button class="sg-tab" onclick="switchSizeGuideTab('inferior', this)">Parte Inferior</button>
    </div>
    <div class="size-guide-panel active" id="sgSuperior">
      <table>
        <thead><tr><th>Talla</th><th>Pecho (cm)</th><th>Largo (cm)</th><th>Hombro (cm)</th></tr></thead>
        <tbody>
          <tr><td>S</td><td>92–96</td><td>68</td><td>44</td></tr>
          <tr><td>M</td><td>97–101</td><td>70</td><td>46</td></tr>
          <tr><td>L</td><td>102–106</td><td>72</td><td>48</td></tr>
          <tr><td>XL</td><td>107–112</td><td>74</td><td>50</td></tr>
          <tr><td>XXL</td><td>113–118</td><td>76</td><td>52</td></tr>
        </tbody>
      </table>
    </div>
    <div class="size-guide-panel" id="sgInferior">
      <table>
        <thead><tr><th>Talla</th><th>Cintura (cm)</th><th>Cadera (cm)</th><th>Largo (cm)</th></tr></thead>
        <tbody>
          <tr><td>S</td><td>76–80</td><td>92–96</td><td>100</td></tr>
          <tr><td>M</td><td>81–85</td><td>97–101</td><td>102</td></tr>
          <tr><td>L</td><td>86–91</td><td>102–107</td><td>104</td></tr>
          <tr><td>XL</td><td>92–97</td><td>108–113</td><td>106</td></tr>
          <tr><td>XXL</td><td>98–104</td><td>114–120</td><td>108</td></tr>
        </tbody>
      </table>
    </div>
    <p class="size-guide-tip"><i class="fas fa-info-circle"></i> Medidas referenciales. Si estás entre dos tallas, te recomendamos elegir la más grande.</p>`;

  document.body.appendChild(overlay);
  document.body.appendChild(modal);
}

function openSizeGuide() {
  document.getElementById('sizeGuideOverlay')?.classList.add('open');
  document.getElementById('sizeGuideModal')?.classList.add('open');
}
function closeSizeGuide() {
  document.getElementById('sizeGuideOverlay')?.classList.remove('open');
  document.getElementById('sizeGuideModal')?.classList.remove('open');
}
function switchSizeGuideTab(tab, btn) {
  document.querySelectorAll('.sg-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.size-guide-panel').forEach(p => p.classList.remove('active'));
  document.getElementById(tab === 'superior' ? 'sgSuperior' : 'sgInferior').classList.add('active');
}

// ============================================================
// 👤 INICIAR SESIÓN / CREAR CUENTA (modal global, solo interfaz por ahora
// — no hay backend de usuarios; al enviar el formulario se muestra un
// aviso. Reemplazar handleLoginSubmit() cuando exista autenticación real.)
// ============================================================
function buildLoginModal() {
  if (document.getElementById('loginModal')) return;

  const overlay = document.createElement('div');
  overlay.id = 'loginOverlay';
  overlay.className = 'size-guide-overlay';
  overlay.onclick = closeLoginModal;

  const modal = document.createElement('div');
  modal.id = 'loginModal';
  modal.className = 'size-guide-modal login-modal';
  modal.innerHTML = `
    <button class="modal-close" onclick="closeLoginModal()" aria-label="Cerrar"><i class="fas fa-times"></i></button>
    <h3><i class="fas fa-user"></i> <span id="loginModalTitle">Inicia sesión</span></h3>
    <div class="size-guide-tabs">
      <button class="sg-tab active" type="button" onclick="switchLoginTab('signin', this)">Iniciar sesión</button>
      <button class="sg-tab" type="button" onclick="switchLoginTab('signup', this)">Crear cuenta</button>
    </div>
    <form class="login-form" id="loginForm" onsubmit="return handleLoginSubmit(event)" novalidate>
      <label class="login-field" id="loginNameField" hidden>
        <span>Nombre</span>
        <input type="text" id="loginName" placeholder="Tu nombre" maxlength="40" autocomplete="given-name"/>
      </label>
      <label class="login-field">
        <span>Correo electrónico</span>
        <input type="email" id="loginEmail" placeholder="tucorreo@ejemplo.com" required autocomplete="email"/>
      </label>
      <label class="login-field">
        <span>Contraseña</span>
        <input type="password" id="loginPassword" placeholder="••••••••" required minlength="6" autocomplete="current-password"/>
      </label>
      <p class="login-error" id="loginError" role="alert" hidden></p>
      <button type="submit" class="btn btn-primary login-submit"><i class="fas fa-right-to-bracket"></i> Iniciar sesión</button>
    </form>
    <p class="login-hint">Al continuar aceptas los Términos y la Política de Privacidad de DERECK.</p>`;

  document.body.appendChild(overlay);
  document.body.appendChild(modal);
}

function openLoginModal() {
  buildLoginModal();
  switchLoginTab('signin', document.querySelector('#loginModal .sg-tab'));  // siempre abre en "Iniciar sesión"
  document.getElementById('loginOverlay')?.classList.add('open');
  document.getElementById('loginModal')?.classList.add('open');
}
function closeLoginModal() {
  document.getElementById('loginOverlay')?.classList.remove('open');
  document.getElementById('loginModal')?.classList.remove('open');
}
function switchLoginTab(tab, btn) {
  const modal = document.getElementById('loginModal');
  if (!modal || !btn) return;
  const signup = tab === 'signup';
  modal.dataset.mode = signup ? 'signup' : 'signin';
  modal.querySelectorAll('.sg-tab').forEach(b => b.classList.toggle('active', b === btn));
  document.getElementById('loginModalTitle').textContent = signup ? 'Crea tu cuenta' : 'Inicia sesión';
  document.querySelector('#loginForm .login-submit').innerHTML = signup
    ? '<i class="fas fa-user-plus"></i> Crear cuenta'
    : '<i class="fas fa-right-to-bracket"></i> Iniciar sesión';
  document.getElementById('loginNameField').hidden = !signup;
  document.getElementById('loginPassword').autocomplete = signup ? 'new-password' : 'current-password';
  const err = document.getElementById('loginError'); err.hidden = true; err.textContent = '';
}
// La lógica de cuentas vive en JS/cuenta.js (handleAuthSubmit)
function handleLoginSubmit(e) {
  e.preventDefault();
  handleAuthSubmit(e);
  return false;
}

// ============================================================
// 📝 ESCRIBIR UNA RESEÑA (modal global, estilo tienda grande)
// Guarda por ahora en localStorage (dereckReviews). Cuando exista
// backend/base de datos real, reemplazar saveReview() por un POST.
// ============================================================
let __reviewSelectedStars = 0;
let __reviewPhotoDataUrl = null;
let __reviewSelectedFit = null;

function setReviewFit(fit, btn) {
  __reviewSelectedFit = fit;
  document.querySelectorAll('#reviewFitRow .review-fit-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
}

function buildReviewModal() {
  if (document.getElementById('reviewModal')) return;

  const overlay = document.createElement('div');
  overlay.id = 'reviewOverlay';
  overlay.className = 'size-guide-overlay';
  overlay.onclick = closeReviewModal;

  const modal = document.createElement('div');
  modal.id = 'reviewModal';
  modal.className = 'size-guide-modal review-modal';
  modal.innerHTML = `
    <button class="modal-close" onclick="closeReviewModal()" aria-label="Cerrar"><i class="fas fa-times"></i></button>
    <div class="review-modal-head">
      <div class="review-modal-img" id="reviewModalImg"><i class="fas fa-image"></i></div>
      <div>
        <h3>Mi reseña</h3>
        <p id="reviewModalProductName"></p>
      </div>
    </div>

    <p class="review-required-note">Los campos obligatorios están marcados con *</p>

    <label class="review-label">Calificación general*</label>
    <div class="review-stars-picker" id="reviewStarsPicker">
      ${[1,2,3,4,5].map(n => `<button type="button" class="rs-star" data-n="${n}" onclick="setReviewStar(${n})"><i class="far fa-star"></i></button>`).join('')}
    </div>
    <p class="review-stars-hint" id="reviewStarsHint">Toca una estrella para calificar</p>

    <label class="review-label" for="reviewText">Comparte más detalles</label>
    <textarea id="reviewText" class="review-textarea" placeholder="Ejemplo: Compré este producto el mes pasado y me encanta..." rows="4"></textarea>

    <label class="review-label" for="reviewPhrase">Tu opinión en una frase</label>
    <input type="text" id="reviewPhrase" class="review-input" placeholder="Ejemplo: ¡Excelente calidad!" maxlength="80"/>

    <label class="review-label" for="reviewerName">Tu nombre (opcional)</label>
    <input type="text" id="reviewerName" class="review-input" placeholder="Ejemplo: Enrique" maxlength="40"/>

    <label class="review-label">¿Cómo te quedó la talla? (opcional)</label>
    <div class="review-fit-row" id="reviewFitRow">
      <button type="button" class="review-fit-btn" data-fit="pequena" onclick="setReviewFit('pequena', this)">Pequeña</button>
      <button type="button" class="review-fit-btn" data-fit="fiel" onclick="setReviewFit('fiel', this)">Fiel a la talla</button>
      <button type="button" class="review-fit-btn" data-fit="grande" onclick="setReviewFit('grande', this)">Grande</button>
    </div>

    <label class="review-label">Agrega una foto (opcional)</label>
    <label class="review-photo-upload" id="reviewPhotoUpload">
      <input type="file" id="reviewPhotoInput" accept="image/*" onchange="handleReviewPhotoChange(event)" hidden/>
      <div class="review-photo-placeholder" id="reviewPhotoPlaceholder">
        <i class="fas fa-camera"></i>
        <span>Toca para subir una foto de tu compra</span>
      </div>
      <img id="reviewPhotoPreview" class="review-photo-preview" style="display:none" alt="Foto de la reseña"/>
    </label>

    <button type="button" class="btn btn-primary btn-full review-submit-btn" onclick="submitReview()">Publicar reseña</button>`;

  document.body.appendChild(overlay);
  document.body.appendChild(modal);
}

function openReviewModal() {
  if (!currentProduct) return;
  buildReviewModal();

  // Reset del formulario
  __reviewSelectedStars = 0;
  __reviewPhotoDataUrl = null;
  __reviewSelectedFit = null;
  document.getElementById('reviewText').value = '';
  document.getElementById('reviewPhrase').value = '';
  document.getElementById('reviewerName').value = '';
  document.getElementById('reviewPhotoInput').value = '';
  document.getElementById('reviewPhotoPreview').style.display = 'none';
  document.getElementById('reviewPhotoPlaceholder').style.display = 'flex';
  document.querySelectorAll('#reviewFitRow .review-fit-btn').forEach(b => b.classList.remove('selected'));
  paintReviewStars(0);
  document.getElementById('reviewStarsHint').textContent = 'Toca una estrella para calificar';

  document.getElementById('reviewModalProductName').textContent = currentProduct.name;
  const imgWrap = document.getElementById('reviewModalImg');
  if (currentProduct.imgSrc) {
    imgWrap.innerHTML = `<img src="${currentProduct.imgSrc}" alt="${currentProduct.name}"/>`;
  } else {
    imgWrap.innerHTML = `<i class="fas fa-image"></i>`;
  }

  document.getElementById('reviewOverlay').classList.add('open');
  document.getElementById('reviewModal').classList.add('open');
}

function closeReviewModal() {
  document.getElementById('reviewOverlay')?.classList.remove('open');
  document.getElementById('reviewModal')?.classList.remove('open');
}

function setReviewStar(n) {
  __reviewSelectedStars = n;
  paintReviewStars(n);
  const labels = ['', 'Muy malo', 'Malo', 'Normal', 'Bueno', 'Excelente'];
  document.getElementById('reviewStarsHint').textContent = `${n} de 5 estrellas seleccionadas. El producto es ${labels[n]}.`;
}

function paintReviewStars(n) {
  document.querySelectorAll('#reviewStarsPicker .rs-star').forEach(btn => {
    const val = parseInt(btn.dataset.n, 10);
    btn.classList.toggle('selected', val <= n);
    btn.innerHTML = val <= n ? '<i class="fas fa-star"></i>' : '<i class="far fa-star"></i>';
  });
}

function handleReviewPhotoChange(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    __reviewPhotoDataUrl = reader.result;
    const preview = document.getElementById('reviewPhotoPreview');
    preview.src = __reviewPhotoDataUrl;
    preview.style.display = 'block';
    document.getElementById('reviewPhotoPlaceholder').style.display = 'none';
  };
  reader.readAsDataURL(file);
}

function submitReview() {
  if (!currentProduct) return;
  if (__reviewSelectedStars === 0) {
    document.getElementById('reviewStarsHint').textContent = 'Selecciona una calificación para continuar *';
    document.getElementById('reviewStarsHint').classList.add('error');
    return;
  }

  const review = {
    rating: __reviewSelectedStars,
    text: document.getElementById('reviewText').value.trim(),
    phrase: document.getElementById('reviewPhrase').value.trim(),
    reviewerName: document.getElementById('reviewerName').value.trim(),
    fit: __reviewSelectedFit,
    photo: __reviewPhotoDataUrl,
    date: new Date().toISOString()
  };

  saveReview(currentProduct.name, review);
  refreshProductRatingUI(currentProduct.name);
  closeReviewModal();
  showReviewToast();
}

function showReviewToast() {
  let toast = document.getElementById('reviewToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'reviewToast';
    toast.className = 'review-toast';
    document.body.appendChild(toast);
  }
  toast.innerHTML = `<i class="fas fa-check-circle"></i> ¡Gracias por tu reseña!`;
  toast.classList.add('show');
  clearTimeout(window.__reviewToastTimer);
  window.__reviewToastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

// ============================================================
// 🛒 "PRODUCTO AGREGADO A TU CARRO" (confirmación estilo Falabella)
// ============================================================
let __addedCartIndex = null;

function buildAddedToCartModal() {
  if (document.getElementById('addedCartModal')) return;

  const overlay = document.createElement('div');
  overlay.id = 'addedCartOverlay';
  overlay.className = 'size-guide-overlay';
  overlay.onclick = closeAddedToCartModal;

  const modal = document.createElement('div');
  modal.id = 'addedCartModal';
  modal.className = 'added-cart-modal';
  modal.innerHTML = `
    <div class="added-cart-head">
      <div class="added-cart-check"><i class="fas fa-check-circle"></i></div>
      <h3>Producto agregado a tu Carro</h3>
      <button class="added-cart-close" onclick="closeAddedToCartModal()" aria-label="Cerrar"><i class="fas fa-times"></i></button>
    </div>
    <div class="added-cart-body">
      <div class="added-cart-img" id="addedCartImg"><i class="fas fa-image"></i></div>
      <div class="added-cart-info">
        <p class="added-cart-cat" id="addedCartCat"></p>
        <p class="added-cart-name" id="addedCartName"></p>
      </div>
      <div class="added-cart-price" id="addedCartPrice"></div>
      <div class="added-cart-qty-wrap">
        <div class="added-cart-qty">
          <button type="button" onclick="adjustAddedToCartQty(-1)" aria-label="Quitar uno"><i class="fas fa-minus"></i></button>
          <span id="addedCartQty">1</span>
          <button type="button" onclick="adjustAddedToCartQty(1)" aria-label="Agregar uno"><i class="fas fa-plus"></i></button>
        </div>
        <p class="added-cart-max">Máximo ${MAX_CART_QTY} unidades.</p>
      </div>
    </div>
    <div class="added-cart-footer">
      <button type="button" class="added-cart-continue" onclick="closeAddedToCartModal()">Seguir comprando</button>
      <button type="button" class="btn btn-primary" onclick="goToCartFromAdded()">Ir al Carro</button>
    </div>`;

  document.body.appendChild(overlay);
  document.body.appendChild(modal);
}

function showAddedToCartModal(index) {
  buildAddedToCartModal();
  __addedCartIndex = index;
  const item = cart[index];
  if (!item) return;

  const imgWrap = document.getElementById('addedCartImg');
  imgWrap.innerHTML = item.img ? `<img src="${item.img}" alt="${item.name}"/>` : '<i class="fas fa-image"></i>';

  document.getElementById('addedCartCat').textContent = (item.category || 'DERECK').toUpperCase();
  document.getElementById('addedCartName').textContent = item.name;

  const priceEl = document.getElementById('addedCartPrice');
  if (item.original && item.original > item.price) {
    const pct = Math.round((1 - item.price / item.original) * 100);
    priceEl.innerHTML = `<strong>S/ ${item.price.toFixed(2)}</strong> <span class="acp-badge">-${pct}%</span> <s class="acp-original">S/ ${parseFloat(item.original).toFixed(2)}</s>`;
  } else {
    priceEl.innerHTML = `<strong>S/ ${item.price.toFixed(2)}</strong>`;
  }

  document.getElementById('addedCartQty').textContent = item.qty;

  document.getElementById('addedCartOverlay').classList.add('open');
  document.getElementById('addedCartModal').classList.add('open');
}

function adjustAddedToCartQty(delta) {
  if (__addedCartIndex === null) return;
  const item = cart[__addedCartIndex];
  if (!item) return;
  item.qty = Math.min(MAX_CART_QTY, Math.max(1, item.qty + delta));
  document.getElementById('addedCartQty').textContent = item.qty;
  saveCart();
  updateCartBadge();
}

function closeAddedToCartModal() {
  document.getElementById('addedCartOverlay')?.classList.remove('open');
  document.getElementById('addedCartModal')?.classList.remove('open');
  __addedCartIndex = null;
}

function goToCartFromAdded() {
  closeAddedToCartModal();
  openCart();
}
