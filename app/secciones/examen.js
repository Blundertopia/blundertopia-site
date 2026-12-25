/* ---------- Examen de aperturas ---------- */
// El libro es un grafo de posiciones: B.E[i] = [jugada, destino, peso, veces que te la jugaron]... Así las transposiciones cuentan.
let B = null,
  X1 = null;
async function libro() {
  if (B) return B;
  const r = await fetch('/secciones/libro.json.gz');
  if (!r.ok) throw Error('Falta el libro de aperturas');
  const j = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
  const E1 = j.E.map(e => {
      const o = [];
      for (let i = 0; i < e.length; i += 3) o.push({ u: uci(e[i]), t: e[i + 1], w: e[i + 2], v: 0 });
      return o;
    }),
    R = E1.map(() => []);
  E1.forEach((e, i) => e.forEach(a => R[a.t].push(i)));
  // Cuántas veces te jugó un rival cada jugada del libro.
  for (const g of G) {
    if (g.pool === 'PGN' || g.pool === 'Maia') continue;
    for (let i = 0, k = 0; k < g.n; k++) {
      const a = E1[i].find(a => a.u === jug(g, k));
      if (!a) break;
      if (k % 2 !== g.yo) a.v++;
      i = a.t;
    }
  }
  const nom = new Map(j.N.map(([i, n]) => [i, j.S[n]])),
    fam = new Map();
  for (const [i, n] of nom) {
    const f = n.split(':')[0];
    (fam.get(f) || fam.set(f, []).get(f)).push(i);
  }
  // K: qué posición del libro es un tablero. Pa: por dónde se llega, con las jugadas de más teoría primero.
  const K = new Map(),
    Pa = E1.map(() => null),
    tab = ['0' + journeyRepertorio.START];
  for (const q = [0]; q.length; ) {
    const i = q.shift();
    K.set(tab[i], i);
    for (const a of [...E1[i]].sort((a, b) => b.w - a.w))
      if (!tab[a.t]) {
        tab[a.t] = 1 - tab[i][0] + journeyRepertorio.step(tab[i].slice(1), a.u);
        Pa[a.t] = [i, a.u];
        q.push(a.t);
      }
  }
  return (B = { E: E1, R, nom, fam, K, Pa });
}
// Desde qué posiciones todavía se puede llegar a la apertura elegida.
function llega(f) {
  const s = new Set(B.fam.get(f)),
    q = [...s];
  while (q.length)
    for (const p of B.R[q.pop()])
      if (!s.has(p)) {
        s.add(p);
        q.push(p);
      }
  return s;
}
const familias = () => {
  const c = {};
  G.forEach(g => {
    if (g.yo === O.lado && B.fam.has(g.fam)) c[g.fam] = (c[g.fam] || 0) + 1;
  });
  return [...B.fam]
    .filter(([f, l]) => l.length >= 6 || c[f] >= 10)
    .map(([f]) => [f, c[f] || 0])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};
const exMarca = () => MIO.ex.filter(e => e.l === O.lado),
  exMejor = f =>
    Math.max(
      -1,
      ...exMarca()
        .filter(e => e.f === f)
        .map(e => e.n),
    );
