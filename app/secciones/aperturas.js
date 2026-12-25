/* ---------- Aperturas ---------- */
const APT = [
    ['aprender', 'Aprender'],
    ['practicar', 'Practicar'],
    ['examen', 'Examen'],
    ['evaluar', 'En tus partidas'],
  ],
  O = { tab: 'aprender', lado: 0, id: null, k: 0, modo: '', q: null, nodo: null, c: [], m: null, mmodo: '', mnodo: null, rec: null };
// El repertorio y en qué se cruza con cada una de tus partidas.
let REPE = null;
function REP() {
  if (REPE) return REPE;
  REPE = journeyRepertorio.create(LINES, Chess);
  const id = new Map(REPE.lines.map(l => [l.id, l]));
  for (const g of G) {
    if (g.pool === 'PGN') continue;
    const u = [];
    for (let k = 0; k < Math.min(g.n, 26); k++) u.push(jug(g, k));
    const r = REPE.follow(u, g.yo);
    g.sal = r.exit;
    for (const i of new Set(r.hit)) id.get(i).gs.push(g);
  }
  return REPE;
}
const nj = (k, s) => `${(k >> 1) + 1}${k % 2 ? '…' : '.'} ${s}`,
  puntosDe = l => Math.round(l.reduce((s, g) => s + g.res * 50, 0) / l.length),
  lineas = () => REP().lines.filter(l => l.lado === O.lado);
