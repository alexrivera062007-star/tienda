/* ===== DERECK CUENTA.JS =====
   Cuentas de clientes + botón "Mi cuenta" del header y su panel.

   ⚠️ IMPORTANTE: el proyecto todavía NO tiene backend. Las cuentas se guardan
   en el navegador (localStorage), igual que ya se hace con el carrito, los
   favoritos y las reseñas. Sirve para la demo y para que el sitio se comporte
   como si hubiera registro (por ejemplo, el 10% OFF de bienvenida), pero NO es
   seguridad real: cualquiera con acceso a ese navegador puede ver esos datos.
   Cuando exista backend, reemplaza registerAccount() y loginAccount() por
   llamadas al servidor (la contraseña nunca debe procesarse en el cliente).

   Claves de localStorage:
     dereckAccounts -> todas las cuentas creadas en este navegador
     dereckUser     -> la sesión actual ({ name, email })

   Estados de "Mi cuenta":
   - Visitante: explica que el área es para clientes registrados.
   - Cliente registrado: saludo, accesos a su cuenta y cerrar sesión. */

const ACCOUNT_USER_KEY = 'dereckUser';
let __accountLastFocus = null;

function getCurrentUser() {
  try {
    const u = JSON.parse(localStorage.getItem(ACCOUNT_USER_KEY) || 'null');
    return u && u.email ? u : null;
  } catch (e) { return null; }
}

function setCurrentUser(user) {
  if (!user || !user.email) return;
  localStorage.setItem(ACCOUNT_USER_KEY, JSON.stringify({ name: user.name || '', email: user.email }));
  updateAccountUI();
}

function logoutUser() {
  localStorage.removeItem(ACCOUNT_USER_KEY);
  closeAccountPanel();
  updateAccountUI();
  if (typeof showToast === 'function') showToast('Cerraste sesión');
}

// Todo lo que viene del usuario y se inserta como HTML pasa por aquí
function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Nombre corto para el header: "Enrique", o la parte del correo antes de la @
function accountFirstName(user) {
  const base = (user.name || user.email.split('@')[0] || '').trim();
  return base.split(/\s+/)[0] || 'Mi cuenta';
}

// Header: con sesión iniciada, "Inicia sesión" sobra y "Mi cuenta" saluda
function updateAccountUI() {
  const user = getCurrentUser();
  const label = document.getElementById('accountLabel');
  if (label) label.textContent = user ? 'Hola, ' + accountFirstName(user) : 'Mi cuenta';
  const loginBtn = document.querySelector('.header-actions .login-btn');
  if (loginBtn) loginBtn.hidden = !!user;
  document.getElementById('accountBtn')?.setAttribute('aria-label', user ? 'Mi cuenta de ' + accountFirstName(user) : 'Mi cuenta');
  if (document.getElementById('accountModal')?.classList.contains('open')) renderAccountPanel();
  if (typeof renderMemberOffer === 'function') renderMemberOffer();   // 10% OFF: solo con sesión (JS/bienvenida.js)
}

function buildAccountPanel() {
  if (document.getElementById('accountModal')) return;

  const overlay = document.createElement('div');
  overlay.id = 'accountOverlay';
  overlay.className = 'size-guide-overlay';
  overlay.onclick = closeAccountPanel;

  const modal = document.createElement('div');
  modal.id = 'accountModal';
  modal.className = 'size-guide-modal account-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'accountModalTitle');

  document.body.appendChild(overlay);
  document.body.appendChild(modal);
}

function renderAccountPanel() {
  const modal = document.getElementById('accountModal');
  if (!modal) return;
  const user = getCurrentUser();
  const favCount = (typeof wishlist !== 'undefined' && wishlist.length) || 0;

  const shortcuts = `
    <li><button type="button" class="account-row" onclick="accountOpen('wishlist')">
      <i class="fas fa-heart" aria-hidden="true"></i><span>Mis favoritos</span>
      <em class="account-row-meta">${favCount}</em>
    </button></li>
    <li><button type="button" class="account-row" onclick="accountOpen('cart')">
      <i class="fas fa-cart-shopping" aria-hidden="true"></i><span>Mi carrito</span>
    </button></li>`;

  const close = `<button type="button" class="modal-close" onclick="closeAccountPanel()" aria-label="Cerrar"><i class="fas fa-times"></i></button>`;

  if (!user) {
    modal.innerHTML = `
      ${close}
      <h3 id="accountModalTitle"><i class="fas fa-user"></i> Mi cuenta</h3>
      <p class="account-lead">Esta área es para clientes registrados. Inicia sesión para ver tus pedidos, tus datos y tus direcciones.</p>
      <div class="account-cta">
        <button type="button" class="btn btn-primary btn-full" onclick="accountGoLogin('signin')"><i class="fas fa-right-to-bracket"></i> Iniciar sesión</button>
        <button type="button" class="btn account-btn-secondary btn-full" onclick="accountGoLogin('signup')"><i class="fas fa-user-plus"></i> Crear cuenta</button>
      </div>
      <ul class="account-list">${shortcuts}</ul>`;
    return;
  }

  const soon = (icon, text) => `
    <li><button type="button" class="account-row is-soon" disabled>
      <i class="${icon}" aria-hidden="true"></i><span>${text}</span><em class="account-row-soon">Próximamente</em>
    </button></li>`;

  modal.innerHTML = `
    ${close}
    <div class="account-user">
      <span class="account-avatar" aria-hidden="true">${escapeHtml(accountFirstName(user).charAt(0).toUpperCase())}</span>
      <div>
        <h3 id="accountModalTitle">Hola, ${escapeHtml(accountFirstName(user))}</h3>
        <p class="account-email">${escapeHtml(user.email)}</p>
      </div>
    </div>
    <ul class="account-list">
      ${soon('fas fa-box', 'Mis pedidos')}
      ${soon('fas fa-id-card', 'Mis datos')}
      ${soon('fas fa-location-dot', 'Mis direcciones')}
      ${shortcuts}
    </ul>
    <button type="button" class="account-logout" onclick="logoutUser()"><i class="fas fa-right-from-bracket"></i> Cerrar sesión</button>`;
}