async function apX() {
  if (!B) {
    $('#ap').innerHTML = '<p class="mut">Abriendo el libro…</p>';
    T.ver({ fen: INI, gira: !!O.lado });
    await libro();
    if (VISTA !== 'aperturas' || O.tab !== 'examen') return;
  }
  if (O.rec) return recV();
  if (X1 && X1.lado === O.lado) return pintaX();
  const F = familias(),
    m = new Map();
  exMarca().forEach(e => {
    const x = m.get(e.f) || { n: 0, b: 0, u: 0 };
    x.n++;
    x.b = Math.max(x.b, e.n);
    x.u = e.n;
    m.set(e.f, x);
  });
  if (!B.fam.has(MIO.exf)) MIO.exf = '';
  T.ver({ fen: INI, gira: !!O.lado });
  $('#apb').innerHTML = '';
  $('#ap').innerHTML =
    `<h1>Hasta dónde <em>llegás</em></h1><p style="margin:14px 0 24px;max-width:560px">Examen de memoria, sin pistas. El rival responde con jugadas del libro y el examen termina con tu primera jugada que no figure en él.</p>
 <label class="mut ch" for="exf" style="display:grid;gap:6px;max-width:420px">Qué apertura${sel('exf', MIO.exf, [['', 'Cualquiera'], ...F.map(([f, n]) => [f, n ? `${f} (${n} ${n > 1 ? 'partidas' : 'partida'})` : f])])}</label><div class="fila" style="margin-top:18px"><button class="bt" data-k="exya" style="min-width:200px">Empezar</button>${recNombres().length ? '<button class="b2" data-k="recya">Reconocer aperturas</button>' : ''}</div>
 ${
   m.size
     ? `<h2 style="margin:38px 0 8px">Tus exámenes</h2><table><thead><tr><th>Apertura</th><th>Mejor</th><th>Último</th><th>Veces</th></tr></thead><tbody>${[...m]
         .sort((a, b) => b[1].n - a[1].n)
         .slice(0, 8)
         .map(
           ([f, x]) => `<tr data-a data-k="exde" data-v="${X(f)}" tabindex="0"><td>${X(f || 'Cualquiera')}</td><td><b>${x.b}</b></td><td>${x.u}</td><td>${x.n}</td></tr>`,
         )
         .join('')}</tbody></table><p class="mut ch" style="margin-top:8px">Jugadas de libro acertadas. Seleccioná una fila para repetir ese examen.</p>`
     : ''
 }`;
}
ACC.exf = v => {
  cambiar('aperturas', MIO, () => (MIO.exf = v));
};
ACC.exde = v => {
  MIO.exf = v;
  ACC.exya();
};
ACC.exotra = () => {
  clearTimeout(apT);
  X1 = null;
  apX();
};
ACC.exya = () => {
  clearTimeout(apT);
  X1 = { lado: O.lado, f: MIO.exf || '', i: 0, c: new Chess(), s: [], u: [], n: 0, nom: '', fin: '', av: '', ok: MIO.exf ? llega(MIO.exf) : null, den: 0 };
  pintaX();
  if (O.lado) exRival();
};
const exPuede = a => !X1.ok || X1.den || X1.ok.has(a.t);
function exPaso(a) {
  const x = X1,
    m = jugar(x.c, a.u);
  sonar(m, x.lado);
  x.s.push(m.san);
  x.u.push(a.u);
  x.i = a.t;
  const n = B.nom.get(a.t);
  if (n) {
    x.nom = n;
    if (x.f && n.split(':')[0] === x.f) x.den = 1;
  }
}
// El rival elige al azar, con más peso para lo que te jugaron y para las líneas con más teoría.
// Al principio evita las jugadas que terminan el libro enseguida.
const exResp = () => {
  const L = B.E[X1.i].filter(exPuede),
    H = X1.s.length < 16 ? L.filter(a => B.E[a.t].some(b => B.E[b.t].some(c => B.E[c.t].length))) : [];
  return H.length ? H : L;
};
function exRival() {
  const x = X1;
  apT = setTimeout(() => {
    if (X1 !== x || x.fin) return;
    const L = exResp();
    if (!L.length) return exFin('libro');
    const w = a => (a.w * a.w) / 3 + 3 * a.v;
    let q = Math.random() * L.reduce((s, a) => s + w(a), 0),
      a = L[0];
    for (a of L) {
      q -= w(a);
      if (q <= 0) break;
    }
    exPaso(a);
    if (!B.E[x.i].length) return exFin('libro');
    if (VISTA === 'aperturas' && O.tab === 'examen') pintaX();
  }, 500);
}
function exFin(f) {
  const x = X1;
  x.fin = f;
  x.rec = exMejor(x.f);
  x.L = x.L || B.E[x.i].filter(exPuede).sort((a, b) => b.w - a.w);
  const e = { t: Date.now(), l: x.lado, f: x.f, n: x.n, a: x.nom };
  cambiar('aperturas', MIO, () => {
    if (!MIO.ex.some(a => a.t === e.t)) MIO.ex = MIO.ex.concat(e).slice(-1000);
  });
  suena(f === 'fuera' ? 'wrong' : 'correct');
  if (VISTA === 'aperturas' && O.tab === 'examen') pintaX();
}
function exJuega(u) {
  const x = X1;
  if (!x || x.fin || x.c.turn() !== 'wb'[x.lado]) return;
  const a = B.E[x.i].find(a => a.u === u);
  movi();
  x.av = '';
  if (!a) {
    x.fen = x.c.fen();
    x.mala = u;
    x.msan = sanes(x.fen, [u])[0].san;
    return exFin('fuera');
  }
  if (!exPuede(a)) {
    x.av = `<b>${X(sanes(x.c.fen(), [u])[0].san)}</b> está en el libro, pero no lleva a ${X(x.f)}. Intentá otra.`;
    return pintaX();
  }
  exPaso(a);
  x.n++;
  if (!B.E[x.i].filter(exPuede).length) return exFin('libro');
  pintaX();
  exRival();
}
function exSigue() {
  let i = X1.i,
    o = [],
    v = new Set();
  for (let k = 0; k < 8; k++) {
    const L = B.E[i].filter(a => !v.has(a.t) && (k || exPuede(a))).sort((a, b) => b.w - a.w);
    if (!L.length) break;
    o.push(L[0].u);
    v.add(L[0].t);
    i = L[0].t;
  }
  return sanes(X1.c.fen(), o);
}
function pintaX() {
  const x = X1,
    mio = !x.fin && x.c.turn() === 'wb'[x.lado],
    q = x.fin === 'fuera' || x.fin === 'dejo',
    S1 = q ? (x.sg = x.sg || exSigue()) : [],
    z = x.ve ? S1[x.ve - 1] : null;
  T.ver({
    fen: z ? z.fen : x.c.fen(),
    gira: !!x.lado,
    ult: z ? z.u : x.u.at(-1) || '',
    legales: mio ? legales(x.c) : null,
    flechas: z || !x.fin ? [] : [...(x.L || []).slice(0, 3).map(a => [a.u, 'var(--ape)']), ...(x.mala ? [[x.mala, RO]] : [])],
  });
  $('#apb').innerHTML = '';
  const p =
      x.s.map((s, i) => `<span style="padding:3px 7px" class="${i % 2 === x.lado ? '' : 'mut'}">${i % 2 ? '' : i / 2 + 1 + '. '}${X(s)}</span>`).join('') +
      (x.mala ? `<span style="padding:3px 7px" class="mal"><b>${x.s.length % 2 ? '' : x.s.length / 2 + 1 + '. '}${X(x.msan)}</b></span>` : ''),
    tit = x.f || 'Cualquier apertura';
  $('#ap').innerHTML =
    `<p class="mut">Examen · ${X(tit)}</p>${x.fin ? `<div class="exn"><b class="n">${x.n}</b><div><h2>${x.n === 1 ? 'jugada' : 'jugadas'} de libro</h2><p class="mut">${x.rec < 0 ? 'Primera marca en este examen.' : x.n > x.rec ? `Superaste tu marca, que era ${x.rec}.` : x.n === x.rec ? 'Igualaste tu marca.' : `Tu marca es ${x.rec}.`}</p></div></div>` : `<h1 style="margin:6px 0 12px">${mio ? 'Tu turno' : 'Juega el rival'}</h1>`}
 <div class="lin" style="min-height:62px;align-content:start">${p}</div>${x.fin && x.nom ? `<p style="margin-top:4px">Llegaste a <b>${X(x.nom)}</b>.</p>` : ''}
 ${
   x.fin
     ? `<div style="margin-top:18px">${
         x.fin === 'libro'
           ? '<p>Completaste el libro sin desvíos.</p>'
           : `<p>${x.mala ? `<b class="mal">${X(x.msan)}</b> no está en el libro. Puede ser jugable, pero no es teoría.` : 'Examen interrumpido.'}</p>${
               x.L.length
                 ? `<h3 style="margin:18px 0 6px">En el libro estaba</h3><p>${x.L.slice(0, 6)
                     .map(a => `<b>${X(sanes(x.c.fen(), [a.u])[0].san)}</b>${B.nom.get(a.t) ? ` <span class="mut">${X(B.nom.get(a.t))}</span>` : ''}`)
                     .join('<br>')}</p>`
                 : ''
             }${S1.length > 1 ? `<h3 style="margin:18px 0 4px">Cómo seguía</h3><div class="lin">${S1.map((m, i) => `<button data-k="exve" data-v="${i + 1}" class="${i % 2 ? '' : 'mia'} ${x.ve === i + 1 ? 'on' : ''}">${X(m.san)}</button>`).join('')}</div>` : ''}`
       }</div>
 <div class="fila" style="margin-top:24px"><button class="bt" data-k="exya">Rendir de nuevo</button><button class="b2" data-k="exotra">Elegir otra apertura</button></div>`
     : `<div style="min-height:52px;margin-top:10px">${x.av ? `<p>${x.av}</p>` : `<p class="mut">${x.n ? `Llevás ${x.n} ${x.n === 1 ? 'jugada' : 'jugadas'} de libro${x.nom ? ` en <b style="color:var(--ape)">${X(x.nom)}</b>` : ''}.` : 'Jugá la línea de memoria.'}</p>`}</div><div class="fila"><button class="b2" data-k="exdejo">Terminar acá</button></div>`
 }`;
}
ACC.exdejo = () => {
  clearTimeout(apT);
  if (X1 && !X1.fin) {
    if (X1.c.turn() !== 'wb'[X1.lado]) return exRivalYa();
    exFin('dejo');
  }
};
const exRivalYa = () => {
  X1.L = [];
  exFin('dejo');
};
ACC.exve = v => {
  X1.ve = X1.ve === +v ? 0 : +v;
  pintaX();
};

