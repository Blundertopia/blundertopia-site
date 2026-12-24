// j: se mide por jugada (p = fila, s = lado). g: se mide por partida.
const METRICAS = {
  acc: { n: 'Precisión por jugada', u: ' %', d: 1, mas: 1, j: p => C[0][p], q: 'Qué tan cerca estás de la mejor jugada, de 0 a 100.' },
  grave: {
    n: 'Errores graves',
    u: ' %',
    d: 1,
    mas: 0,
    j: p => (C[1][p] >= 15 ? 100 : 0),
    q: 'De cada 100 jugadas, cuántas pierden 15 puntos o más de chances de ganar.',
  },
  error: {
    n: 'Errores y graves',
    u: ' %',
    d: 1,
    mas: 0,
    j: p => (C[1][p] >= 10 ? 100 : 0),
    q: 'De cada 100 jugadas, cuántas pierden 10 puntos o más de chances de ganar.',
  },
  aten: {
    n: 'Aprovechar errores del rival',
    u: ' %',
    d: 0,
    mas: 1,
    j: p => (C[4][p] & 32 ? (C[1][p] < 10 ? 100 : 0) : null),
    q: 'Cuando el rival se equivoca, cuántas veces tu respuesta no es otro error.',
  },
  suerte: {
    n: 'Errores no aprovechados por el rival',
    u: ' %',
    d: 0,
    mas: 1,
    j: (p, g) => (C[1][p] >= 10 && p + 1 < g.a + g.n ? (C[1][p + 1] >= 10 ? 100 : 0) : null),
    q: 'Después de un error tuyo, cuántas veces el rival también se equivoca.',
  },
  seg: { n: 'Tiempo por jugada', u: ' s', d: 1, mas: -1, j: p => (C[2][p] === 255 ? null : C[2][p]), q: 'Segundos que pensás cada jugada.' },
  reloj: { n: 'Reloj que te queda', u: ' %', d: 0, mas: -1, j: p => (C[3][p] === 255 ? null : C[3][p]), q: 'Parte del tiempo inicial que te queda al mover.' },
  capt: { n: 'Capturas', u: ' %', d: 1, mas: -1, j: p => (C[4][p] & 64 ? 100 : 0), q: 'Qué parte de tus jugadas captura algo.' },
  jaque: { n: 'Jaques', u: ' %', d: 1, mas: -1, j: p => (C[4][p] & 128 ? 100 : 0), q: 'Qué parte de tus jugadas da jaque.' },
  puntos: { n: 'Puntos obtenidos', u: ' %', d: 0, mas: 1, solo: 1, g: (g, s) => pts(g, s), q: 'Victorias y mitad de las tablas, sobre el total.' },
  conv: {
    n: 'Rematar partidas ganadas',
    u: ' %',
    d: 0,
    mas: 1,
    g: (g, s) => (g.ev && g.lado[s].conv ? (pts(g, s) === 100 ? 100 : 0) : null),
    q: 'De las partidas en las que tuviste ventaja clara y más material, cuántas ganaste.',
  },
  ing: {
    n: 'Salvar partidas perdidas',
    u: ' %',
    d: 0,
    mas: 1,
    g: (g, s) => (g.ev && g.lado[s].ing ? (pts(g, s) > 0 ? 100 : 0) : null),
    q: 'De las partidas con posición perdida y menos material, cuántas no perdiste.',
  },
  limpia: {
    n: 'Sin errores hasta la 20',
    u: ' %',
    d: 0,
    mas: 1,
    g: (g, s) => (g.ev && g.n >= 40 ? (g.lado[s].lim ? 0 : 100) : null),
    q: 'Partidas que llegaron a la jugada 20 sin errores ni graves tuyos.',
  },
  largo: { n: 'Jugadas por partida', u: '', d: 0, mas: -1, solo: 1, g: g => g.n / 2, q: 'Cuánto duran tus partidas.' },
  rival: { n: 'Rating del rival', u: '', d: 0, mas: -1, solo: 1, g: g => g.o || null, q: 'Rating medio de tus rivales en este ritmo.' },
};
const cubo = (v, c) => {
  let i = 0;
  while (i < c.length && v >= c[i]) i++;
  return i;
};
// La fecha a la que pertenece ese momento: el día empieza a las 5 (local/dia.js).
const LOC = x => journeyDay.start(x);
const DIMS = {
  fase: { n: 'Fase', e: ['Apertura', 'Medio juego', 'Final'], j: p => C[4][p] & 3 },
  pieza: { n: 'Pieza que movés', e: ['Peón', 'Caballo', 'Alfil', 'Torre', 'Dama', 'Rey'], j: p => (C[4][p] >> 2) & 7 },
  numero: { n: 'Número de jugada', e: ['1 a 10', '11 a 20', '21 a 30', '31 a 40', '41 o más'], j: (p, g) => Math.min(4, ((p - g.a) / 20) | 0) },
  pensar: {
    n: 'Tiempo pensado',
    e: ['Menos de 2 s', '2 a 5 s', '5 a 10 s', '10 a 30 s', '30 a 60 s', 'Más de 60 s'],
    j: p => (C[2][p] === 255 ? -1 : cubo(C[2][p], [2, 5, 10, 30, 60])),
  },
  apuro: {
    n: 'Reloj que te queda',
    e: ['Menos del 10 %', '10 a 25 %', '25 a 50 %', '50 a 75 %', 'Más del 75 %'],
    j: p => (C[3][p] === 255 ? -1 : cubo(C[3][p], [10, 25, 50, 75])),
  },
  situ: { n: 'Evaluación de la posición', e: ['Perdido', 'Peor', 'Parejo', 'Mejor', 'Ganado'], j: p => cubo(C[6][p], [20, 40, 60, 80]) },
  mat: { n: 'Material', e: ['4 puntos o más abajo', '1 a 3 abajo', 'Igual', '1 a 3 arriba', '4 puntos o más arriba'], j: p => cubo(C[5][p] - 20, [-3, 0, 1, 4]) },
  color: { n: 'Color', e: ['Blancas', 'Negras'], g: g => g.yo },
  result: { n: 'Resultado', e: ['Perdiste', 'Tablas', 'Ganaste'], g: g => g.res },
  fuerza: {
    n: 'Fuerza del rival',
    e: ['Mucho más débil', 'Más débil', 'Parecida', 'Más fuerte', 'Mucho más fuerte'],
    g: g => (g.r && g.o ? cubo(g.o - g.r, [-200, -100, 100, 200]) : -1),
  },
  aper: { n: 'Apertura', e: null, g: g => g.fam },
  enroque: { n: 'Tu enroque', e: ['No enrocaste', 'Corto', 'Largo'], g: g => g.en[g.yo] },
  enroqueR: { n: 'Enroque del rival', e: ['No enrocó', 'Corto', 'Largo'], g: g => g.en[1 - g.yo] },
  damas: { n: 'Cambio de damas', e: ['Antes de la 20', 'Después de la 20', 'Sin cambio'], g: g => (g.qt < 0 ? 2 : g.qt < 40 ? 0 : 1) },
  fin: { n: 'Final de la partida', e: ['Mate', 'Abandono', 'Tiempo', 'Tablas', 'Abandono de la partida'], g: g => g.fin },
  hora: {
    n: 'Hora del día',
    e: ['5 a 12 h', '12 a 18 h', '18 a 24 h', '0 a 5 h'],
    g: g => {
      const h = new Date(g.t).getHours();
      return h < 5 ? 3 : h < 12 ? 0 : h < 18 ? 1 : 2;
    },
  },
  dia: { n: 'Día de la semana', e: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'], g: g => (LOC(g.t).getDay() + 6) % 7 },
  etapa: { n: 'Etapa', e: ['De antes', 'Desde que usás la app'], g: g => +nueva(g) },
  fecha: {
    n: 'Fecha',
    e: null,
    g: g => {
      const d = LOC(g.t);
      return d.getFullYear() + ' · ' + (d.getMonth() < 6 ? '1.er' : '2.º') + ' sem.';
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
const num = (v, d = 0) => v.toFixed(d).replace('.', ','),
  val = (M, v) => num(v, M.d) + M.u;
