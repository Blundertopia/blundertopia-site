// Mide una partida entera, jugada por jugada y para los dos lados. La usan Partidas, Estadísticas y Aperturas.
// El archivo viejo se midió con esto mismo (dev/archivo/armar.cjs) y las partidas nuevas se miden en vivo: así se pueden comparar.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(() => require('../shared/chess.js').Chess, () => require('./accuracy.js'), () => require('./explain.js'), () => require('./epocas.js'));
  else root.journeyMedidas = factory(() => root.Chess, () => root.LichessAccuracy, () => root.ChessExplain, () => root.journeyEpocas);
})(typeof self !== 'undefined' ? self : this, function (chess, accuracy, explainer, eras) {
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, PIECES = 'pnbrqk', NONE = 255, SF19 = 1.2;
  const MOTIVES = ['', 'mate', 'mate_perdido', 'colgada', 'cambio', 'doble', 'oportunidad', 'carrera', 'amenaza', 'tablas'];
  const RESULT = { win: 2, draw: 1, loss: 0 };
  const clip = x => Math.max(-1000, Math.min(1000, x));
  const between = (lo, x, hi) => Math.max(lo, Math.min(hi, x));
  // Una jugada en 15 bits: origen, destino y coronación.
  const square = s => s.charCodeAt(0) - 97 + 8 * (s[1] - 1), name = i => 'abcdefgh'[i & 7] + ((i >> 3) + 1);
  const pack = u => u ? square(u) | square(u.slice(2)) << 6 | (u[4] ? 'nbrq'.indexOf(u[4]) + 1 : 0) << 12 : 0;
  const unpack = x => x ? name(x & 63) + name(x >> 6 & 63) + ' nbrq'[x >> 12 & 7].trim() : '';
  const material = c => { let w = 0; for (const row of c.board()) for (const p of row) if (p) w += p.color === 'w' ? VAL[p.type] : -VAL[p.type]; return w; };
  const chances = cp => accuracy().winPercent(cp);

  // game: {me, res 0-2, san[], cps[] o null, pv[][] (uci), clock[] segundos que quedan después de cada jugada,
  //        spent[] segundos usados, base, inc, timeout, abandoned}
  // Devuelve null si alguna jugada no se puede leer.
  function measure(game) {
    const A = accuracy(), c = new (chess())(), n = game.san.length, moves = [], fens = [c.fen()], mats = [0];
    let castleW = 0, castleB = 0, queens = -1;
    for (let k = 0; k < n; k++) {
      const m = c.move(game.san[k], { sloppy: true });
      if (!m) return null;
      moves.push(m); fens.push(c.fen()); mats.push(material(c));
      const castle = m.flags.includes('k') ? 1 : m.flags.includes('q') ? 2 : 0;
      if (castle) if (m.color === 'w') castleW = castle; else castleB = castle;
      if (queens < 0 && !/q/i.test(fens[k + 1].split(' ')[0])) queens = k;
    }
    const mate = c.in_checkmate(), phases = A.divide(fens);
    const out = {
      u: moves.map(m => m.from + m.to + (m.promotion || '')), fens, n, middle: phases.middle ?? -1, ending: phases.end ?? -1, castleW, castleB, queens,
      end: mate ? 0 : game.timeout ? 2 : game.abandoned ? 4 : game.res === 1 ? 3 : 1, cps: null, pv: null, rows: null, drop: null, acc: [-1, -1], ph: [[-1, -1, -1], [-1, -1, -1]], ...feats(moves, fens, game.me, mate)
    };
    const seconds = clocks(game, n), cps = evaluations(game, n, mate, moves);
    if (cps) {
      const flat = cps.map(clip), wp = flat.map(chances), acc = A.gameAccuracy(flat), ph = A.phaseAccuracies(flat, fens), round = x => x == null ? -1 : Math.round(x);
      out.cps = cps; out.pv = Array.from({ length: n + 1 }, (_, k) => game.pv?.[k] || []);
      out.acc = [round(acc.w), round(acc.b)];
      out.ph = ['w', 'b'].map(s => ['opening', 'middlegame', 'endgame'].map(k => round(ph[s]?.[k])));
      out.drop = moves.map((_, k) => Math.max(0, k % 2 ? wp[k + 1] - wp[k] : wp[k] - wp[k + 1]));
    }
    // Una fila por jugada: precisión, chances que costó, segundos, % de reloj antes de mover, rasgos, material (+20), chances antes, casilla.
    out.rows = moves.map((m, k) => {
      const white = k % 2 === 0, phase = phases.end != null && k >= phases.end ? 2 : phases.middle != null && k >= phases.middle ? 1 : 0;
      let quality = 0, cost = 0, before = 50, reply = 0;
      if (cps) {
        const a = chances(clip(cps[k])), b = chances(clip(cps[k + 1]));
        before = white ? a : 100 - a;
        quality = A.moveAccuracy(before, white ? b : 100 - b); cost = out.drop[k]; reply = k && out.drop[k - 1] >= 10 ? 32 : 0;
      }
      return [Math.round(quality), Math.min(100, Math.round(cost)), ...seconds[k], phase | PIECES.indexOf(m.piece) << 2 | reply | (m.captured ? 64 : 0) | (/[+#]/.test(m.san) ? 128 : 0),
        between(-20, mats[k] * (white ? 1 : -1), 20) + 20, Math.round(before), square(m.to)];
    });
    return out;
  }
  // La inicial vale 0,15 en todas las partidas; si falta la última (mate, tablas), sale del resultado.
  function evaluations(game, n, mate, moves) {
    if (!game.cps || game.cps.length < n || !n) return null;
    const cps = [];
    for (let k = 0; k <= n; k++) {
      let e = k ? game.cps[k] : 15;
      if (e == null && k === n) e = mate ? (moves[n - 1].color === 'w' ? 10000 : -10000) : game.res === 1 ? 0 : cps[k - 1];
      if (e == null) return null;
      cps.push(e);
    }
    return cps;
  }
  function clocks(game, n) {
    return Array.from({ length: n }, (_, k) => {
      const now = game.clock?.[k], was = game.clock?.[k - 2];
      const known = game.spent?.[k], used = known != null ? known : now != null && was != null ? was - now + (game.inc || 0) : null;
      const left = game.base && k > 1 && was != null ? between(0, Math.round(was / game.base * 100), 100) : NONE;
      return k > 1 && used != null ? [between(0, Math.round(used), 250), left] : [NONE, NONE];
    });
  }
  // Rasgos raros para los logros: al paso 1, dama nueva 2, subpromoción 4, mate coronando 8, mate enrocando 16, mate ahogado 32.
  function feats(moves, fens, me, mate) {
    let special = 0, mater = 0;
    for (const m of moves) if (m.color === me) { if (m.flags.includes('e')) special |= 1; if (m.promotion) special |= m.promotion === 'q' ? 2 : 4; }
    const last = moves.at(-1);
    if (mate && last.color === me) {
      mater = PIECES.indexOf(last.piece) + 1;
      if (last.promotion) special |= 8;
      if (/[kq]/.test(last.flags)) special |= 16;
      if (last.piece === 'n' && smothered(fens.at(-1), me)) special |= 32;
    }
    return { special, mater };
  }
  function smothered(fen, me) {
    const rows = new (chess())(fen).board();
    const y = rows.findIndex(r => r.some(p => p && p.type === 'k' && p.color !== me)), x = rows[y].findIndex(p => p && p.type === 'k' && p.color !== me);
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && rows[y + a] && x + b >= 0 && x + b < 8 && !rows[y + a][x + b]) return false;
    return true;
  }
  // Por qué fue un error cada una de tus jugadas que costó 10 puntos o más: [[jugada, motivo, texto]].
  function reasons(game, out) {
    if (!out.cps) return [];
    const E = explainer(), s = game.me === 'w' ? 1 : -1, list = [];
    const score = v => Math.abs(v) >= 9000 ? { mate: Math.sign(v) * Math.max(1, 10000 - Math.abs(v)) } : { cp: v };
    for (let k = game.me === 'w' ? 0 : 1; k < out.n; k += 2) {
      if (out.drop[k] < 10) continue;
      let r = null;
      try { r = E.explain({ fen: out.fens[k], me: game.me, attempt: out.u[k], reply: out.pv[k + 1], alt: out.pv[k], evBefore: score(out.cps[k] * s), evAfter: score(out.cps[k + 1] * s) }); } catch { }
      if (r?.status === 'ok') list.push([k, Math.max(0, MOTIVES.indexOf(r.motive)), [r.phrase, r.contrast].filter(Boolean).join(' ')]);
    }
    return list;
  }

  // ---------- partidas de la app (journeyHistory) ----------
  const tag = (pgn, k) => ((pgn || '').match(new RegExp('\\[' + k + ' "([^"]*)"\\]')) || [])[1] || '';
  function pool(row) {
    if (/^maia\d+$/.test(row.id)) return 'Maia';
    const site = /lichess\.org/.test(row.url || '') ? 'Lichess' : /chess\.com/.test(row.url || '') ? 'Chess.com' : null;
    return site ? site + ' ' + (row.tc ? eras().speedOf(row.tc[0], row.tc[1]) : row.speed || 'correspondence') : 'PGN';
  }
  const toUci = (fen, sans) => { const c = new (chess())(fen), o = []; for (const s of sans) { const m = c.move(s, { sloppy: true }); if (!m) break; o.push(m.from + m.to + (m.promotion || '')); } return o; };
  // Pasa una partida guardada a lo que entiende measure(). null si no tiene resultado o jugadas legibles.
  function fromGame(row) {
    if (!(row.res in RESULT)) return null;
    let san = row.s, clock = null;
    if (!san) { const c = new (chess())(); if (!row.pgn || !c.load_pgn(row.pgn, { sloppy: true })) return null; san = c.history(); }
    if (san.length < 2) return null;
    if (row.c?.length === san.length) clock = row.c.map(x => x == null ? null : x / 100);
    else if (row.pgn) { const list = [...row.pgn.matchAll(/%clk (\d+):(\d+):([\d.]+)/g)].map(m => +m[1] * 3600 + +m[2] * 60 + +m[3]); if (list.length === san.length) clock = list; }
    const tc = row.tc || (/^\d+ \+ \d+$/.test(row.clock || '') ? row.clock.split(' + ').map((x, i) => i ? +x : x * 60) : null);
    const end = tag(row.pgn, 'Termination'), game = {
      me: row.me, res: RESULT[row.res], san, clock, spent: row.spent?.length === san.length ? row.spent.map(x => x == null ? null : x / 100) : null, base: tc?.[0] || 0, inc: tc?.[1] || 0,
      timeout: row.end === 'outoftime' || / on time|time forfeit/i.test(end) || /tiempo/i.test(row.result || ''), abandoned: /abandoned/i.test(end), cps: null, pv: null
    };
    if (row.pos) {
      // El motor nuevo da números más grandes que el del archivo para la misma ventaja (ver epocas.js).
      const scale = /Stockfish 19/.test(row.engine || '') ? SF19 : 1, c = new (chess())();
      game.cps = []; game.pv = [];
      for (let k = 0; k <= san.length; k++) {
        const p = row.pos[k], e = p?.e;
        game.cps.push(e == null ? null : Math.abs(e) >= 9000 ? e : Math.round(e / scale));
        game.pv.push(p?.pv ? toUci(c.fen(), p.pv.slice(0, 6)) : []);
        if (k < san.length && !c.move(san[k], { sloppy: true })) return null;
      }
    }
    return { game, tc, pool: pool(row) };
  }
  return { MOTIVES, NONE, SF19, pack, unpack, square, name, measure, reasons, fromGame, pool };
});
