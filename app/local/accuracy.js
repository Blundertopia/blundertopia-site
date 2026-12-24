// Precisión al estilo Lichess (por partida, por color y por fase).
// Reimplementación en JS de:
//  - lila modules/analyse AccuracyPercent.scala (fórmula por jugada y mezcla por partida), AGPL-3.0, lichess.org
//  - scalachess Divider.scala (dónde empieza el medio juego y el final), MIT, Thibault Duplessis
//  - scalalib Maths.scala (media ponderada, media armónica, desviación estándar), MIT, Thibault Duplessis
// Evaluaciones en centipeones desde el punto de vista de las blancas. Un mate se pasa como ±(10000 - n)
// o como cualquier valor grande: todo se recorta a ±1000, igual que Lichess.
(function (root) {
  const CEIL = 1000;
  const winPercent = cp => {
    const c = Math.max(-CEIL, Math.min(CEIL, cp));
    const w = 2 / (1 + Math.exp(-0.00368208 * c)) - 1;
    return 50 + 50 * Math.max(-1, Math.min(1, w));
  };
  // Precisión de una jugada (0-100) según cuánto bajan tus chances de ganar (0-100) con ella.
  function moveAccuracy(before, after) {
    if (after >= before) return 100;
    const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * (before - after)) - 3.166924740191411;
    return Math.max(0, Math.min(100, raw + 1)); // +1: margen por análisis imperfecto
  }
  const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
  const std = a => { const m = mean(a); return m == null ? null : Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length); };
  const harmonic = a => a.length ? a.length / a.reduce((s, v) => s + 1 / Math.max(1, v), 0) : null;
  function weighted(a) { let v = 0, w = 0; for (const [x, k] of a) { v += x * k; w += k; } return a.length && w ? v / w : null; }
  function sliding(a, n) { if (a.length <= n) return [a.slice()]; const out = []; for (let i = 0; i + n <= a.length; i++) out.push(a.slice(i, i + n)); return out; }

  // cps: evaluación de cada posición, empezando por la inicial (null si falta). whiteFirst: si mueven blancas primero.
  // Devuelve { w, b } con la precisión de cada color (null si no hay datos).
  function gameAccuracy(cps, whiteFirst = true) {
    const wp = cps.map(c => c == null ? null : winPercent(c));
    if (wp.length < 2) return { w: null, b: null };
    const size = Math.max(2, Math.min(8, Math.floor((cps.length - 1) / 10)));
    const first = wp.slice(0, size);
    const windows = [];
    for (let i = 0; i < Math.min(size, wp.length) - 2; i++) windows.push(first);
    windows.push(...sliding(wp, size));
    const weights = windows.map(x => x.some(v => v == null) ? null : Math.max(0.5, Math.min(12, std(x))));
    const acc = { w: [], b: [] };
    for (let i = 0; i + 1 < wp.length && i < weights.length; i++) {
      const white = (i % 2 === 0) === whiteFirst;
      const p = wp[i], n = wp[i + 1], k = weights[i];
      if (p == null || n == null || k == null) continue;
      const a = white ? moveAccuracy(p, n) : moveAccuracy(100 - p, 100 - n);
      acc[white ? 'w' : 'b'].push([a, k]);
    }
    const color = list => {
      const wm = weighted(list), hm = harmonic(list.map(x => x[0]));
      return wm == null || hm == null ? null : (wm + hm) / 2;
    };
    return { w: color(acc.w), b: color(acc.b) };
  }

  // ---- Divisor de fases (scalachess Divider) a partir de FEN ----
  function grid(fen) {
    const g = []; // g[rank 0..7][file 0..7] = 'w' | 'b' | null ; también cuenta piezas
    let majorsMinors = 0;
    const rows = fen.split(' ')[0].split('/');
    for (let r = 0; r < 8; r++) {
      const rank = 7 - r, line = []; let f = 0;
      for (const ch of rows[r]) {
        if (/\d/.test(ch)) { for (let k = 0; k < +ch; k++) line[f++] = null; continue; }
        line[f++] = ch === ch.toUpperCase() ? 'w' : 'b';
        if (!'kKpP'.includes(ch)) majorsMinors++;
      }
      g[rank] = line;
    }
    return { g, majorsMinors };
  }
  function backrankSparse(g) {
    const n = (rank, side) => g[rank].filter(x => x === side).length;
    return n(0, 'w') < 4 || n(7, 'b') < 4;
  }
  function score(y, white, black) {
    switch (white) {
      case 0: switch (black) { case 1: return 1 + y; case 2: return y < 6 ? 2 + (6 - y) : 0; case 3: case 4: return y < 7 ? 3 + (7 - y) : 0; default: return 0; }
      case 1: switch (black) { case 0: return 1 + (8 - y); case 1: return 5 + Math.abs(4 - y); case 2: return 4 + (7 - y); case 3: return 5 + (7 - y); default: return 0; }
      case 2: switch (black) { case 0: return y > 2 ? 2 + (y - 2) : 0; case 1: return 4 + (y - 1); case 2: return 7; default: return 0; }
      case 3: switch (black) { case 0: return y > 1 ? 3 + (y - 1) : 0; case 1: return 5 + (y - 1); default: return 0; }
      case 4: return black === 0 ? (y > 1 ? 3 + (y - 1) : 0) : 0;
      default: return 0;
    }
  }
  function mixedness(g) {
    let acc = 0;
    for (let ry = 0; ry <= 6; ry++) for (let x = 0; x <= 6; x++) {
      let w = 0, b = 0;
      for (const [dr, df] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { const v = g[ry + dr][x + df]; if (v === 'w') w++; else if (v === 'b') b++; }
      acc += score(ry + 1, w, b);
    }
    return acc;
  }
  // fens: posición inicial + una por jugada. Devuelve { middle, end } como índice de posición (ply), o null.
  function divide(fens) {
    const info = fens.map(grid);
    let middle = info.findIndex(x => x.majorsMinors <= 10 || backrankSparse(x.g) || mixedness(x.g) > 150);
    let end = middle < 0 ? -1 : info.findIndex(x => x.majorsMinors <= 6);
    if (middle >= 0 && end >= 0 && middle >= end) middle = -1;
    return { middle: middle < 0 ? null : middle, end: end < 0 ? null : end };
  }
  // Precisión por fase: { w: {opening, middlegame, endgame}, b: {...} }. Sin medio juego no hay división (como Lichess).
  function phaseAccuracies(cps, fens, whiteFirst = true) {
    const d = divide(fens), out = { w: {}, b: {}, division: d };
    if (d.middle == null) return out;
    const phaseOf = ply => ply < d.middle ? 'opening' : d.end != null && d.end <= ply ? 'endgame' : 'middlegame';
    for (const ph of ['opening', 'middlegame', 'endgame']) {
      const idx = [];
      for (let i = 0; i < cps.length; i++) if (phaseOf(i) === ph || phaseOf(i + 1) === ph) idx.push(i);
      if (!idx.length) continue;
      const startWhite = (idx[0] % 2 === 0) === whiteFirst;
      const r = gameAccuracy(idx.map(i => cps[i]), startWhite);
      if (r.w != null) out.w[ph] = r.w;
      if (r.b != null) out.b[ph] = r.b;
    }
    return out;
  }
  const api = { winPercent, moveAccuracy, gameAccuracy, divide, phaseAccuracies };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.LichessAccuracy = api;
})(typeof window !== 'undefined' ? window : globalThis);