function apV() {
  app.innerHTML = `<div class="pag"><div class="filt" style="margin:0"><h1 style="margin-right:auto">Tus <em>aperturas</em></h1>${O.tab === 'examen' ? '' : `<label class="fila ch mut" style="gap:10px">Repertorio${sel('apbase', repBase(), [['mio', 'El tuyo, de tus partidas'], ['prop', 'El propuesto']])}</label>`}${seg('aplado', O.lado, [
    [0, 'Con blancas'],
    [1, 'Con negras'],
  ])}</div><nav class="sub">${APT.map(([k, n]) => `<a href="#ap-${k}" ${k === O.tab ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav><div class="dos ap"><div class="tabw chico"><div id="tab"></div><div class="bajo" id="apb"></div></div><div id="ap"></div></div></div>`;
  T = new Tablero($('#tab'), apMueve);
  if (O.tab !== 'examen' && repBase() !== 'prop') miV();
  else if (O.tab === 'practicar') {
    if (!O.q || O.q.lado !== O.lado) apCola();
    else apQ();
  } else if (O.tab === 'examen') apX();
  else if (O.tab === 'evaluar') apE();
  else apA(1);
}
ACC.apbase = v => {
  clearTimeout(apT);
  cambiar('aperturas', MIO, () => (MIO.base = v));
  apV();
};
ACC.aplado = v => {
  O.lado = +v;
  O.c = [];
  O.k = 0;
  O.m = null;
  O.id = null;
  O.nodo = null;
  O.q = null;
  clearTimeout(apT);
  X1 = null;
  apV();
};
// Aprender: la línea se recorre en el tablero; las ideas llevan a su jugada.
function apA(todo) {
  const L = lineas();
  let l = L.find(x => x.id === O.id);
  if (!l) {
    l = [...L].sort((a, b) => b.gs.length - a.gs.length)[0];
    O.id = l.id;
    O.k = 0;
  }
  l.s = l.s || sanes(INI, l.u);
  const k = O.k,
    z = l.s[k - 1];
  T.ver({ fen: z ? z.fen : INI, gira: !!l.lado, ult: z ? z.u : '', flechas: l.u[k] ? [[l.u[k], k % 2 === l.lado ? 'var(--ape)' : 'var(--riv)']] : [] });
  $('#apb').innerHTML =
    `<span>${z ? nj(k - 1, z.san) : 'Posición inicial'}</span><div><button class="ib" data-k="apk" data-v="ini" aria-label="Al principio">⏮</button><button class="ib" data-k="apk" data-v="-1" aria-label="Jugada anterior">←</button><button class="ib" data-k="apk" data-v="1" aria-label="Jugada siguiente">→</button><button class="ib" data-k="apk" data-v="fin" aria-label="Al final">⏭</button></div>`;
  if (todo) {
    const gr = [...new Set(L.map(x => x.gr))],
      id = Object.entries(l.k);
    $('#ap').innerHTML =
      `<div class="fila" style="justify-content:space-between;margin-bottom:12px"><h2>${X(l.n)}</h2><button class="bt" data-k="apProba">Practicar esta línea</button></div><div class="lin" id="aplin">${l.s.map((m, i) => `<button data-k="apply" data-v="${i + 1}" class="${i % 2 === l.lado ? 'mia' : ''}">${i % 2 ? '' : i / 2 + 1 + '. '}${X(m.san)}</button>`).join('')}</div>
 ${id.length ? `<div class="ideas" style="margin-top:14px">${id.map(([i, t]) => `<button data-k="apply" data-v="${+i + 1}"><b>${nj(+i, X(l.s[i]?.san))}</b><span>${X(t)}</span></button>`).join('')}</div>` : ''}
 <div class="aplista lst" style="margin-top:22px" tabindex="0">${gr
   .map(
     g =>
       `<h3>${g}</h3>${L.filter(x => x.gr === g)
         .sort((a, b) => b.gs.length - a.gs.length)
         .map(
           x =>
             `<button class="r" style="grid-template-columns:minmax(0,1fr) 96px 104px;min-height:44px" data-k="aplinea" data-v="${x.id}" aria-pressed="${x.id === l.id}" ${tip(
               x.n,
               x.gs.length && ['Partidas tuyas', x.gs.length],
               x.gs.length && ['Puntos', `${puntosDe(x.gs)} %`],
               srs(x) && ['Próximo repaso', toca(x) ? 'ahora' : cuando(srs(x).due), 'ape'],
               srs(x)?.lapses && ['Olvidada', plural(srs(x).lapses, 'vez', 'veces'), 'mal'],
               !srs(x) && 'Sin práctica registrada.',
             )}><span>${X(x.n)}</span><span class="ch ${toca(x) ? '' : estado(x) === 'Aprendida' ? 'bien' : 'mut'}">${estado(x)}</span><span class="mut ch num" style="text-align:right">${x.gs.length ? x.gs.length + (x.gs.length > 1 ? ' partidas' : ' partida') : ''}</span></button>`,
         )
         .join('')}`,
   )
   .join('')}</div>`;
  }
  document.querySelectorAll('#aplin button,.ideas button').forEach(b => b.classList.toggle('on', +b.dataset.v === k));
}
ACC.apk = v => {
  if (repBase() !== 'prop') return miPaso(v);
  const n = REP().lines.find(l => l.id === O.id).u.length;
  O.k = v === 'ini' ? 0 : v === 'fin' ? n : Math.max(0, Math.min(n, O.k + +v));
  apA();
};
ACC.apply = v => {
  O.k = +v;
  apA();
};
ACC.aplinea = v => {
  const y = $('.aplista').scrollTop;
  O.id = v;
  O.k = 0;
  apA(1);
  $('.aplista').scrollTop = y;
};
ACC.apProba = () => {
  O.q = { lado: O.lado, L: [{ l: REP().lines.find(l => l.id === O.id) }], i: 0, una: 1 };
  apAbre();
  ir('ap-practicar');
};
addEventListener('keydown', e => {
  if (VISTA !== 'aperturas' || O.tab !== 'aprender' || /SELECT|INPUT/.test(e.target.tagName)) return;
  const v = { ArrowLeft: '-1', ArrowRight: '1', Home: 'ini', End: 'fin' }[e.key];
  if (v) {
    e.preventDefault();
    ACC.apk(v);
  }
});
// Practicar: el rival juega solo, vos encontrás la tuya. Al completarla se agenda el próximo repaso.
const APM = () => [
  ['repaso', `Para repasar (${lineas().filter(toca).length})`],
  ['toca', 'Más frecuentes en tus partidas'],
  ['nueva', 'Nuevas'],
  ['sale', 'Desvíos del repertorio'],
];
function apCola() {
  if (!O.modo) O.modo = lineas().some(toca) ? 'repaso' : 'toca';
  let L;
  if (O.modo === 'sale')
    L = salidas()
      .slice(0, 20)
      .map(n => ({ n }));
  else {
    L = lineas().sort((a, b) => b.gs.length - a.gs.length);
    if (O.modo === 'nueva') L = L.filter(l => !srs(l));
    if (O.modo === 'repaso') L = L.filter(toca).sort((a, b) => srs(a).due - srs(b).due);
    L = L.map(l => ({ l }));
  }
  O.q = { lado: O.lado, L, i: 0 };
  if (L.length) apAbre();
  apQ();
}
function apAbre() {
  const Q = O.q;
  Object.assign(Q, { k: 0, mal: 0, ay: 0, fin: 0, fen: null, u: '', msg: '', pista: 0 });
  const x = Q.L[Q.i];
  if (x.l) {
    x.l.s = x.l.s || sanes(INI, x.l.u);
    if (x.l.lado) Q.k = 1;
  }
}
function apQ() {
  const Q = O.q;
  if (O.tab !== 'practicar') return;
  const cab = `<div style="margin-bottom:34px">${seg('apmodo', Q.una ? '' : O.modo, APM())}</div>`;
  $('#apb').innerHTML = '';
  if (!Q.L.length) {
    T.ver({ fen: INI, gira: !!O.lado });
    return ($('#ap').innerHTML = cab + (O.modo === 'repaso' ? '<h2>Sin repasos pendientes</h2>' : '<h2>No quedan líneas en esta lista</h2>') + '<p class="mut" style="margin-top:10px">Seleccioná el otro color u otra lista.</p>');
  }
  const x = Q.L[Q.i],
    l = x.l,
    z = l && l.s[Q.k - 1],
    fen = l ? (z ? z.fen : INI) : x.n.fen,
    esp = l ? l.u[Q.k] : x.n.e,
    san = sanes(fen, [esp || ''].filter(Boolean))[0]?.san;
  Q.base = fen;
  Q.esp = esp;
  T.ver({
    fen: Q.fen || fen,
    gira: !!O.lado,
    ult: Q.u || (z ? z.u : ''),
    legales: Q.fin || Q.fen || (l && Q.k % 2 !== l.lado) ? null : legales(new Chess(fen)),
    pista: Q.pista && esp ? esp.slice(0, 2) : null,
    flechas:
      Q.fin && !l
        ? [
            [esp, AZ],
            [x.n.u, RO],
          ]
        : [],
  });
  const jug = l ? l.s.slice(0, Q.k) : [];
  $('#ap').innerHTML =
    cab +
    `<p class="mut">${l ? X(l.gr) : `Jugada ${x.n.mv}`}</p><h1 style="margin:6px 0 12px">${l ? (Q.fin ? 'Línea completa' : X(l.n)) : Q.fin ? 'Era ' + X(san) : '¿Cuál es la jugada de tu repertorio?'}</h1>
 ${l ? `<div class="lin" style="min-height:62px;align-content:start">${jug.map((m, i) => `<span style="padding:3px 7px" class="${i % 2 === l.lado ? '' : 'mut'}">${i % 2 ? '' : i / 2 + 1 + '. '}${X(m.san)}</span>`).join('')}</div>` : ''}
 <div style="min-height:88px;margin-top:10px">${Q.fin && l ? `<p>${Q.mal || Q.ay ? `Terminaste con ${plural(Q.mal, 'error', 'errores')}${Q.ay ? ' y con ayuda' : ''}.` : 'Sin errores y sin ayuda.'} ${Q.mal || Q.ay || estado(l) !== 'Aprendida' ? '' : 'Línea aprendida. '}Vuelve ${cuando(srs(l).due)}.</p>` : Q.fin ? `<p>En tus partidas elegiste ${X(x.n.san)} ${x.n.m} veces acá. ${costo(x.n)}</p>` : Q.msg || '<p class="mut">Jugá tu próxima jugada en el tablero.</p>'}</div>
 <div class="fila">${Q.fin ? `${Q.una ? '<a class="bt" style="text-decoration:none" href="#ap-aprender">Volver a la línea</a>' : '<button class="bt" data-k="apsig">Siguiente</button>'}<button class="b2" data-k="aprep">Repetir</button>` : `<button class="b2" data-k="appista">Pista</button><button class="b2" data-k="apver">Ver la jugada</button>${Q.una ? '<a class="lk" href="#ap-aprender">Volver a la línea</a>' : '<button class="lk" data-k="apsig">Siguiente línea</button>'}`}${Q.una ? '' : `<span class="mut num" style="margin-left:auto">${Q.i + 1} de ${Q.L.length}</span>`}</div>
 <p class="mut ch" style="margin-top:34px">Para jugarla entera hay una partida <a class="lk" href="/tools/openings/#sim">contra Stockfish hasta la jugada 20</a>.</p>`;
}
let apT = 0;
function apMueve(u) {
  if (O.tab === 'examen') return exJuega(u);
  if (repBase() !== 'prop') return O.tab === 'aprender' ? miVa(u) : miJuega(u);
  if (O.tab !== 'practicar') return;
  const Q = O.q,
    x = Q.L[Q.i],
    c = new Chess(Q.base),
    m = jugar(c, u);
  clearTimeout(apT);
  movi();
  sonar(m, O.lado);
  if (u === Q.esp) return apBien();
  setTimeout(suena, 130, 'wrong');
  Q.mal++;
  Q.fen = c.fen();
  Q.u = u;
  Q.msg = `<p class="mal"><b>${X(m.san)}</b> ${x.n && u === x.n.u ? 'es la que solés jugar.' : 'no es la de esta línea.'} Intentá otra.</p>`;
  apQ();
  apT = setTimeout(() => {
    if (O.q === Q && Q.fen) {
      Q.fen = null;
      Q.u = '';
      if (VISTA === 'aperturas') apQ();
    }
  }, 900);
}
function apBien() {
  const Q = O.q,
    x = Q.L[Q.i],
    l = x.l;
  Object.assign(Q, { fen: null, u: '', pista: 0, msg: '' });
  if (!l) {
    Q.fin = 1;
    return apQ();
  }
  const t = l.k[Q.k];
  Q.msg = t ? `<p>${X(t)}</p>` : '<p class="bien">Bien.</p>';
  Q.k++;
  const cierra = () => {
    Q.fin = 1;
    // Repetirla limpia el mismo día no la hace más sabida: solo cuenta si tocaba, si es nueva o si fallaste.
    const e = Q.mal + (Q.ay ? 1 : 0);
    if (e || !srs(l) || toca(l)) calificar(l.id, e);
    setTimeout(suena, 250, e ? 'end' : 'correct');
  };
  if (Q.k >= l.u.length) cierra();
  apQ();
  if (!Q.fin)
    apT = setTimeout(() => {
      if (O.q !== Q || Q.L[Q.i] !== x) return;
      sonar(new Chess(l.s[Q.k - 1].fen).move(l.s[Q.k].san), O.lado);
      Q.k++;
      if (Q.k >= l.u.length) cierra();
      if (VISTA === 'aperturas') apQ();
    }, 550);
}
ACC.apmodo = v => {
  O.modo = v;
  clearTimeout(apT);
  apCola();
};
ACC.apsig = () => {
  clearTimeout(apT);
  O.q.i = (O.q.i + 1) % O.q.L.length;
  apAbre();
  apQ();
};
ACC.aprep = () => {
  clearTimeout(apT);
  apAbre();
  apQ();
};
const apTurno = () => {
  const Q = O.q,
    l = Q.L[Q.i].l;
  return !Q.fin && (!l || Q.k % 2 === l.lado);
};
ACC.appista = () => {
  if (!apTurno()) return;
  clearTimeout(apT);
  O.q.ay = O.q.pista = 1;
  O.q.fen = null;
  O.q.u = '';
  apQ();
};
ACC.apver = () => {
  if (!apTurno()) return;
  clearTimeout(apT);
  O.q.ay = 1;
  apBien();
};
// Evaluar: primera jugada de cada partida que no está en el repertorio.
const costo = n => (n.c == null ? '' : n.c < 2 ? 'No tiene costo: se puede conservar tu jugada.' : `Te cuesta ${num(n.c, 1)} puntos de chances de ganar en promedio.`);
const apG = () => (REP(), G.filter(g => g.pool !== 'PGN' && g.n && g.yo === O.lado && (!S.apool || g.pool === S.apool)));
function salidas() {
  const m = new Map();
  for (const g of apG()) {
    if (g.sal?.why !== 'yo' || MIO.mias[REP().nodes[g.sal.node].key]) continue;
    const n = g.sal.node;
    (m.get(n) || m.set(n, []).get(n)).push([g, g.sal.ply]);
  }
  return [...m]
    .map(([n, L]) => {
      const c = {};
      L.forEach(([g, k]) => {
        const u = jug(g, k);
        c[u] = (c[u] || 0) + 1;
      });
      const u = Object.keys(c).sort((a, b) => c[b] - c[a])[0],
        Q = L.filter(([g, k]) => jug(g, k) === u),
        ev = Q.filter(([g]) => g.ev),
        N = REP().nodes[n];
      return {
        n,
        key: N.key,
        fen: N.fen,
        e: N.e,
        u,
        san: sanes(N.fen, [u])[0]?.san,
        esan: sanes(N.fen, [N.e])[0]?.san,
        m: Q.length,
        todas: L.length,
        gs: Q,
        p: puntosDe(Q.map(q => q[0])),
        mv: (L[0][1] >> 1) + 1,
        c: ev.length ? ev.reduce((s, [g, k]) => s + drop(g, k), 0) / ev.length : null,
      };
    })
    .sort((a, b) => b.m - a.m);
}
function apE() {
  const L = apG(),
    N = salidas(),
    yo = N.reduce((s, n) => s + n.todas, 0),
    x = N.find(n => n.n === O.nodo) || N[0],
    ps = POOLS().filter(p => G.some(g => g.pool === p && g.yo === O.lado)),
    M = Object.keys(MIO.mias).filter(k => k[0] === String(O.lado));
  if (x) O.nodo = x.n;
  T.ver({
    fen: x ? x.fen : INI,
    gira: !!O.lado,
    flechas: x
      ? [
          [x.u, RO],
          [x.e, AZ],
        ]
      : [],
  });
  $('#apb').innerHTML = x
    ? `<span class="fila" style="gap:18px;color:var(--ink)"><span class="cl"><i style="background:var(--fmal)"></i>Jugás ${X(x.san)}</span><span class="cl"><i style="background:var(--fle)"></i>Repertorio: ${X(x.esan)}</span></span>`
    : '';
  $('#ap').innerHTML =
    `<div class="fila" style="justify-content:space-between;flex-wrap:nowrap;align-items:start;margin-bottom:18px"><p style="font:500 23px/1.25 News">${L.length ? `En el ${Math.round((yo / L.length) * 100)} % de ${miles(L.length)} partidas jugaste algo distinto del repertorio propuesto.` : 'No hay partidas con ese filtro.'}</p>${sel('apool', S.apool, [['', 'Todos los ritmos'], ...ps.map(p => [p, p])])}</div>
 <table><thead><tr><th>Jugada</th><th style="text-align:left">Jugás</th><th style="text-align:left">Repertorio</th><th>Veces</th><th>Puntos</th><th>Te cuesta</th></tr></thead><tbody>${N.slice(
   0,
   8,
 )
   .map(
     n =>
       `<tr data-a data-k="apnodo" data-v="${n.n}" tabindex="0" class="${n === x ? 'on' : ''}" ${tipWDL(`${n.mv}${O.lado ? '…' : '.'} ${n.san}`, n.gs.map(q => q[0]))}><td>${n.mv}</td><td style="text-align:left"><b>${X(n.san)}</b></td><td style="text-align:left">${X(n.esan)}</td><td>${n.m}</td><td class="${n.m < 20 ? 'mut' : ''}">${n.p} %</td><td class="${n.c >= 5 ? 'mal' : 'mut'}">${n.c == null ? '—' : n.c < 2 ? 'nada' : num(n.c, 1)}</td></tr>`,
   )
   .join('')}</tbody></table>
 ${
   x
     ? `<div style="margin-top:20px"><p>${costo(x)}</p><div class="fila" style="margin-top:14px"><button class="bt" data-k="apsale">Practicar estas posiciones</button><button class="b2" data-k="apmia" data-v="${X(x.key)}">Conservar ${X(x.san)}</button></div></div><h3 style="margin:26px 0 8px">Últimas partidas con ${X(x.san)}</h3><div class="lst">${x.gs
         .slice(0, 4)
         .map(([g, k]) => filaP(g, 1, k))
         .join('')}</div>`
     : ''
 }
 ${M.length ? `<div class="fila" style="margin-top:20px"><span class="mut">Jugada conservada:</span>${M.map(k => `<button class="lk" data-k="apmia" data-v="${X(k)}" aria-label="Volver a la del repertorio">${X(MIO.mias[k])} ×</button>`).join('')}</div>` : ''}<p class="mut ch" style="margin-top:18px">«Te cuesta» son puntos de chances de ganar, según Stockfish. El repertorio es una propuesta y se puede modificar.</p>`;
}
ACC.apool = v => {
  S.apool = v;
  apE();
};
ACC.apnodo = v => {
  O.nodo = +v;
  apE();
};
ACC.apsale = () => {
  O.modo = 'sale';
  O.q = null;
  ir('ap-practicar');
};
ACC.apmia = v => {
  const n = MIO.mias[v] ? null : salidas().find(n => n.key === v);
  cambiar('aperturas', MIO, () => {
    if (n) MIO.mias[v] = `${n.mv}${O.lado ? '…' : '.'} ${n.san}`;
    else delete MIO.mias[v];
  });
  O.nodo = null;
  O.q = null;
  apE();
};

