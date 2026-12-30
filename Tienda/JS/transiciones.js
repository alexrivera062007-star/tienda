/* ===== DERECK TRANSICIONES.JS =====
   Animación al cambiar de vista. Solo anima #pageContent: el header,
   el menú y el footer se quedan quietos, así se siente como el mismo
   sitio y no como una recarga.

   Uso (lo llama main.js):
     PageTransition.swap(preparar, aplicar)
       preparar() -> Promise  (p. ej. el fetch de la nueva página; corre
                              en paralelo con el fundido de salida)
       aplicar(resultado)     (cambia el contenido; luego entra la vista nueva)
     PageTransition.leaveThenGo(url)  (salida animada y navegación normal,
                                       para cuando no se puede cambiar en sitio) */

const PageTransition = (() => {
  const OUT_MS = 180; // debe coincidir con .is-leaving en transiciones.css

  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const content = () => document.getElementById('pageContent');
  const wait = (ms) => new Promise(r => setTimeout(r, ms));

  // Reinicia la animación de entrada (también la usa la carga normal vía CSS)
  function playEnter() {
    const el = content();
    if (!el || reduced()) return;
    el.style.animation = 'none';
    void el.offsetWidth; // fuerza el reflow para poder repetirla
    el.style.animation = '';
  }

  async function swap(prepare, apply) {
    const el = content();
    if (!el || reduced()) { apply(await prepare()); return; }
    el.classList.add('is-leaving');
    try {
      const [result] = await Promise.all([prepare(), wait(OUT_MS)]);
      apply(result);
    } finally {
      el.classList.remove('is-leaving');
      playEnter();
    }
  }

  function leaveThenGo(url) {
    const el = content();
    if (!el || reduced()) { window.location.href = url; return; }
    el.classList.add('is-leaving');
    setTimeout(() => { window.location.href = url; }, OUT_MS);
  }

  // Si el navegador restaura la página desde caché (botón "atrás"),
  // quita el estado de salida para no dejarla invisible.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) content()?.classList.remove('is-leaving');
  });

  return { swap, playEnter, leaveThenGo };
})();
