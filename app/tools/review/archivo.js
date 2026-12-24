// Una partida del archivo viejo (secciones/archivo.json.gz, analizado con Stockfish 18) en el formato de esta página.
window.reviewArchivo = (() => {
  let abierto = null;
  const gz = async url => {
    const r = await fetch(url);
    if (!r.ok) throw Error('No se pudo abrir el archivo de partidas.');
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip')));
  };
  const abrir = () => (abierto ||= Promise.all([gz('/secciones/archivo.json.gz').then(r => r.json()), gz('/secciones/jugadas.bin.gz').then(r => r.arrayBuffer())]).then(([json, bin]) => journeyFormato.merge(json, bin, [])));
  const mover = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });

  // Devuelve la partida, con pos si está analizada, o null si no figura.
  async function find(id) {
    const T = await abrir(), g = T.games.find(x => x.id === id);
    if (!g) return null;
    const c = new Chess(), s = [], u = [], pos = [], spent = [];
    for (let k = 0; k <= g.n; k++) {
      const linea = T.pv.map(col => journeyMedidas.unpack(col[g.q + k])).filter(Boolean);
      if (g.ev) {
        const p = { e: T.cp[g.q + k] };
        if (linea.length) {
          const v = new Chess(c.fen()), san = [];
          for (const x of linea) { const m = mover(v, x); if (!m) break; san.push(m.san); }
          p.b = linea[0]; p.pv = san;
        }
        pos.push(p);
      }
      if (k === g.n) break;
      const x = journeyMedidas.unpack(T.mv[g.a + k]), m = mover(c, x), t = T.col[2][g.a + k];
      if (!m) throw Error('La partida del archivo está dañada.');
      s.push(m.san); u.push(x); spent.push(t === 255 ? null : t * 100);
    }
    const blancas = g.yo === 0, web = g.pool.startsWith('Chess.com'), tc = /^([\d.]+) \+ (\d+)$/.exec(g.tc);
    return {
      id, s, u, me: blancas ? 'w' : 'b', opp: g.opp, white: blancas ? g.cta : g.opp, black: blancas ? g.opp : g.cta, acct: g.cta, t: g.t, era: 'VIEJA', source: web ? 'Chess.com' : 'Lichess',
      speed: g.pool.split(' ').pop(), tc: tc ? [tc[1] * 60, +tc[2]] : null, res: ['loss', 'draw', 'win'][g.res], myE: g.r || null, oe: g.o || null,
      url: web ? (/^cc\d+$/.test(id) ? 'https://www.chess.com/game/live/' + id.slice(2) : '') : 'https://lichess.org/' + id + (blancas ? '' : '/black'),
      ...(spent.some(x => x != null) && { spent }), ...(g.ev && { pos }), op: g.ap === 'Sin nombre' ? '' : g.ap, archivo: true,
    };
  }
  return { find };
})();
