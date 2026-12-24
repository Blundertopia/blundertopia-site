/* ---------- Rutas ---------- */
function ruta() {
  if ($('#carga')) return; // todavía no abrieron las partidas: al terminar se dibuja la sección elegida
  const h = location.hash.slice(1) || 'partidas';
  T = null;
  let v = h;
  if (h.startsWith('ap-') || h === 'aperturas') {
    O.tab = APT.some(t => t[0] === h.slice(3)) ? h.slice(3) : 'aprender';
    v = 'aperturas';
  } else if (h.startsWith('est-') || h === 'estadisticas') {
    S.sub = SUB.some(s => s[0] === h.slice(4)) ? h.slice(4) : 'resumen';
    v = 'estadisticas';
  }
  const F = { jugar: jugarV, partidas, entrenar, estadisticas, aperturas: apV };
  if (!F[v]) v = 'partidas';
  VISTA = v;
  F[v]();
  const actual = $('.sub [aria-current]');
  if (actual) actual.parentNode.scrollLeft = actual.offsetLeft - (innerWidth - actual.offsetWidth) / 2;
  document.title = { jugar: 'Jugar', partidas: 'Partidas', entrenar: 'Entrenar', estadisticas: 'Estadísticas', aperturas: 'Aperturas' }[v] + ' · Blundertopia';
  if (h !== ruta.h) scrollTo(0, 0);
  ruta.h = h;
  journeyViaje.llegar();
}
const ir = h => {
  if (location.hash === '#' + h) ruta();
  else location.hash = h;
};
let ra = 0;
addEventListener('resize', () => {
  clearTimeout(ra);
  ra = setTimeout(() => VISTA === 'estadisticas' && ruta(), 150);
});
addEventListener('hashchange', ruta);
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('tr[data-k]')) e.target.click();
});
// Que nunca quede esperando sin decir nada. Si después abre, el cartel se va solo.
setTimeout(() => {
  const c = $('#carga');
  if (c) c.textContent = 'La carga tarda más de lo normal. Si continúa, cerrá Safari por completo (o el navegador que uses) y volvé a abrirlo.';
}, 12000);
Promise.all([abrir(), abrirProgreso()])
  .then(() => {
    elegirRitmo();
    $('#carga')?.remove();
    ruta();
    // Llegó algo de otro dispositivo con la página ya abierta. Las demás vistas pueden tener un ejercicio a medias.
    addEventListener('journeynube', () => abrir().then(() => ['partidas', 'estadisticas'].includes(VISTA) && ruta()));
  })
  .catch(e => {
    $('#carga').textContent = 'No se pudieron abrir tus partidas. Recargá la página.';
    console.error(e);
  });
