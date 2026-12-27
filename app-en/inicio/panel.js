// La mitad derecha del Inicio: jugar, practicar, últimas partidas y jugadas por día.
const inicioPanel = (() => {
  const host = $('#panel'),
    GRILLA = 'border-top:1px solid var(--ln)';
  let datos = null, // lectura de las partidas, una sola vez por visita
    sesion = { done: 0, total: 0 };
  const reloj = () => {
    const o = opciones();
    if (CELULAR.matches) return `${botonesJugar(o)}<a class="lk" href="/secciones/#jugar">Change clock, color or level</a>`;
    return `${seg(
      'inicioTc',
      o.time,
      RELOJ.map(x => [x, x === '0' ? 'No clock' : x]),
    )}${seg('inicioLado', o.side, [
      ['w', 'White'],
      ['b', 'Black'],
      ['r', 'Random'],
    ])}<div class="fila"><a class="bt" href="/tools/warmup/?${new URLSearchParams({ time: o.time, side: o.side })}">Play now</a></div><div class="desafios">${MODOS.slice(1).map(([k, n, q], i) => `<a href="${['/tools/clean20/', '/tools/defend/'][i]}">${ic(k)}<span><b>${n}</b><small>${q}</small></span></a>`).join('')}</div>`;
  };
  const PRACTICAS = [...HERR, ['tipo', 'By type of mistake', '/secciones/#entrenar'], ['aperturas', 'Openings', '/secciones/#aperturas']];
  // La elegida va primero, más grande y con el motivo. Las demás quedan en su orden.
  const practicas = (elegida, motivo, href) => {
    const [k, n, u] = PRACTICAS.find(p => p[0] === elegida);
    return `<a class="hoy" href="${href || u}">${ic(k)}<span><b>${n}</b><small>${motivo}</small></span></a>${PRACTICAS.filter(p => p[0] !== elegida)
      .map(([k, n, u]) => `<a href="${u}" style="${GRILLA}">${ic(k)}<b>${n}</b></a>`)
      .join('')}`;
  };
  // Qué conviene practicar hoy: un error repetido que toca repasar, los repasos vencidos, la sesión del día o, si ya está hecha, puzzles.
  async function elegir() {
    const [vencidos, blunder] = await Promise.all([journeyDue(), fetch('/api/db/blunder', { cache: 'no-store' }).then(r => r.json())]),
      rep = journeyErrores.pending(blunder['progress/main']?.d?.rep || {}, {}, Date.now());
    if (rep.length) return ['errores', journeyErrores.NAMES[rep[0]]];
    const CLAVE = { puzzles: 'puzzles', openings: 'aperturas', blunder: 'tujugada' },
      d = vencidos.filter(d => CLAVE[d.tool]).sort((a, b) => b.count - a.count)[0];
    if (d) return [CLAVE[d.tool], plural(d.count, 'review due', 'reviews due'), d.href];
    if (sesion.done < sesion.total) return ['sesion', sesion.done ? `${sesion.done} of ${sesion.total} positions` : HERR.find(h => h[0] === 'sesion')[3]];
    return ['puzzles', HERR.find(h => h[0] === 'puzzles')[3]];
  }
  async function destacar() {
    const el = $('#practicas');
    try {
      el.innerHTML = practicas(...(await elegir()));
    } catch (e) {
      console.error(e);
      el.innerHTML = practicas('sesion', HERR.find(h => h[0] === 'sesion')[3]);
    }
    el.style.visibility = '';
  }
  function marco() {
    host.innerHTML = `<p id="racha" hidden></p><section><div class="fila maiaT"><div><h2>Play <em>Maia</em></h2><p class="mut ch" id="nivel"></p></div><img class="maia" src="/local/maia.svg" alt=""></div><div id="reloj">${reloj()}</div></section>
 <section><h2>Practice</h2><div class="herr" id="practicas" style="visibility:hidden">${practicas('sesion', '…')}</div></section>
 <section class="lst" id="ultimas"><div class="fila cab"><h2>Latest games</h2></div></section>
 <section id="porDia"><div class="fila cab"><h2>Your moves per day</h2></div></section>`;
    journeyLevel
      .current()
      .then(n => {
        const o = opciones();
        $('#nivel').textContent = 'Level ' + (o.autoLevel === false && o.rating ? o.rating : n);
      })
      .catch(() => {});
  }
  // Sin partidas: qué va a haber acá y, en internet, dónde conectar la cuenta si todavía no hay ninguna.
  async function vacias() {
    const falta = window.ChessJourney.web && !(await journeyCuentas.leer().catch(() => [1])).length;
    if (!G.length) $('#ultimas').innerHTML = `<div class="fila cab"><h2>Latest games</h2></div><p class="mut">No games. You can play Maia${falta ? ' or <a class="lk" href="/connect/">connect an account</a> from Lichess or Chess.com' : ''}.</p>`;
  }
  // Un consejo, solo si la diferencia es clara (los mismos de Estadísticas).
  function pinta() {
    elegirRitmo();
    const c = consejos(base())[0],
      { n, hoy } = diasSeguidos();
    $('#racha').hidden = !n;
    $('#racha').innerHTML = `<b>Streak: ${plural(n, 'day', 'days')}</b><span class="mut">${hoy ? 'Days in a row with moves played.' : 'No moves yet today.'}</span>`;
    // Una vez por día, Pegasus salta del logo a la racha y vuelve.
    if (n && hoy) setTimeout(() => window.journeyPegasus?.junto($('#racha'), { animo: 'happy', emo: '★', ms: 3600, una: 'racha', suave: true }), 900);
    if (!G.length) vacias();
    else $('#ultimas').innerHTML = `<div class="fila cab"><h2>Latest games</h2><a class="lk" href="/secciones/#partidas">See all ${miles(G.length)}</a></div><div>${G.slice(0, 5)
      .map(g => filaP(g, 1))
      .join('')}</div>`;
    const abierto = $('#ideas')?.open;
    $('#porDia').innerHTML = `<div class="fila cab"><h2>Your moves per day</h2><a class="lk" href="/secciones/#est-actividad">See all</a></div>${semana()}${!G.length && !n ? '<p class="mut">It fills in with the moves from your games and exercises.</p>' : ''}${c ? `<p><b>${c.h}</b> ${c.p}</p>` : ''}
 <details id="ideas"><summary>Suggestions for today</summary><div class="lst"></div></details>`;
    const d = $('#ideas');
    d.ontoggle = () => d.open && ideas(d.lastElementChild);
    d.open = !!abierto;
  }
  async function ideas(el) {
    el.innerHTML = '<p class="mut">Analyzing your games…</p>';
    try {
      const L = await journeyHoy.ideas(sesion);
      el.innerHTML =
        L.map(x => `<${x.href ? `a href="${X(x.href)}"` : 'div'} class="r"><b>${X(x.title)}</b><span class="mut ch eli">${X(x.detail)}</span></${x.href ? 'a' : 'div'}>`).join('') || '<p class="mut">No pending tasks.</p>';
    } catch (e) {
      console.error(e);
      el.innerHTML = '<p class="mut">Couldn\'t read your data. Reload the page.</p>';
    }
  }
  ACC.inicioTc = v => {
    journeyLevel.options.write({ time: v });
    $('#reloj').innerHTML = reloj();
  };
  ACC.inicioLado = v => {
    journeyLevel.options.write({ side: v });
    $('#reloj').innerHTML = reloj();
  };
  return {
    async pintar(o) {
      sesion = o.session;
      if (!host.firstChild) marco();
      destacar();
      await (datos ||= abrir());
      pinta();
    },
    releer: () => (datos = abrir()),
  };
})();
