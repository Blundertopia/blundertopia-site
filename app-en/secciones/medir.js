// j: se mide por jugada (p = fila, s = lado). g: se mide por partida.
const METRICAS = {
  acc: { n: 'Accuracy per move', u: '%', d: 1, mas: 1, j: p => C[0][p], q: 'How close you are to the best move, from 0 to 100.' },
  grave: {
    n: 'Blunders',
    u: '%',
    d: 1,
    mas: 0,
    j: p => (C[1][p] >= 15 ? 100 : 0),
    q: 'Out of every 100 moves, how many lose 15 points or more of winning chances.',
  },
  error: {
    n: 'Mistakes and blunders',
    u: '%',
    d: 1,
    mas: 0,
    j: p => (C[1][p] >= 10 ? 100 : 0),
    q: 'Out of every 100 moves, how many lose 10 points or more of winning chances.',
  },
  aten: {
    n: 'Punishing opponent\'s mistakes',
    u: '%',
    d: 0,
    mas: 1,
    j: p => (C[4][p] & 32 ? (C[1][p] < 10 ? 100 : 0) : null),
    q: 'When the opponent goes wrong, how often your reply isn\'t another mistake.',
  },
  suerte: {
    n: 'Mistakes not punished by the opponent',
    u: '%',
    d: 0,
    mas: 1,
    j: (p, g) => (C[1][p] >= 10 && p + 1 < g.a + g.n ? (C[1][p + 1] >= 10 ? 100 : 0) : null),
    q: 'After a mistake of yours, how often the opponent also errs.',
  },
  seg: { n: 'Time per move', u: ' s', d: 1, mas: -1, j: p => (C[2][p] === 255 ? null : C[2][p]), q: 'Seconds you think on each move.' },
  reloj: { n: 'Clock you have left', u: '%', d: 0, mas: -1, j: p => (C[3][p] === 255 ? null : C[3][p]), q: 'Share of the starting time you have left when you move.' },
  capt: { n: 'Captures', u: '%', d: 1, mas: -1, j: p => (C[4][p] & 64 ? 100 : 0), q: 'What share of your moves captures something.' },
  jaque: { n: 'Checks', u: '%', d: 1, mas: -1, j: p => (C[4][p] & 128 ? 100 : 0), q: 'What share of your moves gives check.' },
  puntos: { n: 'Points scored', u: '%', d: 0, mas: 1, solo: 1, g: (g, s) => pts(g, s), q: 'Wins and half of the draws, over the total.' },
  conv: {
    n: 'Converting won games',
    u: '%',
    d: 0,
    mas: 1,
    g: (g, s) => (g.ev && g.lado[s].conv ? (pts(g, s) === 100 ? 100 : 0) : null),
    q: 'Of the games where you had a clear advantage and more material, how many you won.',
  },
  ing: {
    n: 'Saving lost games',
    u: '%',
    d: 0,
    mas: 1,
    g: (g, s) => (g.ev && g.lado[s].ing ? (pts(g, s) > 0 ? 100 : 0) : null),
    q: 'Of the games with a lost position and less material, how many you did not lose.',
  },
  limpia: {
    n: 'No mistakes up to move 20',
    u: '%',
    d: 0,
    mas: 1,
    g: (g, s) => (g.ev && g.n >= 40 ? (g.lado[s].lim ? 0 : 100) : null),
    q: 'Games that reached move 20 without mistakes or blunders of yours.',
  },
  largo: { n: 'Moves per game', u: '', d: 0, mas: -1, solo: 1, g: g => g.n / 2, q: 'How long your games last.' },
  rival: { n: 'Opponent\'s rating', u: '', d: 0, mas: -1, solo: 1, g: g => g.o || null, q: 'Average rating of your opponents in this time control.' },
};
const cubo = (v, c) => {
  let i = 0;
  while (i < c.length && v >= c[i]) i++;
  return i;
};
// La fecha a la que pertenece ese momento: el día empieza a las 5 (local/dia.js).
const LOC = x => journeyDay.start(x);
const DIMS = {
  fase: { n: 'Phase', e: ['Opening', 'Middlegame', 'Endgame'], j: p => C[4][p] & 3 },
  pieza: { n: 'Piece you move', e: ['Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'], j: p => (C[4][p] >> 2) & 7 },
  numero: { n: 'Move number', e: ['1 to 10', '11 to 20', '21 to 30', '31 to 40', '41 or later'], j: (p, g) => Math.min(4, ((p - g.a) / 20) | 0) },
  pensar: {
    n: 'Time thought',
    e: ['Under 2 s', '2 to 5 s', '5 to 10 s', '10 to 30 s', '30 to 60 s', 'Over 60 s'],
    j: p => (C[2][p] === 255 ? -1 : cubo(C[2][p], [2, 5, 10, 30, 60])),
  },
  apuro: {
    n: 'Clock you have left',
    e: ['Under 10%', '10 to 25%', '25 to 50%', '50 to 75%', 'Over 75%'],
    j: p => (C[3][p] === 255 ? -1 : cubo(C[3][p], [10, 25, 50, 75])),
  },
  situ: { n: 'Evaluation of the position', e: ['Lost', 'Worse', 'Even', 'Best', 'Winning'], j: p => cubo(C[6][p], [20, 40, 60, 80]) },
  mat: { n: 'Material', e: ['4 points or more down', '1 to 3 down', 'Equal', '1 to 3 up', '4 points or more up'], j: p => cubo(C[5][p] - 20, [-3, 0, 1, 4]) },
  color: { n: 'Color', e: ['White', 'Black'], g: g => g.yo },
  result: { n: 'Result', e: ['You lost', 'Draw', 'You won'], g: g => g.res },
  fuerza: {
    n: 'Opponent\'s strength',
    e: ['Much weaker', 'Weaker', 'Similar', 'Stronger', 'Much stronger'],
    g: g => (g.r && g.o ? cubo(g.o - g.r, [-200, -100, 100, 200]) : -1),
  },
  aper: { n: 'Opening', e: null, g: g => g.fam },
  enroque: { n: 'Your castling', e: ['You didn\'t castle', 'Short', 'Long'], g: g => g.en[g.yo] },
  enroqueR: { n: 'Opponent\'s castling', e: ['Didn\'t castle', 'Short', 'Long'], g: g => g.en[1 - g.yo] },
  damas: { n: 'Queen trade', e: ['Before move 20', 'After move 20', 'No change'], g: g => (g.qt < 0 ? 2 : g.qt < 40 ? 0 : 1) },
  fin: { n: 'End of the game', e: ['Mate', 'Resignation', 'Time', 'Draw', 'Abandoned'], g: g => g.fin },
  hora: {
    n: 'Time of day',
    e: ['5 to 12 h', '12 to 18 h', '18 to 24 h', '0 to 5 h'],
    g: g => {
      const h = new Date(g.t).getHours();
      return h < 5 ? 3 : h < 12 ? 0 : h < 18 ? 1 : 2;
    },
  },
  dia: { n: 'Day of the week', e: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], g: g => (LOC(g.t).getDay() + 6) % 7 },
  etapa: { n: 'Stage', e: ['From before', 'Since you started using the app'], g: g => +nueva(g) },
  fecha: {
    n: 'Date',
    e: null,
    g: g => {
      const d = LOC(g.t);
      return d.getFullYear() + ' · ' + (d.getMonth() < 6 ? '1.er' : '2.º') + ' wk';
    },
  },
};
// Devuelve [{k,n,tu:{m,n,se},ri:{...}}]. Los rivales son los de esas mismas partidas.
function medir(L, met, dim, filt = {}) {
  const M = METRICAS[met],
    X = dim ? DIMS[dim] : null,
    B = new Map(),
    fs = Object.entries(filt)
      .filter(([, v]) => v !== '')
      .map(([k, v]) => [DIMS[k], DIMS[k].e ? +v : v]);
  const caja = k => {
      let b = B.get(k);
      if (!b)
        B.set(
          k,
          (b = {
            k,
            a: [
              [0, 0, 0],
              [0, 0, 0],
            ],
            gs: new Set(),
          }),
        );
      return b;
    },
    sum = (b, z, v) => {
      const c = b.a[z];
      c[0]++;
      c[1] += v;
      c[2] += v * v;
    };
  for (const g of L) {
    if (M.j && !g.ev) continue;
    if (fs.some(([d, v]) => d.g && d.g(g) !== v)) continue;
    const kg = X ? (X.g ? X.g(g) : null) : 0;
    if (kg === -1) continue;
    if (M.g) {
      if (X && X.j) continue;
      for (const z of M.solo ? [0] : [0, 1]) {
        const v = M.g(g, z ? 1 - g.yo : g.yo);
        if (v != null) {
          const b = caja(kg);
          sum(b, z, v);
          if (!z) b.gs.add(g.i);
        }
      }
      continue;
    }
    for (let k = 0; k < g.n; k++) {
      const p = g.a + k;
      let no = 0;
      for (const [d, v] of fs)
        if (d.j && d.j(p, g) !== v) {
          no = 1;
          break;
        }
      if (no) continue;
      const kk = X && X.j ? X.j(p, g) : kg;
      if (kk === -1 || kk == null) continue;
      const v = M.j(p, g);
      if (v == null) continue;
      const z = k % 2 === g.yo ? 0 : 1,
        b = caja(kk);
      sum(b, z, v);
      if (!z) b.gs.add(g.i);
    }
  }
  const st = c => {
    const n = c[0];
    if (!n) return null;
    const m = c[1] / n;
    return { n, m, se: n > 1 ? Math.sqrt(Math.max(0, c[2] / n - m * m) / n) : 1e9 };
  };
  let r = [...B.values()].map(b => ({ k: b.k, n: X && X.e ? X.e[b.k] : b.k, tu: st(b.a[0]), ri: M.solo ? null : st(b.a[1]), gs: b.gs })).filter(x => x.tu);
  if (dim === 'aper') r = r.sort((a, b) => b.gs.size - a.gs.size).slice(0, 12);
  else if (dim) r.sort((a, b) => (a.k < b.k ? -1 : 1));
  return r;
}
const uno = (L, met, f) => medir(L, met, null, f)[0] || null;
const num = (v, d = 0) => v.toFixed(d),
  val = (M, v) => num(v, M.d) + M.u;
