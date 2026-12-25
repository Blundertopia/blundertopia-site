/* ---------- Aperturas ---------- */
const APT = [
    ['aprender', 'Learn'],
    ['practicar', 'Practice'],
    ['examen', 'Exam'],
    ['evaluar', 'In your games'],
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
  app.innerHTML = `<div class="pag"><div class="filt" style="margin:0"><h1 style="margin-right:auto">Your <em>openings</em></h1>${O.tab === 'examen' ? '' : `<label class="fila ch mut" style="gap:10px">Repertoire${sel('apbase', repBase(), [['mio', 'Yours, from your games'], ['prop', 'The suggested one']])}</label>`}${seg('aplado', O.lado, [
    [0, 'As White'],
    [1, 'As Black'],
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
  cambiar('openings', MIO, () => (MIO.base = v));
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
    `<span>${z ? nj(k - 1, z.san) : 'Starting position'}</span><div><button class="ib" data-k="apk" data-v="ini" aria-label="To the start">⏮</button><button class="ib" data-k="apk" data-v="-1" aria-label="Previous move">←</button><button class="ib" data-k="apk" data-v="1" aria-label="Next move">→</button><button class="ib" data-k="apk" data-v="fin" aria-label="To the end">⏭</button></div>`;
  if (todo) {
    const gr = [...new Set(L.map(x => x.gr))],
      id = Object.entries(l.k);
    $('#ap').innerHTML =
      `<div class="fila" style="justify-content:space-between;margin-bottom:12px"><h2>${X(l.n)}</h2><button class="bt" data-k="apProba">Practice this line</button></div><div class="lin" id="aplin">${l.s.map((m, i) => `<button data-k="apply" data-v="${i + 1}" class="${i % 2 === l.lado ? 'mia' : ''}">${i % 2 ? '' : i / 2 + 1 + '. '}${X(m.san)}</button>`).join('')}</div>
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
               x.gs.length && ['Your games', x.gs.length],
               x.gs.length && ['Points', `${puntosDe(x.gs)}%`],
               srs(x) && ['Next review', toca(x) ? 'now' : cuando(srs(x).due), 'ape'],
               srs(x)?.lapses && ['Forgotten', plural(srs(x).lapses, 'time', 'times'), 'mal'],
               !srs(x) && 'No practice recorded.',
             )}><span>${X(x.n)}</span><span class="ch ${toca(x) ? '' : estado(x) === 'Learned' ? 'bien' : 'mut'}">${estado(x)}</span><span class="mut ch num" style="text-align:right">${x.gs.length ? x.gs.length + (x.gs.length > 1 ? ' games' : ' game') : ''}</span></button>`,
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
  if (VISTA !== 'openings' || O.tab !== 'aprender' || /SELECT|INPUT/.test(e.target.tagName)) return;
  const v = { ArrowLeft: '-1', ArrowRight: '1', Home: 'ini', End: 'fin' }[e.key];
  if (v) {
    e.preventDefault();
    ACC.apk(v);
  }
});
// Practicar: el rival juega solo, vos encontrás la tuya. Al completarla se agenda el próximo repaso.
const APM = () => [
  ['repaso', `To review (${lineas().filter(toca).length})`],
  ['toca', 'Most frequent in your games'],
  ['nueva', 'New'],
  ['sale', 'Departures from the repertoire'],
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
    return ($('#ap').innerHTML = cab + (O.modo === 'repaso' ? '<h2>No reviews due</h2>' : '<h2>No lines left in this list</h2>') + '<p class="mut" style="margin-top:10px">Select the other color or another list.</p>');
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
    `<p class="mut">${l ? X(l.gr) : `Move ${x.n.mv}`}</p><h1 style="margin:6px 0 12px">${l ? (Q.fin ? 'Line complete' : X(l.n)) : Q.fin ? 'It was ' + X(san) : 'What is your repertoire move?'}</h1>
 ${l ? `<div class="lin" style="min-height:62px;align-content:start">${jug.map((m, i) => `<span style="padding:3px 7px" class="${i % 2 === l.lado ? '' : 'mut'}">${i % 2 ? '' : i / 2 + 1 + '. '}${X(m.san)}</span>`).join('')}</div>` : ''}
 <div style="min-height:88px;margin-top:10px">${Q.fin && l ? `<p>${Q.mal || Q.ay ? `You finished with ${plural(Q.mal, 'mistake', 'mistakes')}${Q.ay ? ' and with help' : ''}.` : 'No mistakes and no help.'} ${Q.mal || Q.ay || estado(l) !== 'Learned' ? '' : 'Line learned. '}Comes back ${cuando(srs(l).due)}.</p>` : Q.fin ? `<p>In your games you chose ${X(x.n.san)} ${x.n.m} times here. ${costo(x.n)}</p>` : Q.msg || '<p class="mut">Play your next move on the board.</p>'}</div>
 <div class="fila">${Q.fin ? `${Q.una ? '<a class="bt" style="text-decoration:none" href="#ap-aprender">Back to the line</a>' : '<button class="bt" data-k="apsig">Next</button>'}<button class="b2" data-k="aprep">Repeat</button>` : `<button class="b2" data-k="appista">Hint</button><button class="b2" data-k="apver">Show the move</button>${Q.una ? '<a class="lk" href="#ap-aprender">Back to the line</a>' : '<button class="lk" data-k="apsig">Next line</button>'}`}${Q.una ? '' : `<span class="mut num" style="margin-left:auto">${Q.i + 1} of ${Q.L.length}</span>`}</div>
 <p class="mut ch" style="margin-top:34px">To play it all the way there's a game <a class="lk" href="/tools/openings/#sim">against Stockfish up to move 20</a>.</p>`;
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
  Q.msg = `<p class="mal"><b>${X(m.san)}</b> ${x.n && u === x.n.u ? 'is what you usually play.' : 'isn\'t the one in this line.'} Try another.</p>`;
  apQ();
  apT = setTimeout(() => {
    if (O.q === Q && Q.fen) {
      Q.fen = null;
      Q.u = '';
      if (VISTA === 'openings') apQ();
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
  Q.msg = t ? `<p>${X(t)}</p>` : '<p class="bien">Good.</p>';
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
      if (VISTA === 'openings') apQ();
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
const costo = n => (n.c == null ? '' : n.c < 2 ? 'There is no cost: you can keep your move.' : `It costs you ${num(n.c, 1)} points of winning chances on average.`);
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
    ? `<span class="fila" style="gap:18px;color:var(--ink)"><span class="cl"><i style="background:var(--fmal)"></i>You play ${X(x.san)}</span><span class="cl"><i style="background:var(--fle)"></i>Repertoire: ${X(x.esan)}</span></span>`
    : '';
  $('#ap').innerHTML =
    `<div class="fila" style="justify-content:space-between;flex-wrap:nowrap;align-items:start;margin-bottom:18px"><p style="font:500 23px/1.25 News">${L.length ? `In ${Math.round((yo / L.length) * 100)}% of ${miles(L.length)} games you played something different from the suggested repertoire.` : 'There are no games with that filter.'}</p>${sel('apool', S.apool, [['', 'All time controls'], ...ps.map(p => [p, p])])}</div>
 <table><thead><tr><th>Move</th><th style="text-align:left">You play</th><th style="text-align:left">Repertoire</th><th>Times</th><th>Points</th><th>Costs you</th></tr></thead><tbody>${N.slice(
   0,
   8,
 )
   .map(
     n =>
       `<tr data-a data-k="apnodo" data-v="${n.n}" tabindex="0" class="${n === x ? 'on' : ''}" ${tipWDL(`${n.mv}${O.lado ? '…' : '.'} ${n.san}`, n.gs.map(q => q[0]))}><td>${n.mv}</td><td style="text-align:left"><b>${X(n.san)}</b></td><td style="text-align:left">${X(n.esan)}</td><td>${n.m}</td><td class="${n.m < 20 ? 'mut' : ''}">${n.p}%</td><td class="${n.c >= 5 ? 'mal' : 'mut'}">${n.c == null ? '—' : n.c < 2 ? 'nothing' : num(n.c, 1)}</td></tr>`,
   )
   .join('')}</tbody></table>
 ${
   x
     ? `<div style="margin-top:20px"><p>${costo(x)}</p><div class="fila" style="margin-top:14px"><button class="bt" data-k="apsale">Practice these positions</button><button class="b2" data-k="apmia" data-v="${X(x.key)}">Keep ${X(x.san)}</button></div></div><h3 style="margin:26px 0 8px">Latest games with ${X(x.san)}</h3><div class="lst">${x.gs
         .slice(0, 4)
         .map(([g, k]) => filaP(g, 1, k))
         .join('')}</div>`
     : ''
 }
 ${M.length ? `<div class="fila" style="margin-top:20px"><span class="mut">Move kept:</span>${M.map(k => `<button class="lk" data-k="apmia" data-v="${X(k)}" aria-label="Back to the repertoire move">${X(MIO.mias[k])} ×</button>`).join('')}</div>` : ''}<p class="mut ch" style="margin-top:18px">“Costs you” is points of winning chances, according to Stockfish. The repertoire is a suggestion and can be changed.</p>`;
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
  cambiar('openings', MIO, () => {
    if (n) MIO.mias[v] = `${n.mv}${O.lado ? '…' : '.'} ${n.san}`;
    else delete MIO.mias[v];
  });
  O.nodo = null;
  O.q = null;
  apE();
};

