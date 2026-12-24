// Perfil: quién sos en números, tu rating en cada ritmo, tus cuentas, tus meses y tus mejores momentos.
// Usa las mismas partidas y medidas que Estadísticas (secciones/datos.js, base.js y logros.js).
const perfil = (() => {
  const WEB = window.ChessJourney.web;
  const mesDe = t => {
    const d = LOC(t);
    return d.getFullYear() * 12 + d.getMonth();
  };
  const nombreMes = m => MES[m % 12] + ' ' + Math.floor(m / 12);
  let pintarCuentas = null,
    leidas = false;

  async function titulo() {
    const c = WEB ? await journeyCuentas.leer().catch(() => []) : [];
    const n = c.find(x => x.sitio === 'Lichess')?.usuario || c[0]?.usuario;
    $('#nombre').textContent = n || 'Your profile';
    $('#nombre').classList.toggle('usuario', !!n);
  }

  function resumen(L) {
    const n = [2, 1, 0].map(r => L.filter(g => g.res === r).length),
      v = Math.round((n[0] / L.length) * 100);
    const partes = [['Won', 'gan'], ['Drawn', 'emp'], ['Lost', 'per']];
    $('#resumen').innerHTML = `<p>${plural(L.length, 'game', 'games')} since ${fecha(L.at(-1).t)}</p><div class="total" ${tip(`You won ${v}%`, ...partes.map(([k, c], i) => [k, miles(n[i]), c]))}>${partes.map(([, c], i) => (n[i] ? `<i style="flex:${n[i]};background:var(--${c})"></i>` : '')).join('')}</div><ul>${partes.map(([k], i) => `<li><span class="n num">${miles(n[i])}</span> <span class="mut">${k.toLowerCase()}</span></li>`).join('')}</ul>`;
  }

  // Las primeras 20 de cada cuenta no cuentan: el rating todavía se está acomodando (igual que en logros.js).
  const asentadas = P => {
    const van = {};
    return P.filter(p => (van[p.cta] = (van[p.cta] || 0) + 1) > 20);
  };
  // Cada ritmo tiene su escala y su línea: no se comparan entre sí. Una cuenta nueva corta la línea.
  function linea(P) {
    const v = P.map(p => p.v),
      a = Math.min(...v),
      b = Math.max(...v, a + 1),
      salto = Math.max(1, Math.floor(P.length / 300)),
      Q = P.filter((p, i) => !(i % salto) || i === P.length - 1 || p.v === b);
    const d = Q.map((p, i) => (!i || Q[i - 1].cta !== p.cta ? 'M' : 'L') + ((i / (Q.length - 1)) * 300).toFixed(1) + ' ' + (46 - ((p.v - a) / (b - a)) * 42).toFixed(1)).join('');
    return `<svg viewBox="0 0 300 50" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--ac)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }
  const fila = (nombre, cuantas, P, ahora, href) => {
    const mx = P.reduce((m, p) => (p.v >= m ? p.v : m), 0);
    return `<a class="ritmo" href="${href}" ${tip(nombre, ['Now', ahora, 'ac'], ['Best', mx], ['Last game', fecha(P.at(-1).t)])}><span><b>${X(nombre)}</b><span class="mut num">${plural(cuantas, 'game', 'games')}</span></span>${linea(P)}<span class="n num">${ahora}</span><span class="num"><small class="mut">maximum</small>${mx}</span></a>`;
  };
  async function ratings() {
    const L = POOLS()
      .filter(p => p !== 'Maia')
      .map(p => [p, enOrden(G.filter(g => g.pool === p && g.r)).map(g => ({ v: g.r, t: g.t, cta: g.cta }))])
      .map(([p, P]) => [p, asentadas(P)])
      .filter(([, P]) => P.length > 1);
    const f = L.map(([p, P]) => fila(p, cuantas(p), P, P.at(-1).v, '/secciones/#est-resumen'));
    // El de Maia no es un rating tuyo: es el nivel al que llegó jugando con vos.
    const M = enOrden(G.filter(g => g.pool === 'Maia' && g.o)).map(g => ({ v: g.o, t: g.t }));
    if (M.length > 1) {
      const ahora = await journeyLevel.current().catch(() => M.at(-1).v);
      f.push(fila('Maia level', M.length, [...M, { v: ahora, t: M.at(-1).t }], ahora, '/secciones/#jugar'));
    }
    const pocas = POOLS().filter(p => p !== 'Maia' && !L.some(([q]) => q === p));
    $('#ratings').innerHTML = `<h2>Your rating by time control</h2>${f.join('')}${pocas.length ? `<p class="mut pocas">Too few games to measure: ${pocas.map(p => `${X(p)} (${cuantas(p)})`).join(', ')}.</p>` : ''}`;
    $('#ratings').hidden = !f.length && !pocas.length;
  }

  function meses(L) {
    const n = new Map();
    for (const g of L) n.set(mesDe(g.t), (n.get(mesDe(g.t)) || 0) + 1);
    const fin = mesDe(Date.now()),
      ini = Math.min(...n.keys(), fin - 11),
      mx = Math.max(...n.values()),
      M = Array.from({ length: fin - ini + 1 }, (_, i) => ini + i),
      pocos = M.length <= 24;
    $('#porMes').innerHTML = `<div class="fila entre"><h2>Games per month</h2><a class="lk" href="/secciones/#est-actividad">See by day</a></div><div class="tira" style="--n:${M.length}">${M.map(m => `<span ${tip(nombreMes(m), ['Games', n.get(m) || 0, 'tpo'])}><i style="height:${n.has(m) ? Math.max(2, (n.get(m) / mx) * 100) : 0}%"></i></span>`).join('')}</div><div class="ejes mut" style="--n:${M.length}">${M.map((m, i) => (pocos ? (i % 3 ? '' : `<span style="grid-column:${i + 1}/span 3">${MES[m % 12]}</span>`) : m % 12 ? '' : `<span style="grid-column:${i + 1}/span ${Math.min(12, M.length - i)}">${m / 12}</span>`)).join('')}</div>`;
    $('#porMes').hidden = false;
  }

  function momentos(L) {
    // Los que mejor se entienden primero; si falta alguno, el siguiente.
    const orden = ['The highest-rated opponent you beat', 'Winning streak', 'Your fastest mate', 'The comeback', 'Your most accurate win'];
    const T = calcLogros(L.filter(g => g.pool !== 'Maia').length ? L.filter(g => g.pool !== 'Maia') : L),
      M = orden.map(h => T.find(x => x.h === h)).filter(Boolean).slice(0, 3);
    $('#momentos').hidden = !M.length;
    $('#momentos').innerHTML = `<div class="fila entre"><h2>Your best moments</h2><a class="lk" href="/secciones/#est-logros">See all achievements</a></div><div class="tres">${M.map(m => `<a href="${partidaURL(m.g, m.k)}"><span class="n num">${m.v}</span><h3>${m.h}</h3><p class="mut">${m.p}</p></a>`).join('')}</div>`;
  }

  // El tablero de toda la app. Los colores están en local/tokens.css y la elección se aplica al instante (local/shim.js).
  const TABL = [
    ['salvia', 'Sage', '#d8d2bc', '#72907f'],
    ['nogal', 'Walnut', '#d8c09a', '#93694a'],
    ['torneo', 'Tournament', '#d3d2b4', '#64845a'],
    ['ciruela', 'Plum', '#d6c6c8', '#876379'],
  ];
  function tablero() {
    const aj = window.ChessJourney.ajustes,
      caja = $('#tablero .tabl'),
      dibujar = () => {
        const actual = aj.get('tablero') || 'salvia';
        caja.innerHTML = TABL.map(([k, n, a, b]) => `<button data-tabl="${k}" aria-pressed="${k === actual}"><i style="background:${a}"></i><i style="background:${b}"></i><b>${n}</b></button>`).join('');
      };
    caja.onclick = e => {
      const k = e.target.closest('button')?.dataset.tabl;
      if (!k) return;
      aj.set('tablero', k);
      dibujar();
      caja.querySelector(`[data-tabl=${k}]`).focus();
    };
    dibujar();
  }
  tablero();

  async function pintar() {
    try {
      await abrir();
    } catch (e) {
      console.error(e);
      $('#resumen').innerHTML = '<p class="mut">Couldn’t read your games. Reload the page.</p>';
      return;
    }
    leidas = true;
    if (pintarCuentas) (await pintarCuentas)();
    const L = G.filter(g => g.pool !== 'PGN');
    document.body.classList.toggle('sinpartidas', !L.length);
    if (!L.length) {
      $('#resumen').innerHTML = `<p class="mut">This page shows your rating, your monthly activity and your best games. To begin, play Maia${WEB ? ' or connect your Lichess or Chess.com account' : ''}.</p>`;
      return;
    }
    resumen(L);
    meses(L);
    momentos(L);
    await ratings();
  }

  if (WEB) {
    $('#misCuentas').hidden = false;
    pintarCuentas = journeyCuentas.perfil($('#cuentas'), async () => {
      await titulo();
      await pintar();
    }, c => (leidas ? G.filter(g => g.pool.startsWith(c.sitio) && g.cta === c.usuario.toLowerCase()).length : null));
  }
  titulo();
  pintar();
  journeyViaje.llegar();
  return {
    async releer() {
      await titulo();
      await pintar();
    },
  };
})();
