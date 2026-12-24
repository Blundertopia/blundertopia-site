// Una fila de medidas por partida y la comparación entre las partidas de antes y las de ahora.
// La usan dev/estadisticas/tutor.cjs (archivo histórico) y Estadísticas (partidas nuevas, en vivo): las dos épocas se miden igual.
// Definiciones de ingenio, conversión y atención táctica: lila modules/tutor y modules/insight (AGPL-3.0), reimplementadas:
//   ingenio: partidas en las que, antes de alguna jugada tuya, tenías menos de 33,3 % de chances y estabas más de
//            1 punto abajo en material; cuenta la parte que no perdiste.
//   conversión: partidas con más de 66,6 % de chances y más de 1 punto arriba en material; cuenta la parte que ganaste.
//   atención táctica: tras un error o error grave del rival (caída de 10 puntos de chances o más), tu respuesta no lo es.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(() => require('../shared/chess.js').Chess, () => require('./accuracy.js'));
  else root.journeyEpocas = factory(() => root.Chess, () => root.LichessAccuracy);
})(typeof self !== 'undefined' ? self : this, function (chess, accuracy) {
  // El día que empezaste a usar la app (lo guarda shim.js): desde ahí, incluido, es la época nueva. Sin ese dato, todo es nuevo.
  const cut = () => globalThis.ChessJourney?.ajustes?.get('desde') || '';
  const BASE = 100, MIN = 20;
  // El archivo se midió con Stockfish 18. El 19 lite de la app da números más grandes para la misma ventaja, así que se pasan a la misma escala.
  const SCALE = 1.2;
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const material = fen => { let w = 0; for (const ch of fen.split(' ')[0]) { const v = VAL[ch.toLowerCase()]; if (v != null) w += ch === ch.toLowerCase() ? -v : v; } return w; };

  // Campos: p ritmo, d fecha, e época, r resultado, t por tiempo, a precisión, ph por fase, lo/wi/oe/aw (arriba),
  // g errores graves, k errores, n jugadas tuyas, c errores y graves en tus primeras 20 jugadas (null si no llegaste).
  function row({ src, date, me, res, speed, term, sans, cps }) {
    const out = { p: (src === 'lichess' ? 'Lichess' : 'Chess.com') + ' · ' + speed, d: date, e: date >= cut() ? 'NEW' : 'VIEJA', r: res, t: term };
    if (!cps) return out;
    const A = accuracy(), c = new (chess())(), fens = [c.fen()];
    for (const s of sans) { if (!c.move(s, { sloppy: true })) return out; fens.push(c.fen()); }
    // Si la partida termina en mate falta la última evaluación; Lichess calcula sin ella y acá también.
    if (cps.length < fens.length - 1 || cps.length > fens.length || cps.some(x => x == null)) return out;
    const acc = A.gameAccuracy(cps), ph = A.phaseAccuracies(cps, fens);
    const s = me === 'w' ? 1 : -1, wp = cps.map(x => A.winPercent(s * x));
    if (acc[me] == null) return out;
    out.a = Math.round(acc[me]);
    out.ph = ['opening', 'middlegame', 'endgame'].map(k => ph[me][k] == null ? null : Math.round(ph[me][k]));
    let lo = 0, wi = 0, oe = 0, aw = 0, g = 0, k = 0, early = 0;
    const mover = i => (i % 2 === 0) === (me === 'w');
    const drop = i => i >= 0 && i + 1 < cps.length ? (mover(i) ? wp[i] - wp[i + 1] : wp[i + 1] - wp[i]) : 0;
    for (let i = 0; i + 1 < cps.length; i++) {
      if (!mover(i)) continue;
      const mat = material(fens[i]) * s, lost = drop(i);
      if (lost >= 15) g++; else if (lost >= 10) k++;
      if (lost >= 10 && i < 40) early++;
      if (wp[i] < 33.3 && mat < -1) lo = 1;
      if (wp[i] > 66.6 && mat > 1) wi = 1;
      if (drop(i - 1) >= 10) { oe++; if (lost < 10) aw++; }
    }
    const n = me === 'w' ? Math.ceil(sans.length / 2) : Math.floor(sans.length / 2);
    return Object.assign(out, { lo, wi, oe, aw, g, k, n, c: n >= 20 ? early : null });
  }
  const speedOf = (b, i) => { const t = b + 40 * (i || 0); return t < 180 ? 'bullet' : t < 480 ? 'blitz' : t < 1500 ? 'rapid' : 'classical'; };
  // g: partida de journeyHistory (con o sin análisis). Solo partidas online: las de Maia no se comparan con las de personas.
  function fromGame(g) {
    const src = /lichess\.org/.test(g.url || '') ? 'lichess' : /chess\.com/.test(g.url || '') ? 'chess.com' : null;
    const speed = g.speed && /^(bullet|blitz|rapid|classical|correspondence)$/.test(g.speed) ? g.speed : g.tc ? speedOf(g.tc[0], g.tc[1]) : null;
    if (!src || !speed || !['win', 'draw', 'loss'].includes(g.res)) return null;
    let cps = null;
    if (g.pos && g.s) {
      const scale = /Stockfish 19/.test(g.engine || '') ? SCALE : 1;
      cps = [];
      for (let i = 0; i <= g.s.length; i++) {
        let e = g.pos[i]?.e;
        if (e == null && i === g.s.length) e = g.pos[i - 1]?.m?.find(x => x.u === g.u[i - 1])?.cp;
        if (e == null && i === g.s.length) break;
        cps.push(e == null ? null : Math.max(-1000, Math.min(1000, Math.abs(e) > 9000 ? e : e / scale)));
      }
    }
    const res = { win: 1, draw: .5, loss: 0 }[g.res], timeout = g.end === 'outoftime' || /\[Termination "(Time forfeit|[^"]* on time)"\]/.test(g.pgn || '');
    return row({ src, date: new Date(g.t).toISOString().slice(0, 10), me: g.me, res, speed, term: timeout ? (res === 1 ? 'W' : res === 0 ? 'L' : '') : '', sans: g.s || [], cps });
  }

  // ---------- antes y ahora ----------
  const MEASURES = [
    { id: 'g', name: 'Errores graves por partida', lower: true, digits: 1, of: r => r.g },
    { id: 'c', name: 'Errores hasta la jugada 20', lower: true, digits: 1, of: r => r.c },
    { id: 'z', name: 'Partidas sin errores hasta la 20', lower: false, digits: 0, unit: ' %', of: r => r.c == null ? null : r.c ? 0 : 100 },
    { id: 'a', name: 'Precisión', lower: false, digits: 0, unit: ' %', of: r => r.a }
  ];
  const stat = v => { const n = v.length, m = v.reduce((a, b) => a + b, 0) / n; return { n, m, se: n > 1 ? Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1) / n) : Infinity }; };
  // Compara todas las partidas nuevas analizadas con las últimas 100 de antes del mismo ritmo. Con menos de 20 nuevas no opina.
  function compare(rows, pool) {
    const mine = rows.filter(r => r.p === pool), scored = mine.filter(r => r.a != null).sort((a, b) => b.d.localeCompare(a.d));
    const before = scored.filter(r => r.e !== 'NEW').slice(0, BASE), now = scored.filter(r => r.e === 'NEW');
    return {
      before: before.length, now: now.length, waiting: mine.filter(r => r.e === 'NEW' && r.a == null).length, missing: Math.max(0, MIN - now.length), from: before.at(-1)?.d, to: before[0]?.d,
      rows: MEASURES.map(m => {
        const pick = list => list.map(m.of).filter(x => x != null), a = pick(before), b = pick(now);
        const x = a.length ? stat(a) : null, y = b.length ? stat(b) : null;
        let verdict = null;
        if (x && y && x.n >= MIN && y.n >= MIN) {
          const diff = (y.m - x.m) * (m.lower ? -1 : 1), margin = 1.96 * Math.hypot(x.se, y.se);
          verdict = Math.abs(diff) <= margin ? 'same' : diff > 0 ? 'better' : 'worse';
        }
        return { ...m, before: x, now: y, verdict };
      })
    };
  }
  return { get CUT() { return cut(); }, MIN, row, fromGame, compare, speedOf };
});
