/* ===== DERECK BIENVENIDA.JS =====
   Oferta "10% OFF EN TU PRIMERA COMPRA" — SOLO para clientes registrados.

   Dos piezas, ambas dependen de la sesión (getCurrentUser, en JS/cuenta.js):

   1) renderMemberOffer()  -> el bloque fijo encima del footer. Un visitante NO lo
      ve: no existe en la página hasta que alguien inicia sesión o se registra, y
      desaparece al cerrar sesión. Se revela con una animación cuando entra en pantalla.

   2) showWelcomeCard(user) -> cartel de un solo uso que sube desde abajo justo
      después de CREAR la cuenta (el bloque fijo queda abajo de la página y quien
      acaba de registrarse no lo vería). Se cierra solo a los 16 s o con la X.

   El código del cupón se calcula con el correo: la misma persona siempre ve el mismo. */

const MEMBER_OFFER_ID = 'memberOffer';
const WELCOME_CARD_ID = 'welcomeCard';
const WELCOME_AUTO_CLOSE_MS = 16000;

function couponCodeFor(email) {
  return 'DERECK10-' + (hashStr(email.toLowerCase()) % 9000 + 1000);
}

// Copia el código y confirma en el mismo botón (sin toast extra)
async function copyOfferCode(btn, code) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(code);
    ok = true;
  } catch (e) {
    // respaldo para http o navegadores sin Clipboard API
    const ta = document.createElement('textarea');
    ta.value = code;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    ta.remove();
  }
  const label = btn.querySelector('span');
  if (!ok) { label.textContent = 'Cópialo a mano'; return; }
  btn.classList.add('is-copied');
  label.textContent = 'Copiado';
  clearTimeout(btn._resetTimer);
  btn._resetTimer = setTimeout(() => { btn.classList.remove('is-copied'); label.textContent = 'Copiar código'; }, 2000);
}

const COPY_BTN = (code, cls) =>
  `<button type="button" class="${cls}" onclick="copyOfferCode(this, '${code}')"><i class="fas fa-copy" aria-hidden="true"></i><span>Copiar código</span></button>`;

// ---------- 1) Bloque fijo encima del footer ----------
function renderMemberOffer() {
  const user = getCurrentUser();
  const current = document.getElementById(MEMBER_OFFER_ID);

  if (!user) { current?.remove(); return; }                 // visitante: no hay nada que mostrar
  if (current && current.dataset.email === user.email) return;
  current?.remove();

  const footer = document.querySelector('.footer');
  if (!footer) return;

  const code = couponCodeFor(user.email);
  const section = document.createElement('section');
  section.id = MEMBER_OFFER_ID;
  section.className = 'member-offer';
  section.dataset.email = user.email;
  section.setAttribute('aria-label', 'Cupón de bienvenida');
  section.innerHTML = `
    <div class="container member-offer-inner">
      <div class="mo-copy">
        <p class="mo-greeting mo-reveal" style="--d:0">Hola, ${escapeHtml(accountFirstName(user))}. Tu cuenta ya está lista.</p>
        <h2 class="mo-title mo-reveal" style="--d:120"><span class="mo-number">10% OFF</span> <span class="mo-line">EN TU PRIMERA COMPRA</span></h2>
        <p class="mo-note mo-reveal" style="--d:240">Usa tu código personal en tu primer pedido.</p>
      </div>
      <div class="mo-ticket mo-reveal" style="--d:380">
        <span class="mo-ticket-label">Tu código</span>
        <strong class="mo-code">${code}</strong>
        ${COPY_BTN(code, 'mo-copy-btn')}
      </div>
    </div>`;
  footer.insertAdjacentElement('beforebegin', section);

  // se anima cuando el bloque entra en pantalla (una sola vez)
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some(e => e.isIntersecting)) { section.classList.add('is-visible'); io.disconnect(); }
    }, { threshold: 0.25 });
    io.observe(section);
  } else {
    section.classList.add('is-visible');
  }
}

// ---------- 2) Cartel de bienvenida (un solo uso, tras crear la cuenta) ----------
function closeWelcomeCard() {
  const card = document.getElementById(WELCOME_CARD_ID);
  if (!card) return;
  clearTimeout(card._autoClose);
  card.classList.remove('is-open');
  card.classList.add('is-closing');
  setTimeout(() => card.remove(), 450);
}

function showWelcomeCard(user) {
  document.getElementById(WELCOME_CARD_ID)?.remove();
  const code = couponCodeFor(user.email);

  const card = document.createElement('div');
  card.id = WELCOME_CARD_ID;
  card.className = 'welcome-card';
  card.setAttribute('role', 'region');
  card.setAttribute('aria-label', 'Cupón de bienvenida');
  card.setAttribute('aria-live', 'polite');
  card.innerHTML = `
    <button type="button" class="wc-close" aria-label="Cerrar" onclick="closeWelcomeCard()"><i class="fas fa-times"></i></button>
    <div class="wc-head wc-item" style="--i:0">
      <svg class="wc-check" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16"/><path d="M10.5 18.5l5 5 10-11"/></svg>
      <span>Cuenta creada. Bienvenido, ${escapeHtml(accountFirstName(user))}</span>
    </div>
    <p class="wc-offer wc-item" style="--i:1"><span class="wc-number">10% OFF</span><span class="wc-line">en tu primera compra</span></p>
    <div class="wc-code wc-item" style="--i:2">
      <div><span class="wc-code-label">Tu código</span><strong>${code}</strong></div>
      ${COPY_BTN(code, 'wc-copy')}
    </div>
    <button type="button" class="btn btn-primary wc-cta wc-item" style="--i:3" onclick="closeWelcomeCard(); document.getElementById('nuevos')?.scrollIntoView({behavior:'smooth'})">Empezar a comprar</button>`;
  document.body.appendChild(card);

  void card.offsetWidth;                       // fuerza el estado inicial antes de animar
  card.classList.add('is-open');

  // se cierra solo, salvo que la persona tenga el cursor encima o el foco dentro
  const arm = () => { clearTimeout(card._autoClose); card._autoClose = setTimeout(closeWelcomeCard, WELCOME_AUTO_CLOSE_MS); };
  const pause = () => clearTimeout(card._autoClose);
  card.addEventListener('mouseenter', pause);
  card.addEventListener('mouseleave', arm);
  card.addEventListener('focusin', pause);
  card.addEventListener('focusout', arm);
  arm();
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.getElementById(WELCOME_CARD_ID)) closeWelcomeCard();
});
