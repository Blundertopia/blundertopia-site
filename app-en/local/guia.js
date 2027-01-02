// La guía de cada página: qué podés hacer ahí, en dos o tres pasos. Se abre con el “?” de la barra (v2.js).
// La primera vez aparece solo una línea, debajo de la barra y dentro de la página (no flota ni tapa nada); se va con el primer toque.
// Cada paso: [qué señala, texto]. Los pasos cuyo elemento no está a la vista se saltean.
window.journeyGuia = (() => {
  const PASOS = {
    inicio: [
      ['#boardSlot', 'Position to solve. Move the piece on the board.'],
      ['#panel .herr', 'Practice exercises. The coral ones come from your mistakes.'],
      ['#ultimas a.r', 'Select a game to see its analysis.'],
    ],
    jugar: [
      ['.jniv, #nivel', 'On automatic, Maia\'s level goes up when you win and down when you lose.'],
      ['.fila:has(> .seg), .pag > .seg', 'Select the clock and your color.'],
      ['.lst:has(a[href*=clean20]), .lst:has([data-k=modo])', 'There are two additional challenges: reach move 20 without mistakes, and defend a worse position.'],
    ],
    partidas: [
      ['#lp a.r', 'Gold: win. Grayish green: loss. Light gray: draw. Select a game to analyze it.'],
      ['.filt', 'Search by opponent or opening, and filters for time control and result.'],
      ['[data-k=nuevas]', 'Imports your recent games. You can also paste a PGN.'],
    ],
    aperturas: [
      ['#tab', 'Move the pieces to explore. The arrow marks the move in your repertoire.'],
      ['.fila:has(> #apbase)', 'Select the repertoire: the one from your games or the suggested one.'],
      ['.sub', 'You can also practice the lines, take an exam or see what you played in your games.'],
    ],
    'ap-practicar': [['#ap', 'Practice your repertoire moves from memory. The list is selected at the top.']],
    'ap-examen': [['#ap', 'Exam without hints. It ends with the first move that is not in the book.']],
    'ap-evaluar': [['#ap', 'Comparison between your games and your repertoire.']],
    entrenar: [
      ['.c7 .lst', 'In coral, exercises from your mistakes. In teal, tactics, vision and endgames.'],
      ['.c5 .lst', 'Blunders classified by cause. Select one to practice that kind.'],
    ],
    'est-resumen': [
      ['.filt', 'Filters for time control, period and color.'],
      ['.sub', 'Each tab shows a different aspect: mistakes, time, openings and achievements.'],
      ['#est section', 'Select a chart to see the details.'],
    ],
    'est-explorador': [['.exp aside', 'Custom chart: choose the measure, the grouping and the filters.']],
    'est-aperturas': [['#est', 'Performance by opening and evaluation when leaving each one.']],
    'est-errores': [['#tab', 'Location and cause of your mistakes. Select a square to see the cases.']],
    'est-tiempo': [['#est', 'Time per move and clock management.']],
    'est-actividad': [['#est', 'Games and practice per day.']],
    'est-antes': [['#est', 'Comparison between your earlier and current play, with the same measures.']],
    'est-logros': [['#est', 'Personal records, favorable and unfavorable.']],
    perfil: [
      ['#ratings', 'Each time control has its own scale. They are not comparable.'],
      ['#misCuentas', 'Connected Lichess and Chess.com accounts.'],
      ['#cuenta', 'When you sign in, your progress syncs across devices.'],
      ['#copia', 'Downloads all your progress in one file, to keep it or move it to another computer.'],
    ],
    warmup: [
      ['#setup', 'Select clock, color and level. On automatic, the level adjusts to your results.'],
      ['#play', 'Clocks and game options.'],
    ],
    clean20: [
      ['#board', 'Play the opening. After a mistake, the game stops so you can correct it.'],
      ['#goals', 'Select the target number of moves without mistakes.'],
      ['#modes', 'Start from your repertoire, from one of your mistakes or from move 1.'],
    ],
    defend: [
      ['#board', 'You start in a worse position. The goal is to defend it and take advantage of your opponent\'s mistakes.'],
      ['#bands', 'Select the initial disadvantage and the phase of the game.'],
    ],
    'tilt-guard': [
      ['#checkin', 'Three questions to assess whether to play now.'],
      ['#log', 'Record each result. After a loss, your rules are shown.'],
    ],
    review: [
      ['#games > *', 'Select a game to review it.'],
      ['#pasteBox', 'You can also paste the PGN of any other game.'],
    ],
    'review-partida': [
      ['#panel', 'Step-by-step explanation of each key moment of the game.'],
      ['#nav8', 'Go through the moves with these buttons or the arrow keys.'],
      ['#chart', 'The curve shows your winning chances. Select a point to go to that move.'],
    ],
    openings: [
      ['#bwrap', 'Play the moves in your repertoire. The opponent\'s moves are automatic.'],
      ['#nav', 'Review, game from the opening, list of lines and progress.'],
    ],
    blunder: [
      ['#bwrap', 'Find a better move than the one played in the game.'],
      ['#modes', 'Five ways to practice, from repeating your mistakes to deciding whether a move is safe.'],
      ['#filt', 'Filter the positions by phase, theme, color or time control.'],
    ],
    puzzles: [
      ['#bwrap', 'Find the best move. The difficulty adjusts with each attempt.'],
      ['.seg:has(#mStreak)', 'In Practice you can retry. In Streak, the first mistake ends it.'],
      ['label:has(#pick)', 'Select a theme, an opening or the mix.'],
    ],
    vision: [
      ['#tabs, label:has(#chooseDrill)', 'Each exercise trains one aspect: undefended pieces, attacks and checks.'],
      ['#panel, #ask', 'The circuit combines the exercises in ten positions. It takes about six minutes.'],
    ],
    endgames: [
      ['#board', 'An endgame to play against the engine.'],
      ['label:has(#endChoice)', 'Pick which kind of endgame to practice.'],
      ['#set', 'The daily set contains the endgames due for review.'],
    ],
  };
  // Las pestañas de adentro tienen su guía con el “?”, pero no muestran la línea: ya viste la de la sección.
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
 </style><dialog aria-label="Guide to this page"><div id="luz"></div><div id="nota" tabindex="-1"><i class="peg"></i><p aria-live="polite"></p><div><small></small><button id="deja">Close</button><button id="sigue"></button></div></div></dialog><div id="linea" role="status" hidden><i class="peg"></i><p></p><button id="toda">View guide</button><button id="quita" aria-label="Close">✕</button></div>`;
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
    $('#sigue').textContent = ultimo ? 'Done' : 'Next';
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
