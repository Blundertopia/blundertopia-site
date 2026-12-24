// Cómo se guardan muchas partidas medidas: un JSON con los datos de cada una y un bloque binario con todas las jugadas seguidas.
// row() arma una partida a partir de journeyMedidas.measure(); pack() y unpack() van y vienen del formato guardado.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(() => require('../local/medidas.js'));
  else root.journeyFormato = factory(() => root.journeyMedidas);
})(typeof self !== 'undefined' ? self : this, function (measures) {
  const FIELDS = ['id', 'pool', 'yo', 'opp', 'r', 'o', 'rated', 'res', 't', 'tc', 'fin', 'en', 'qt', 'ap', 'eco', 'acc', 'ph', 'n', 'ev', 'mid', 'end', 'mp', 'sp', 'cta', 'reasons'];
  const COLUMNS = 8, LINE = 4;
  // info: {id, pool, me, opp, mine, theirs, rated, res, t, tc, opening, eco, account}. out: lo que devuelve measure().
  function row(info, out, reasons) {
    return {
      id: info.id, pool: info.pool, yo: info.me === 'w' ? 0 : 1, opp: info.opp || 'Anónimo', r: info.mine || 0, o: info.theirs || 0, rated: info.rated ? 1 : 0, res: info.res, t: info.t, tc: info.tc,
      fin: out.end, en: [out.castleW, out.castleB], qt: out.queens, ap: info.opening || 'Sin nombre', eco: info.eco || '', acc: out.acc, ph: out.ph, n: out.n, ev: out.cps ? 1 : 0,
      mid: out.middle, end: out.ending, mp: out.mater, sp: out.special, cta: info.account || '', reasons, u: out.u, cps: out.cps, pv: out.cps ? out.pv.map(l => l.slice(0, LINE)) : null, rows: out.rows
    };
  }
  // Bloques: jugadas, evaluaciones (una más que jugadas), línea del motor y las medidas de cada jugada.
  function blocks(buffer, moves, games) {
    let at = 0; const take = (T, n) => { const a = new T(buffer, at, n); at += a.byteLength; return a; }, positions = moves + games;
    return { mv: take(Uint16Array, moves), cp: take(Int16Array, positions), pv: Array.from({ length: LINE }, () => take(Uint16Array, positions)), col: Array.from({ length: COLUMNS }, () => take(Uint8Array, moves)) };
  }
  const size = (moves, games) => 2 * moves + (2 + 2 * LINE) * (moves + games) + COLUMNS * moves;
  function write(b, r, a, q) {
    const M = measures();
    r.u.forEach((u, k) => { b.mv[a + k] = M.pack(u); });
    r.rows.forEach((row, k) => row.forEach((v, c) => { b.col[c][a + k] = v; }));
    r.cps?.forEach((e, k) => { b.cp[q + k] = e; });
    r.pv?.forEach((line, k) => line.forEach((u, j) => { b.pv[j][q + k] = M.pack(u); }));
  }
  function pack(rows) {
    const moves = rows.reduce((s, r) => s + r.n, 0), buffer = new ArrayBuffer(size(moves, rows.length)), b = blocks(buffer, moves, rows.length);
    let a = 0;
    rows.forEach((r, i) => { write(b, r, a, a + i); a += r.n; });
    return { json: { fields: FIELDS, moves, games: rows.map(r => FIELDS.map(f => r[f])) }, bin: buffer };
  }
  // Junta el archivo con las partidas medidas en vivo. Las que están en los dos lados quedan una sola vez (gana la viva si está analizada).
  // Devuelve {games, mv, cp, pv, col}; cada partida lleva a (su primera jugada) y q (su primera evaluación).
  function merge(json, buffer, live) {
    // El archivo puede venir de una importación: lo que tiene que ser número, es número.
    const cifra = x => typeof x === 'string' ? +x || 0 : Array.isArray(x) ? x.map(cifra) : x, textos = ['id', 'pool', 'opp', 'tc', 'ap', 'eco', 'cta', 'reasons', 'fin'];
    const old = json.games.map(v => Object.fromEntries(json.fields.map((f, i) => [f, textos.includes(f) ? v[i] : cifra(v[i])]))), source = blocks(buffer, json.moves, old.length);
    let a = 0;
    old.forEach((g, i) => { g.a = a; g.q = a + i; g.archivo = true; a += g.n; });
    const mine = new Map(live.map(g => [g.id, g])), kept = [];
    for (const g of old) { const now = mine.get(g.id); if (!now?.ev) { kept.push(g); mine.delete(g.id); } }
    const fresh = [...mine.values()], moves = json.moves + fresh.reduce((s, r) => s + r.n, 0), count = old.length + fresh.length;
    const all = blocks(new ArrayBuffer(size(moves, count)), moves, count);
    all.mv.set(source.mv); all.cp.set(source.cp); source.pv.forEach((v, i) => all.pv[i].set(v)); source.col.forEach((v, i) => all.col[i].set(v));
    fresh.forEach((r, i) => { r.a = a; r.q = a + old.length + i; write(all, r, r.a, r.q); a += r.n; });
    const games = [...kept, ...fresh].sort((x, y) => y.t - x.t);
    games.forEach((g, i) => { g.i = i; g.fam = g.ap.split(':')[0].trim(); });
    return { games, ...all };
  }
  return { FIELDS, row, pack, merge };
});
