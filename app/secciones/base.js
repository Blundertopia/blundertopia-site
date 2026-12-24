const $ = s => document.querySelector(s),
  app = $('#app'),
  X = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  fecha = t => {
    const d = LOC(t);
    return d.getDate() + ' ' + MES[d.getMonth()] + ' ' + d.getFullYear();
  };
const AZ = 'var(--fle)',
  RO = 'var(--fmal)',
  RES = ['p', 't', 'g'],
  RT = ['Derrota', 'Tablas', 'Victoria'];
const legales = c => c.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')),
  jugar = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
const sanes = (fen, us) => {
  const c = new Chess(fen),
    o = [];
  for (const u of us) {
    const m = jugar(c, u);
    if (!m) break;
    o.push({ u, san: m.san, fen: c.fen() });
  }
  return o;
};
const evs = c => (Math.abs(c) > 9000 ? (c < 0 ? '−' : '') + 'M' + Math.max(0, 10000 - Math.abs(c)) : (c > 0 ? '+' : c < 0 ? '−' : '') + num(Math.abs(c) / 100, 1));
const clase = d => (d >= 15 ? 3 : d >= 10 ? 2 : d >= 5 ? 1 : 0),
  SIG = ['', '?!', '?', '??'],
  COL = ['var(--cal)', 'var(--med)', 'var(--err)', 'var(--mal)'],
  TEMA = { acc: 'cal', aten: 'cal', limpia: 'cal', capt: 'cal', jaque: 'cal', grave: 'mal', error: 'mal', suerte: 'mal', seg: 'tpo', reloj: 'tpo', largo: 'tpo' },
  tema = m => `--t:var(--${TEMA[m] || 'ac'})`,
  NOM = ['Buena', 'Imprecisión', 'Error', 'Error grave'];
// Lo que elegiste en cada pantalla. Queda en este navegador; tus exámenes y tu repertorio van a la base (aperturas.js).
let S = {
  pool: '', // se elige solo: el ritmo online que más jugaste
  per: '1000',
  color: '',
  sub: 'resumen',
  met: 'grave',
  dim: 'pensar',
  f: {},
  ptipo: '',
  pres: '',
  pq: '',
  pn: 40,
  modo: 0,
  ap: null,
  mot: null,
  arl: 0,
  arb: [],
  apool: '',
  dia: null,
  dpool: '',
  dn: 30,
  dd: 0,
  prop: 0,
};
const GUARDA = ['pool', 'per', 'color', 'modo', 'dpool', 'dn', 'prop', 'ptipo'];
try {
  Object.assign(S, JSON.parse(localStorage.getItem('cj-secciones') || '{}'));
} catch {}
const guardar = () => {
  try {
    localStorage.setItem('cj-secciones', JSON.stringify(Object.fromEntries(GUARDA.map(k => [k, S[k]]))));
  } catch {}
};
// El ritmo elegido puede no existir todavía: queda el online que más jugaste.
function elegirRitmo() {
  if (!G.some(g => g.pool === S.pool)) S.pool = POOLS().find(p => p !== 'Maia') || 'Maia';
  if (S.dpool && !G.some(g => g.pool === S.dpool)) S.dpool = '';
  if (S.ptipo && !G.some(g => g.pool === S.ptipo)) S.ptipo = '';
}
const ACC = {};
let T = null, // el tablero de la pantalla
  VISTA = '';
// Clics: data-k nombra una acción de ACC y data-v su valor.
document.addEventListener('click', e => {
  const b = e.target.closest('[data-k]');
  if (b && b.tagName !== 'SELECT' && b.tagName !== 'INPUT') ACC[b.dataset.k](b.dataset.v, b);
});
document.addEventListener('change', e => {
  const b = e.target.closest('select[data-k]');
  if (b) ACC[b.dataset.k](b.value, b);
});
const seg = (k, v, L) =>
  `<div class="seg">${L.map(([a, b]) => `<button data-k="${k}" data-v="${X(a)}" aria-pressed="${String(a) === String(v)}">${X(b)}</button>`).join('')}</div>`;
const sel = (k, v, L, id) =>
  `<select data-k="${k}" id="${id || k}">${L.map(([a, b]) => `<option value="${X(a)}" ${String(a) === String(v) ? 'selected' : ''}>${X(b)}</option>`).join('')}</select>`;