function openAccountPanel() {
  buildAccountPanel();
  renderAccountPanel();
  __accountLastFocus = document.activeElement;
  document.getElementById('accountOverlay')?.classList.add('open');
  document.getElementById('accountModal')?.classList.add('open');
  document.getElementById('accountBtn')?.setAttribute('aria-expanded', 'true');
  document.querySelector('#accountModal .modal-close')?.focus({ preventScroll: true });
}

function closeAccountPanel() {
  document.getElementById('accountOverlay')?.classList.remove('open');
  document.getElementById('accountModal')?.classList.remove('open');
  document.getElementById('accountBtn')?.setAttribute('aria-expanded', 'false');
  if (__accountLastFocus && document.contains(__accountLastFocus)) __accountLastFocus.focus({ preventScroll: true });
  __accountLastFocus = null;
}

function accountGoLogin(tab) {
  closeAccountPanel();
  if (typeof openLoginModal !== 'function') return;
  openLoginModal();
  if (tab === 'signup') {
    const tabBtn = document.querySelectorAll('#loginModal .sg-tab')[1];
    if (tabBtn && typeof switchLoginTab === 'function') switchLoginTab('signup', tabBtn);
  }
}

function accountOpen(what) {
  closeAccountPanel();
  if (what === 'wishlist' && typeof openWishlist === 'function') openWishlist();
  if (what === 'cart' && typeof openCart === 'function') openCart();
}

// ---------- Cuentas (localStorage) ----------
const ACCOUNTS_KEY = 'dereckAccounts';

function readAccounts() {
  try { return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}') || {}; } catch (e) { return {}; }
}

// SHA-256 con sal. Si el navegador no ofrece crypto.subtle (p. ej. http en una IP de la red local)
// se usa un respaldo simple: es solo para el demo, no protege nada de verdad.
async function hashPassword(password, salt) {
  const text = salt + ':' + password;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return 'x' + hashStr(text).toString(16);
}

function randomSalt() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function registerAccount({ name, email, password }) {
  if (!name) return { ok: false, error: 'Escribe tu nombre.' };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: 'Ingresa un correo válido.' };
  if (password.length < 6) return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
  const accounts = readAccounts();
  if (accounts[email]) return { ok: false, error: 'Ya existe una cuenta con ese correo. Inicia sesión.' };
  const salt = randomSalt();
  accounts[email] = { name, email, salt, hash: await hashPassword(password, salt), createdAt: Date.now() };
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  return { ok: true, user: { name, email } };
}

async function loginAccount({ email, password }) {
  const acc = readAccounts()[email];
  // mismo mensaje si el correo no existe o la contraseña falla (no revela cuál fue)
  if (!acc || acc.hash !== await hashPassword(password, acc.salt)) return { ok: false, error: 'Correo o contraseña incorrectos.' };
  return { ok: true, user: { name: acc.name, email: acc.email } };
}

// Envío del formulario del modal (pestañas "Iniciar sesión" / "Crear cuenta")
async function handleAuthSubmit() {
  const modal = document.getElementById('loginModal');
  const signup = modal?.dataset.mode === 'signup';
  const submit = document.querySelector('#loginForm .login-submit');
  const errBox = document.getElementById('loginError');
  const data = {
    name: document.getElementById('loginName').value.trim(),
    email: document.getElementById('loginEmail').value.trim().toLowerCase(),
    password: document.getElementById('loginPassword').value,
  };

  errBox.hidden = true;
  submit.disabled = true;
  const result = signup ? await registerAccount(data) : await loginAccount(data);
  submit.disabled = false;

  if (!result.ok) { errBox.textContent = result.error; errBox.hidden = false; return; }

  document.getElementById('loginForm').reset();
  closeLoginModal();
  setCurrentUser(result.user);
  if (signup) {
    // el cartel entra cuando el modal ya terminó de cerrarse, para que no choquen las animaciones
    setTimeout(() => showWelcomeCard(result.user), 380);
  } else if (typeof showToast === 'function') {
    showToast('Hola, ' + accountFirstName(result.user));
  }
}

function initAccount() {
  updateAccountUI();
  document.getElementById('accountBtn')?.setAttribute('aria-expanded', 'false');
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.getElementById('accountModal')?.classList.contains('open')) closeAccountPanel();
  });
  // si se inicia/cierra sesión en otra pestaña, esta se actualiza
  window.addEventListener('storage', (e) => { if (e.key === ACCOUNT_USER_KEY) updateAccountUI(); });
}
