// La guía de cada página: qué podés hacer ahí, en dos o tres pasos. Se abre con el «?» de la barra (v2.js).
// La primera vez aparece solo una línea, debajo de la barra y dentro de la página (no flota ni tapa nada); se va con el primer toque.
// Cada paso: [qué señala, texto]. Los pasos cuyo elemento no está a la vista se saltean.
window.journeyGuia = (() => {
  const PASOS = {
    inicio: [
      ['#boardSlot', 'Posición para resolver. Mové la pieza en el tablero.'],
      ['#panel .herr', 'Ejercicios de práctica. Los de color coral provienen de tus errores.'],
      ['#ultimas a.r', 'Seleccioná una partida para ver su análisis.'],
    ],
    jugar: [
      ['.jniv, #nivel', 'En modo automático, el nivel de Maia sube cuando ganás y baja cuando perdés.'],
      ['.fila:has(> .seg), .pag > .seg', 'Seleccioná el reloj y el color.'],
      ['.lst:has(a[href*=clean20]), .lst:has([data-k=modo])', 'Hay dos desafíos adicionales: llegar sin errores a la jugada 20 y defender una posición inferior.'],
    ],
    partidas: [
      ['#lp a.r', 'Dorado: victoria. Verde grisáceo: derrota. Gris claro: tablas. Seleccioná una partida para analizarla.'],
      ['.filt', 'Búsqueda por rival o apertura y filtros por ritmo y resultado.'],
      ['[data-k=nuevas]', 'Importa las partidas recientes. También se puede pegar un PGN.'],
    ],
    aperturas: [
      ['#tab', 'Mové las piezas para explorar. La flecha marca la jugada de tu repertorio.'],
      ['.fila:has(> #apbase)', 'Seleccioná el repertorio: el de tus partidas o el propuesto.'],
      ['.sub', 'También se pueden practicar las líneas, rendir un examen o consultar lo jugado en tus partidas.'],
    ],
    'ap-practicar': [['#ap', 'Practicá de memoria las jugadas de tu repertorio. La lista se elige en la parte superior.']],
    'ap-examen': [['#ap', 'Examen sin pistas. Termina con la primera jugada que no figura en el libro.']],
    'ap-evaluar': [['#ap', 'Comparación entre tus partidas y tu repertorio.']],
    entrenar: [
      ['.c7 .lst', 'En coral, ejercicios con tus errores. En turquesa, táctica, visión y finales.'],
      ['.c5 .lst', 'Errores graves clasificados por causa. Seleccioná una para practicar ese tipo.'],
    ],
    'est-resumen': [
      ['.filt', 'Filtros por ritmo, período y color.'],
      ['.sub', 'Cada pestaña muestra un aspecto distinto: errores, tiempo, aperturas y logros.'],
      ['#est section', 'Seleccioná un gráfico para ver el detalle.'],
    ],
    'est-explorador': [['.exp aside', 'Gráfico personalizado: elegí la medida, la agrupación y los filtros.']],
    'est-aperturas': [['#est', 'Rendimiento por apertura y evaluación al salir de cada una.']],
    'est-errores': [['#tab', 'Ubicación y causa de los errores. Seleccioná una casilla para ver los casos.']],
    'est-tiempo': [['#est', 'Tiempo por jugada y manejo del reloj.']],
    'est-actividad': [['#est', 'Partidas y práctica por día.']],
    'est-antes': [['#est', 'Comparación entre tu juego anterior y el actual, con las mismas medidas.']],
    'est-logros': [['#est', 'Récords personales, favorables y desfavorables.']],
    perfil: [
      ['#ratings', 'Cada ritmo tiene su propia escala y no son comparables entre sí.'],
      ['#misCuentas', 'Cuentas de Lichess y Chess.com conectadas.'],
      ['#cuenta', 'Al iniciar sesión, el progreso se sincroniza entre dispositivos.'],
      ['#copia', 'Descarga todo el progreso en un archivo para conservarlo o pasarlo a otra computadora.'],
    ],
    warmup: [
      ['#setup', 'Seleccioná reloj, color y nivel. En modo automático, el nivel se ajusta a tus resultados.'],
      ['#play', 'Relojes y opciones de la partida.'],
    ],
    clean20: [
      ['#board', 'Jugá la apertura. Ante un error, la partida se detiene para corregirlo.'],
      ['#goals', 'Seleccioná la meta de jugadas sin errores.'],
      ['#modes', 'Empezá desde tu repertorio, desde un error tuyo o desde la jugada 1.'],
    ],
    defend: [
      ['#board', 'La posición inicial es inferior. El objetivo es defenderla y aprovechar los errores del rival.'],
      ['#bands', 'Seleccioná la desventaja inicial y la fase de la partida.'],
    ],
    'tilt-guard': [
      ['#checkin', 'Tres preguntas para evaluar si conviene jugar ahora.'],
      ['#log', 'Registrá cada resultado. Después de una derrota se muestran tus reglas.'],
    ],
    review: [
      ['#games > *', 'Seleccioná una partida para revisarla.'],
      ['#pasteBox', 'También podés pegar el PGN de cualquier otra partida.'],
    ],
    'review-partida': [
      ['#panel', 'Explicación paso a paso de cada momento clave de la partida.'],
      ['#nav8', 'Recorré las jugadas con estos botones o con las flechas del teclado.'],
      ['#chart', 'La curva muestra las chances de ganar. Seleccioná un punto para ir a esa jugada.'],
    ],
    openings: [
      ['#bwrap', 'Jugá las jugadas de tu repertorio. Las del rival son automáticas.'],
      ['#nav', 'Repaso, partida desde la apertura, lista de variantes y progreso.'],
    ],
    blunder: [
      ['#bwrap', 'Buscá una jugada mejor que la que se hizo en la partida.'],
      ['#modes', 'Cinco formas de practicar, desde repetir tus errores hasta decidir si una jugada es segura.'],
      ['#filt', 'Filtrá las posiciones por fase, tema, color o ritmo.'],
    ],
    puzzles: [
      ['#bwrap', 'Encontrá la mejor jugada. La dificultad se ajusta con cada intento.'],
      ['.seg:has(#mStreak)', 'En Práctica se puede reintentar. En Racha, el primer error la termina.'],
      ['label:has(#pick)', 'Seleccioná un tema, una apertura o la mezcla.'],
    ],
    vision: [
      ['#tabs, label:has(#chooseDrill)', 'Cada ejercicio entrena un aspecto: piezas sin defensa, ataques y jaques.'],
      ['#panel, #ask', 'El circuito combina los ejercicios en diez posiciones. Dura unos seis minutos.'],
    ],
    endgames: [
      ['#board', 'Un final para jugar contra el motor.'],
      ['label:has(#endChoice)', 'Elegí qué tipo de final practicar.'],
      ['#set', 'La serie del día reúne los finales pendientes.'],
    ],
  };
  // Las pestañas de adentro tienen su guía con el «?», pero no muestran la línea: ya viste la de la sección.
  const CALLADAS = /^ap-|^est-(?!resumen)/;
  const aj = window.ChessJourney.ajustes,
    ver = e => e.getClientRects().length > 0,
    busca = s => [...document.querySelectorAll(s)].find(ver);

  function clave() {
    const t = location.pathname.match(/^\/tools\/([\w-]+)/)?.[1],
      h = location.hash.slice(1);
    let k = '';
    if (t === 'review') k = busca('#v-flow') ? 'review-partida' : busca('#v-pick') ? 'review' : '';
    else if (t) k = t;
    else if (location.pathname.startsWith('/profile')) k = 'perfil';
    else if (location.pathname.startsWith('/secciones')) k = h === 'ap-aprender' ? 'aperturas' : h === 'estadisticas' ? 'est-resumen' : h || 'partidas';
    else if (/^\/(en\/|index\.html)?$/.test(location.pathname)) k = busca('#home') ? 'inicio' : '';
    return PASOS[k] ? k : '';
  }

  const host = document.createElement('div'),
    root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
 *{box-sizing:border-box}
 dialog{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;overflow:hidden;color:#e6dfd0;font:16px/1.45 DM,system-ui}
 dialog::backdrop{background:none}
 #luz{position:absolute;box-shadow:0 0 0 200vmax #0a0d0bc4;outline:1.5px solid #e6be72;pointer-events:none}
 #nota{position:absolute;outline:0;width:min(352px,calc(100vw - 32px));background:#29302a;padding:18px 18px 8px;box-shadow:0 10px 30px #0008}
 p{margin:0 0 8px;text-wrap:pretty}
 .peg{float:left;width:42px;height:42px;margin:2px 14px 4px 0}
 #linea .peg{float:none;flex:none;width:30px;height:30px;margin:0 -6px 0 0}
 .peg[hidden]{display:none}
 div>div{display:flex;align-items:center;gap:16px;white-space:nowrap}
 small{color:#aaaa9e;font-size:14px;margin-right:auto;font-variant-numeric:tabular-nums}
 button{font:500 16px DM,system-ui;color:#aaaa9e;background:none;border:0;padding:0;min-height:44px;cursor:pointer}
 button:hover{color:#e6dfd0}
 #sigue{color:#e6be72;font-weight:600}
 #sigue:hover{text-decoration:underline;text-underline-offset:4px}
 :focus-visible{outline:2px solid #e6be72;outline-offset:2px}
 :host{display:contents}
 #linea{display:flex;align-items:center;gap:18px;width:100%;background:#1d221d;border-bottom:1px solid #39413a;padding:0 16px 0 28px;color:#e6dfd0;font:16px/1.4 DM,system-ui}
 #linea[hidden]{display:none}
 #linea p{margin:8px auto 8px 0}
 #linea button{flex:none}
 #toda{color:#e6be72;font-weight:600}
 #quita{width:44px}
 @media(max-width:760px){#linea{gap:12px;padding:0 4px 0 16px;font-size:15px}}
 @media(prefers-reduced-motion:no-preference){
  #linea{animation:ve .25s ease-out}
  dialog[open]{animation:ve .2s ease-out}@keyframes ve{from{opacity:0}}
  .anda #luz{transition:left .32s,top .32s,width .32s,height .32s;transition-timing-function:cubic-bezier(.22,.8,.24,1)}
  .anda p{animation:ve .32s ease-out}
 }
 </style><dialog aria-label="Guía de esta página"><div id="luz"></div><div id="nota" tabindex="-1"><i class="peg"></i><p aria-live="polite"></p><div><small></small><button id="deja">Cerrar</button><button id="sigue"></button></div></div></dialog><div id="linea" role="status" hidden><i class="peg"></i><p></p><button id="toda">Ver guía</button><button id="quita" aria-label="Cerrar">✕</button></div>`;
  // La línea va en la página, justo debajo de la barra; la guía completa se abre encima de todo.
  const barra = document.getElementById('v2navigation');
  barra ? barra.after(host) : document.body.prepend(host);
  const $ = s => root.querySelector(s),
    dialog = $('dialog'),
    linea = $('#linea');
  let L = [],
    i = 0,
    alto = 0; // dónde estaba la página, para dejarla igual al cerrar

  // Pegasus (pegasus.js), el caballo del logo, salta a la línea y a la guía, y vuelve al cerrarlas.
  function ubicar() {
    if (!dialog.open) return;
    const e = busca(L[i][0]);
    if (!e) return dialog.close();
    const r = e.getBoundingClientRect(),
      n = $('#nota'),
      q = 6,
      W = innerWidth,
      H = innerHeight,
      izq = Math.max(4, r.left - q),
      der = Math.min(W - 4, r.right + q),
      arr = Math.max(4, r.top - q),
      aba = Math.min(H - 4, r.bottom + q),
      w = n.offsetWidth,
      h = n.offsetHeight,
      g = 14;
    Object.assign($('#luz').style, { left: izq + 'px', top: arr + 'px', width: der - izq + 'px', height: Math.max(0, aba - arr) + 'px' });
    // Al costado si entra; si no, abajo o arriba; y si lo señalado ocupa todo, adentro, abajo.
    const lado = der + g + w < W ? der + g : izq - g - w > 0 ? izq - g - w : null,
      x = lado ?? Math.max(16, Math.min(izq, W - w - 16)),
      y = lado !== null ? arr : aba + g + h < H ? aba + g : arr - g - h > 0 ? arr - g - h : H - h - 16;
    Object.assign(n.style, { left: x + 'px', top: Math.max(8, Math.min(y, H - h - 16)) + 'px' });
  }
  function paso() {
    const ultimo = i === L.length - 1,
      e = busca(L[i][0]);
    if (!e) return dialog.close();
    $('#nota p').textContent = L[i][1];
    $('small').textContent = L.length > 1 ? `${i + 1} / ${L.length}` : '';
    $('#deja').hidden = ultimo;
    $('#sigue').textContent = ultimo ? 'Listo' : 'Siguiente';
    const r = e.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) e.scrollIntoView({ block: r.height > innerHeight * 0.6 ? 'start' : 'center', behavior: 'instant' });
    ubicar();
    $('#nota').focus({ preventScroll: true });
    window.journeyPegasus?.animo('talk');
  }
  const vistas = () => aj.get('guias') || [];
  function anotar(k) {
    if (!vistas().includes(k)) aj.set('guias', [...vistas(), k]);
  }
  function abrir() {
    const k = clave();
    linea.hidden = true;
    if (!k || dialog.open || document.querySelector('#carga')) return;
    L = PASOS[k].filter(([s]) => busca(s));
    if (!L.length) return;
    i = 0;
    alto = scrollY;
    anotar(k);
    dialog.className = '';
    dialog.showModal();
    paso();
    $('#nota .peg').hidden = !window.journeyPegasus?.ir($('#nota .peg'), { capa: dialog, queda: true });
    requestAnimationFrame(() => (dialog.className = 'anda'));
  }
  $('#sigue').onclick = () => (i < L.length - 1 ? (i++, paso()) : dialog.close());
  $('#deja').onclick = () => dialog.close();
  $('#toda').onclick = abrir;
  // Un toque en cualquier parte la saca y hace lo que tenía que hacer.
  addEventListener('click', e => !e.composedPath().includes($('#toda')) && (linea.hidden = true), true);
  function asomar(k) {
    anotar(k);
    const s = PASOS[k][0][0];
    $('#linea p').textContent = PASOS[k][0][1];
    linea.hidden = false;
    $('#linea .peg').hidden = !window.journeyPegasus?.ir($('#linea .peg'), { queda: true });
    // Si lo que explica deja de estar a la vista (empezó la partida, cambió la pantalla), se va sola.
    const t = setInterval(() => {
      if (linea.hidden || !busca(s)) (linea.hidden = true), clearInterval(t);
    }, 500);
  }
  dialog.onclick = e => e.target === dialog && dialog.close();
  // Las teclas de la guía no mueven el tablero ni abren otras cosas.
  dialog.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'ArrowRight' || (e.key === 'Enter' && !e.composedPath()[0].matches('button'))) $('#sigue').click();
  };
  dialog.onclose = () => {
    scrollTo({ top: alto, behavior: 'instant' });
    window.journeyPegasus?.volver();
  };
  addEventListener('resize', ubicar);
  addEventListener('scroll', ubicar, { passive: true });

  // La primera vez: cuando la página ya se dibujó y si todavía no empezaste a usarla.
  let reloj = 0;
  function esperar() {
    clearInterval(reloj);
    let n = 0;
    reloj = setInterval(() => {
      const k = clave();
      if (++n > 25 || (k && (CALLADAS.test(k) || vistas().includes(k))) || vistas().includes('ninguna')) return clearInterval(reloj);
      // En una partida corre el reloj: ahí no aparece.
      if (n < 3 || !k || !busca(PASOS[k][0][0]) || document.hidden || document.querySelector('#carga') || document.querySelector('dialog[open]') || busca('body[data-studio] #play') || /[?&]nueva=1/.test(location.search)) return;
      clearInterval(reloj);
      asomar(k);
    }, 400);
  }
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => clearInterval(reloj), true);
  addEventListener('hashchange', () => {
    alto = 0;
    linea.hidden = true;
    if (dialog.open) dialog.close();
    esperar();
  });
  esperar();
  return { abrir, get abierta() { return dialog.open; } };
})();
