// El repertorio (tools/openings/lines.js) visto desde tus partidas: en qué línea entraste y con qué jugada te saliste.
// Las posiciones se comparan por piezas y turno, así las transposiciones cuentan.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.journeyRepertorio = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const START = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR', at = s => s.charCodeAt(0) - 97 + 8 * (8 - s[1]);
  // Hace la jugada en un tablero de 64 letras. Sin controlar reglas: las jugadas ya vienen de partidas válidas.
  function step(board, u) {
    const b = [...board], from = at(u), to = at(u.slice(2)), p = b[from];
    if (/p/i.test(p) && (from - to) % 8 && b[to] === '.') b[(from >> 3) * 8 + (to & 7)] = '.';
    b[to] = u[4] ? (p === 'P' ? u[4].toUpperCase() : u[4]) : p; b[from] = '.';
    if (/k/i.test(p) && Math.abs(from - to) === 2) { const row = (from >> 3) * 8, short = to > from; b[row + (short ? 5 : 3)] = b[row + (short ? 7 : 0)]; b[row + (short ? 7 : 0)] = '.'; }
    return b.join('');
  }
  function create(LINES, Chess) {
    // Por color: la jugada propia en cada posición, y qué líneas pasan por ahí.
    const own = [new Map(), new Map()], passes = [new Map(), new Map()], open = [new Set(), new Set()], fens = new Map(), nodes = [], ids = new Map();
    const lines = LINES.map(l => {
      const c = new Chess(), side = l.side === 'w' ? 0 : 1, u = [], keys = ['0' + START];
      let board = START;
      fens.set(side + keys[0], c.fen());
      for (const san of l.m.split(' ')) {
        const k = keys.at(-1), m = c.move(san), move = m.from + m.to + (m.promotion || '');
        if (u.length % 2 === side && !own[side].has(k)) own[side].set(k, move);
        open[side].add(k); u.push(move); board = step(board, move);
        keys.push(u.length % 2 + board); fens.set(side + keys.at(-1), c.fen());
      }
      for (const k of keys) (passes[side].get(k) || passes[side].set(k, new Set()).get(k)).add(l.id);
      return { id: l.id, lado: side, gr: l.g.replace(/^Blancas · /, '').replace(/^o/, 'O'), n: l.n, u, k: l.k || {}, keys, gs: [] };
    });
    const last = new Map(); // posición desde la que una línea ya no se confunde con otra
    for (const l of lines) { const i = l.keys.findIndex(k => passes[l.lado].get(k).size === 1); last.set(l.lado + l.keys[i < 0 ? l.keys.length - 1 : i], l); }
    function node(side, k) {
      const id = side + k;
      if (!ids.has(id)) ids.set(id, nodes.push({ n: nodes.length, lado: side, fen: fens.get(id), e: own[side].get(k), key: id }) - 1);
      return ids.get(id);
    }
    // Dónde termina lo que dice el repertorio: {ply, why: 'yo' | 'rival' | 'fin', node}, y las líneas en las que entraste.
    function follow(u, side) {
      let board = START, exit = null; const hit = [];
      for (let k = 0; k < Math.min(u.length, 26); k++) {
        const key = k % 2 + board, line = last.get(side + key);
        if (line) hit.push(line.id);
        if (!passes[side].has(key)) { exit ??= { ply: k, why: 'rival' }; if (k > 14) break; }
        else if (!exit) {
          const mine = own[side].get(key);
          if (mine && k % 2 === side) { if (mine !== u[k]) exit = { ply: k, why: 'yo', node: node(side, key) }; }
          else if (!open[side].has(key)) exit = { ply: k, why: 'fin' };
        }
        board = step(board, u[k]);
      }
      return { exit, hit };
    }
    return { lines, nodes, follow };
  }
  return { create, step, START };
});