const fenEn = (g, k) => {
  const c = new Chess();
  for (let i = 0; i < k; i++) jugar(c, jug(g, i));
  return c.fen();
};
const chispa = (g, w = 110, h = 26) => {
  if (!g.ev) return '<span></span>';
  const n = g.n,
    st = Math.max(1, n / 40),
    a = [];
  for (let i = 0; i <= n; i += st) {
    let w1 = gan(cp(g, i | 0));
    if (g.yo) w1 = 100 - w1;
    a.push(((i / n) * w).toFixed(1) + ' ' + (h - (w1 / 100) * h).toFixed(1));
  }
  return `<svg width="${w}" height="${h}" aria-hidden="true"><path d="M0 ${h / 2}H${w}" stroke="var(--ln)"/><path d="M${a.join('L')}" fill="none" stroke="var(--mut)" stroke-width="1.6"/></svg>`;
};
const partidaURL = (g, k) => '/tools/review/?partida=' + encodeURIComponent(g.id) + (k != null ? '&jugada=' + (k + 1) : '');
ACC.abrirP = v => {
  const [i, k] = v.split('-');
  location.href = partidaURL(G[i], k ? +k : null);
};
const segundos = (g, s) => {
  let t = 0,
    n = 0;
  for (let k = s; k < g.n; k += 2) {
    const x = C[2][g.a + k];
    if (x !== 255) {
      t += x;
      n++;
    }
  }
  return n ? t / n : null;
};
const plural = (n, a, b) => `${miles(n)} ${n === 1 ? a : b}`,
  miles = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
// Ficha al pasar el mouse: un título y renglones [nombre, valor, color]. Con valor '' es un subtítulo.
const tip = (titulo, ...filas) =>
  `data-tip="${X([titulo, ...filas.filter(Boolean).map(f => (Array.isArray(f) ? f.join('\t') : f))].join('\n'))}"`;
const tipPartida = g => {
  const y = g.yo,
    seg = segundos(g, y);
  return tip(
    `${RT[g.res]} contra ${g.opp}`,
    g.ev && ['Precisión', `${g.acc[y]} % (rival ${g.acc[1 - y]} %)`, 'cal'],
    g.ev && ['Graves y errores', `${g.lado[y].gr} y ${g.lado[y].er}`, 'mal'],
    seg != null && ['Tiempo por jugada', num(seg, 1) + ' s', 'tpo'],
    g.ap !== 'Sin nombre' && ['Apertura', g.ap, 'ape'],
    `${plural(Math.ceil(g.n / 2), 'jugada', 'jugadas')} con ${y ? 'negras' : 'blancas'}`,
  );
};
// c: versión corta. k: la jugada en la que se abre.
const filaP = (g, c, k) =>
  `<a class="r" href="${partidaURL(g, k)}" ${tipPartida(g)} style="grid-template-columns:${c ? '9px minmax(0,1fr) 84px 46px' : '9px minmax(130px,1.1fr) minmax(150px,1.5fr) 96px 110px 116px 74px 120px'}"><span class="res ${RES[g.res]}"></span><span class="eli"><b>${X(g.opp)}</b>${g.o && g.pool !== 'Maia' ? ` <span class="mut">${X(g.o)}</span>` : ''}${c ? `<br><span class="mut ch">${fecha(g.t).replace(/ \d{4}$/, '')} · ${X(g.pool === 'Maia' ? g.tc : g.fam)}</span>` : ''}</span>${c ? '' : `<span class="eli mut">${X(g.ap === 'Sin nombre' ? '' : g.ap)}</span><span class="mut num">${X(g.tc)}</span><span class="mut num">${fecha(g.t)}</span>`}${chispa(g, c ? 84 : 110)}<span class="num" style="text-align:right">${g.ev ? g.acc[g.yo] + ' %' : '—'}</span>${c ? '' : `<span class="ch ${g.gr ? 'mal' : 'mut'}" style="text-align:right">${!g.ev ? 'sin analizar' : g.gr ? g.gr + (g.gr > 1 ? ' graves' : ' grave') : 'sin graves'}</span>`}</a>`;
// Quien recién llega no tiene partidas: en vez de una pantalla vacía, cómo empezar.
const sinPartidas = t =>
  `<div class="sinp"><h2>No hay partidas registradas</h2><p class="mut">${t}</p><div class="fila"><a class="bt" href="/secciones/#jugar">Jugar con Maia</a><a class="b2" href="/connect/">Conectar cuenta</a></div></div>`;
