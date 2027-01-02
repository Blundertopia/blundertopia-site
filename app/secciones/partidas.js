/* ---------- Partidas ---------- */
function lista() {
  const q = S.pq.toLowerCase();
  return G.filter(
    g =>
      (!S.ptipo || g.pool === S.ptipo) &&
      (S.pres === '' || (S.pres === 'g' ? g.gr > 0 : S.pres === 'l' ? g.ev && !g.gr : g.res === +S.pres)) &&
      (!q || (g.opp + ' ' + g.ap).toLowerCase().includes(q)),
  );
}
function partidas() {
  if (!G.length) {
    app.innerHTML = `<div class="pag"><div class="fila"><h1 style="margin-right:auto">Tus <em>partidas</em></h1><button class="b2" data-k="nuevas">Buscar partidas nuevas</button><button class="b2" data-k="pgn">Pegar PGN</button></div><div id="pg"></div>${sinPartidas('Se muestran las que juegues contra Maia y las de tu cuenta de Lichess o Chess.com.')}${journeyEjemplo.partida()}</div>`;
    T = new Tablero($('#tab'), () => {});
    return ACC.ejPaso(0);
  }
  const L = lista();
  app.innerHTML = `<div class="pag"><div class="fila"><h1 style="margin-right:auto">Tus <em>partidas</em></h1><a class="lk" href="/tools/review/#log">Mis errores</a><a class="lk" href="/tools/review/#trends">Tendencias</a><button class="b2" data-k="nuevas">Buscar partidas nuevas</button><button class="b2" data-k="pgn">Pegar PGN</button></div><div id="pg"></div><div class="filt" style="margin-top:20px"><input type="search" id="pq" placeholder="Rival o apertura" aria-label="Buscar por rival o apertura" value="${X(S.pq)}">${sel('ptipo', S.ptipo, [['', 'Todos los ritmos'], ...POOLS().map(p => [p, p])])}${seg(
    'pres',
    S.pres,
    [
      ['', 'Todas'],
      ['2', 'Ganadas'],
      ['1', 'Tablas'],
      ['0', 'Perdidas'],
      ['g', 'Con graves'],
      ['l', 'Sin graves'],
    ],
  )}<span class="mut num" id="cuantas" style="margin-left:auto"></span></div><div class="lst" id="lp"></div></div>`;
  pintaL();
  $('#pq').oninput = e => {
    S.pq = e.target.value;
    S.pn = 40;
    pintaL();
  };
}
// Los pasos del análisis de ejemplo.
ACC.ejPaso = (i, b) => {
  const [, idea, , ult, fen] = journeyEjemplo.PASOS[i];
  T.ver({ fen, ...(+i === 3 ? { flechas: [[ult, 'var(--fmal)']] } : { ult }) });
  $('#ejIdea').innerHTML = idea;
  // Pegasus acompaña cada paso cuando lo elegís vos: se asusta con el error y asiente con la regla.
  if (b) window.journeyPegasus?.junto($('#ejIdea'), { animo: ['oops', 'think', 'talk', 'happy'][i], emo: ['!', '', '', '✓'][i] });
  document.querySelectorAll('[data-k=ejPaso]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(i)));
};
function pintaL() {
  const L = lista();
  $('#cuantas').textContent = plural(L.length, 'partida', 'partidas');
  $('#lp').innerHTML =
    L.slice(0, S.pn)
      .map(g => filaP(g))
      .join('') +
    (L.length > S.pn
      ? '<button class="b2" style="margin-top:18px" data-k="mas">Mostrar más</button>'
      : L.length
        ? ''
        : '<p class="mut">No hay partidas con esos filtros.</p>');
}
// Pegasus (local/pegasus.js) se para al lado del aviso: animo es su expresión y signo, lo que muestra en su burbujita.
const aviso = (t, animo = 'talk', signo = '') => {
  const p = $('#pg');
  if (!p) return;
  p.innerHTML = t && `<p class="not" style="min-height:0;margin-top:16px" role="status">${X(t)}</p>`;
  window.journeyPegasus?.junto(p.firstChild, { animo, emo: signo, queda: animo === 'think', ms: 5000 });
};
ACC.nuevas = async (_, b) => {
  b.disabled = true;
  aviso('Buscando en Lichess y Chess.com…', 'think', '…');
  let r;
  try {
    r = await journeySync.sync({ force: true });
    if (r.added) {
      await abrir();
      if (VISTA === 'partidas') partidas();
    }
  } catch (e) {
    console.error(e);
    r = { added: 0, failed: ['Lichess', 'Chess.com'] };
  }
  const mal = r.failed?.length ? ' No se pudo consultar ' + r.failed.join(' ni ') + '.' : '';
  aviso(r.sinCuentas ? 'Conectá una cuenta de Lichess o Chess.com en Perfil para importar partidas.' : r.skipped ? 'Las partidas nuevas se buscan desde la computadora.' : (r.added ? (r.added === 1 ? 'Se importó 1 partida nueva.' : `Se importaron ${r.added} partidas nuevas.`) + ' Seleccioná una para analizarla.' : mal ? '' : 'No hay partidas nuevas.') + mal, mal ? 'oops' : r.added ? 'happy' : 'talk', mal ? '!' : r.added ? '✓' : '');
  if (b.isConnected) b.disabled = false;
};
// El PGN se lee y se analiza en la herramienta de análisis.
ACC.pgn = () => {
  location.href = '/tools/review/#pegar';
};
ACC.mas = () => {
  S.pn += 80;
  pintaL();
};
ACC.ptipo = v => {
  S.ptipo = v;
  S.pn = 40;
  partidas();
};
ACC.pres = v => {
  S.pres = v;
  S.pn = 40;
  partidas();
};
