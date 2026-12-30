/* ===== DERECK MENU.JS =====
   Menú principal (panel lateral). Se construye desde aquí para que las
   10 páginas compartan UNA sola definición: si cambia una ruta, se edita
   solo este archivo (antes había que tocar 10 HTML y se desincronizaban).

   Todas las rutas son relativas a las carpetas HTML/Panel_Principal y
   HTML/Categorias, que son hermanas: desde cualquiera de las dos,
   "../Carpeta/archivo.html" apunta al lugar correcto. */

const MENU_HOME = '../Panel_Principal/index.html';

const MENU_FEATURED = [
  { key: 'nuevos',  label: 'Nuevos',  href: MENU_HOME + '?vista=nuevos#nuevos' },
  { key: 'ofertas.html', label: 'Ofertas', href: '../Categorias/ofertas.html', accent: true },
];

// key = nombre del archivo; es lo que se compara con la página actual
const MENU_COLLECTIONS = [
  { key: 'jeans.html',      label: 'Jeans' },
  { key: 'buzos.html',      label: 'Buzos' },
  { key: 'polos.html',      label: 'Polos' },
  { key: 'poleras.html',    label: 'Poleras' },
  { key: 'casacas.html',    label: 'Casacas' },
  { key: 'shorts.html',     label: 'Shorts' },
  { key: 'zapatillas.html', label: 'Zapatillas' },
  { key: 'gorras.html',     label: 'Gorras' },
].map(c => ({ ...c, href: '../Categorias/' + c.key }));

const MENU_INFO = [
  { key: 'inicio',   label: 'Inicio',   href: MENU_HOME },
  { key: 'nosotros', label: 'Nosotros', href: MENU_HOME + '#nosotros' },
  { key: 'contacto', label: 'Contacto', href: '#contacto' }, // el footer existe en todas las páginas
];

const MENU_SOCIAL = [
  { label: 'WhatsApp',  icon: 'fab fa-whatsapp',  href: 'https://wa.me/51970530749' },
  { label: 'Instagram', icon: 'fab fa-instagram', href: 'https://www.instagram.com/aleripa_' },
  { label: 'TikTok',    icon: 'fab fa-tiktok',    href: 'https://www.tiktok.com/@aleripa_' },
];

let __menuLastFocus = null;

// Clave de la página en la que estamos, para marcar el enlace actual
function getCurrentRouteKey() {
  const file = location.pathname.split('/').pop().toLowerCase();
  if (file === 'index.html' || file === '') {
    return new URLSearchParams(location.search).get('vista') === 'nuevos' ? 'nuevos' : 'inicio';
  }
  return file;
}

function updateMainMenuCurrent() {
  const current = getCurrentRouteKey();
  document.querySelectorAll('#mainMenu [data-route]').forEach(a => {
    if (a.dataset.route === current) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function buildMainMenu() {
  const nav = document.getElementById('mainMenu');
  if (!nav || nav.dataset.built) return;
  nav.dataset.built = 'true';

  let i = 0; // índice para la entrada escalonada (--i)
  const item = (cls, a) => `<li class="mm-item" style="--i:${i++}"><a class="${cls}" href="${a.href}" data-route="${a.key}">${a.label}</a></li>`;

  nav.innerHTML = `
    <div class="mm-head">
      <a class="mm-brand" href="${MENU_HOME}" aria-label="DRK Estilo Urbano — Inicio"><img src="../../IMAGENES/Logo/logo-drk-blanco.png" alt="DRK Estilo Urbano"/></a>
      <button type="button" class="mm-close" aria-label="Cerrar menú"><i class="fas fa-xmark" aria-hidden="true"></i></button>
    </div>

    <div class="mm-body">
      <ul class="mm-featured">
        ${MENU_FEATURED.map(a => item('mm-feature' + (a.accent ? ' mm-feature--accent' : ''), a)).join('')}
      </ul>

      <section class="mm-section" aria-labelledby="mmColLabel">
        <h2 class="mm-label mm-item" style="--i:${i++}" id="mmColLabel">Colecciones</h2>
        <ul class="mm-collections">
          ${MENU_COLLECTIONS.map(a => item('mm-collection', a)).join('')}
        </ul>
      </section>

      <ul class="mm-info">
        ${MENU_INFO.map(a => item('mm-secondary', a)).join('')}
      </ul>
    </div>

    <div class="mm-foot mm-item" style="--i:${i++}">
      <button type="button" class="mm-login"><i class="fas fa-user" aria-hidden="true"></i> Inicia sesión</button>
      <div class="mm-social">
        ${MENU_SOCIAL.map(s => `<a href="${s.href}" target="_blank" rel="noopener" aria-label="${s.label}"><i class="${s.icon}" aria-hidden="true"></i></a>`).join('')}
      </div>
    </div>`;

  updateMainMenuCurrent();
}

function isMainMenuOpen() {
  return document.getElementById('mainMenu')?.classList.contains('open');
}

function openMainMenu() {
  const nav = document.getElementById('mainMenu');
  if (!nav) return;
  __menuLastFocus = document.activeElement;
  nav.classList.add('open');
  document.getElementById('menuOverlay')?.classList.add('open');
  document.body.classList.add('menu-open');
  document.getElementById('hamburgerBtn')?.setAttribute('aria-expanded', 'true');
  nav.querySelector('.mm-close')?.focus({ preventScroll: true });
}

function closeMainMenu() {
  if (!isMainMenuOpen()) return;
  document.getElementById('mainMenu')?.classList.remove('open');
  document.getElementById('menuOverlay')?.classList.remove('open');
  document.body.classList.remove('menu-open');
  const btn = document.getElementById('hamburgerBtn');
  btn?.setAttribute('aria-expanded', 'false');
  // devuelve el foco a quien abrió el menú (accesibilidad con teclado)
  (__menuLastFocus && document.contains(__menuLastFocus) ? __menuLastFocus : btn)?.focus({ preventScroll: true });
  __menuLastFocus = null;
}

function initMainMenu() {
  const nav = document.getElementById('mainMenu');
  if (!nav) return;
  buildMainMenu();

  document.getElementById('hamburgerBtn')?.addEventListener('click', openMainMenu);
  document.getElementById('menuOverlay')?.addEventListener('click', closeMainMenu);
  nav.querySelector('.mm-close')?.addEventListener('click', closeMainMenu);

  // Cualquier enlace interno cierra el menú; la navegación la resuelve main.js
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a[href]')) closeMainMenu();
  });

  nav.querySelector('.mm-login')?.addEventListener('click', () => {
    closeMainMenu();
    if (typeof openLoginModal === 'function') openLoginModal();
  });

  document.addEventListener('keydown', (e) => {
    if (!isMainMenuOpen()) return;
    if (e.key === 'Escape') { closeMainMenu(); return; }
    if (e.key !== 'Tab') return;
    // el foco no puede escapar del panel mientras está abierto
    const f = nav.querySelectorAll('a[href], button:not([disabled])');
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}