const ICO = {
    jugar: 'M8.2 16c0-2.8 4.4-3.2 4.8-6l-4.4 2.4-3.2-2 5.2-5.6.4-2.4 2.4 2.4c4.4.4 6 5.2 4.8 11.2ZM10.8 7.6h.1M6.6 18.8h10.8M4.6 21.6h14.8',
    tujugada: 'M4 10a8 8 0 1 1 2 8M4 4v6h6m2-3v5l3 2',
    errores: 'M17 3l4 4-4 4M3 11V9a2 2 0 0 1 2-2h16M7 21l-4-4 4-4M21 13v2a2 2 0 0 1-2 2H3',
    puzzles: 'M4 4h7v4a2 2 0 1 0 4 0V4h5v7h-4a2 2 0 1 0 0 4h4v5h-7v-4a2 2 0 1 0-4 0v4H4Z',
    vision: 'M2 12Q12-3 22 12 12 27 2 12ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
    finales: 'M12 2v7m-3-4h6M7 17 4 12C2 7 8 6 12 10c4-4 10-3 8 2l-3 5M7 17h10l1 4H6Z',
    sesion: 'M3 7h4l10 10h4m-3-3 3 3-3 3M3 17h4l3-3m4-4 3-3h4m-3-3 3 3-3 3',
    tipo: 'M4 5h16l-6 8v6l-4 2v-8Z',
    aperturas: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6Zm0 0v14M5 9h4m-4 4h3',
    m1: 'M4 20h16M7 17V9L5 7V3h3v3h3V3h2v3h3V3h3v4l-2 2v8H7Zm0-7h10',
    m2: 'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5ZM12 6v12M8 10h8',
  },
  ICOL = { tujugada: 'mal', errores: 'mal', tipo: 'mal', puzzles: 'cal', vision: 'cal', finales: 'cal', aperturas: 'ape' },
  ic = k => `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true" style="color:var(--${ICOL[k] || 'ac'})"><path d="${ICO[k]}"/></svg>`;
// [clave, nombre, dónde está, para qué sirve]
const HERR = [
  ['tujugada', 'Corregir jugadas', '/tools/blunder/', 'Posiciones de tus partidas con errores. Encontrá la mejor jugada.'],
  ['errores', 'Error repetido', '/tools/blunder/?modo=repetidos', 'Repaso espaciado de tus errores más frecuentes.'],
  ['puzzles', 'Puzzles de táctica', '/tools/puzzles/', 'Combinaciones de Lichess sobre tus temas más débiles.'],
  ['vision', 'Detectar amenazas', '/tools/vision/', 'Ver qué ataca cada pieza antes de mover.'],
  ['finales', 'Mis finales', '/tools/endgames/', 'Finales de tus partidas para practicar.'],
  ['sesion', 'Práctica mixta', '/#sesion', 'Quince posiciones mezcladas.'],
];
const gravesDe = L => {
  const o = [];
  for (const g of L) if (g.ev) for (let k = g.yo; k < g.n; k += 2) if (drop(g, k) >= 15) o.push([g, k]);
  return o;
};
const causas = L => {
  const n = {};
  for (const [g, k] of L) {
    const t = texto(g, k);
    if (t) n[t[1]] = (n[t[1]] || 0) + 1;
  }
  return Object.entries(n)
    .map(([a, b]) => [+a, b])
    .sort((a, b) => b[1] - a[1]);
};

const drop = (g, k) => C[1][g.a + k];
// Todo lo que tiene data-tip muestra su ficha al pasar el mouse o al llegar con el teclado.
function ficha(b, x, y) {
  let t = $('#tip');
  if (!b) return t && t.remove();
  if (!t) {
    t = document.createElement('div');
    t.id = 'tip';
    t.setAttribute('role', 'tooltip');
    document.body.append(t);
  }
  if (t.dataset.de !== b.dataset.tip) {
    t.dataset.de = b.dataset.tip;
    const [titulo, ...filas] = b.dataset.tip.split('\n');
    t.innerHTML =
      `<b>${X(titulo)}</b>` +
      filas
        .map(f => f.split('\t'))
        .map(([n, v, c]) => (!v ? `<p${v === '' ? ' class="tipsub"' : ''}>${X(n)}</p>` : `<span>${c ? `<i style="background:var(--${c})"></i>` : ''}${X(n)}</span><span>${X(v)}</span>`))
        .join('');
  }
  const w = t.offsetWidth,
    h = t.offsetHeight,
    arriba = y - h - 16;
  t.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px';
  t.style.top = (arriba > 6 ? arriba : Math.min(innerHeight - h - 8, y + 22)) + 'px';
}
document.addEventListener('pointermove', e => e.pointerType !== 'touch' && ficha(e.target.closest?.('[data-tip]'), e.clientX, e.clientY));
document.addEventListener('focusin', e => {
  const b = e.target.closest('[data-tip]');
  if (!b || !e.target.matches(':focus-visible')) return;
  const r = b.getBoundingClientRect();
  ficha(b, r.left + r.width / 2, r.top);
});
for (const k of ['focusout', 'click', 'scroll']) addEventListener(k, () => $('#tip')?.remove(), k === 'scroll' ? true : false);
// En el celular la ficha se abre con un toque y se va con el siguiente o al deslizar.
addEventListener('click', e => e.pointerType === 'touch' && ficha(e.target.closest?.('[data-tip]'), e.clientX, e.clientY));
document.documentElement.addEventListener('pointerleave', () => $('#tip')?.remove());
