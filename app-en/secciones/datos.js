// Carga tus partidas: el archivo viejo ya medido más las nuevas, que se miden acá. Cada jugada (tuya y del rival) es una fila.
const FIL = 'abcdefgh',
  cas = i => FIL[i & 7] + ((i >> 3) + 1),
  uci = x => (x ? cas(x & 63) + cas((x >> 6) & 63) + ' nbrq'[(x >> 12) & 7].trim() : '');
const gan = c => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, c)))) - 1);
const MOTIVO = [
  'No clear cause',
  'You allow a mate',
  'You miss a mate',
  'You leave a piece undefended',
  'You miscalculate a trade',
  'You allow a double attack',
  'You don\'t see a weak enemy piece',
  'You lose a pawn race',
  'You don\'t see the opponent\'s threat',
  'You turn a win into a draw',
];
const REGLA = [
  'Compare your move with the alternative, step by step.',
  'If your king has few free squares, go through every enemy check before you play.',
  'When the enemy king has few squares, try every check first.',
  'Before you let go of the piece, look at what\'s left attacked and how many times it\'s defended.',
  'Before starting trades, count attackers and defenders, including the pieces behind.',
  'Look for a square from which an enemy piece could attack two things at once.',
  'If an enemy piece is pinned or poorly defended, look to attack it again.',
  'Before pushing your pawn, count the opponent\'s turns.',
  'Before moving, ask yourself which enemy move attacks something of yours.',
  'Before boxing in the enemy king, check that it still has a move.',
];
let G = [], // todas tus partidas, de la más nueva a la más vieja
  MV, // jugadas
  CP, // evaluaciones
  PV, // línea del motor
  C, // medidas de cada jugada: precisión, chances que costó, segundos, % de reloj, rasgos, material, chances antes, casilla
  DIAS_MOV = new Map(); // jugadas por día, con los ejercicios
const POOLS = () => [...new Set(G.map(g => g.pool))].filter(p => p !== 'PGN').sort((a, b) => cuantas(b) - cuantas(a)),
  cuantas = p => G.filter(g => g.pool === p).length;

async function abrir() {
  const gz = async u => {
    const r = await fetch(u);
    if (!r.ok) throw Error('Missing ' + u);
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip')));
  };
  const [json, bin, vivas, export1] = await Promise.all([
    gz('/secciones/archivo.json.gz').then(r => r.json()),
    gz('/secciones/jugadas.bin.gz').then(r => r.arrayBuffer()),
    medirVivas(),
    fetch('/api/export', { cache: 'no-store' }).then(r => r.json()),
  ]);
  const t = journeyFormato.merge(json, bin, vivas);
  G = t.games;
  MV = t.mv;
  CP = t.cp;
  PV = t.pv;
  C = t.col;
  for (const g of G) resumir(g);
  DIAS_MOV = journeyHoy.movesFrom(export1);
}

// ---------- partidas nuevas ----------
// Medir una partida lleva unos 50 ms, así que lo medido queda guardado en este navegador. La firma cambia si se vuelve a analizar o si cambiás de idioma (guarda el nombre de la apertura).
const MEDIDA = 1;
const firma = g => [MEDIDA, ChessJourney.idioma, g.res, g.engine || '', g.pos ? g.pos.length + ':' + g.pos.reduce((s, p) => (s * 31 + (p?.e ?? 7)) | 0, 0) : '', g.spent?.length || 0, g.tc?.join() || g.clock || ''].join('|');
const almacen = () =>
  new Promise((ok, no) => {
    const r = indexedDB.open('chess-journey', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('medidas');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
const pedir = r => new Promise((ok, no) => ((r.onsuccess = () => ok(r.result)), (r.onerror = () => no(r.error))));
async function medirVivas() {
  const lista = await journeyHistory.games(),
    db = await almacen().catch(() => null),
    guardadas = new Map();
  if (db) {
    const s = db.transaction('medidas').objectStore('medidas'),
      [k, v] = await Promise.all([pedir(s.getAllKeys()), pedir(s.getAll())]);
    k.forEach((id, i) => guardadas.set(id, v[i]));
  }
  await journeyOpenings.load().catch(() => {});
  const filas = [];
  let nuevas = [],
    desde = performance.now();
  // De a tandas cortas: la página sigue respondiendo, y lo medido queda guardado aunque la cierres antes.
  const guardar = () => {
    if (!db || !nuevas.length) return;
    const s = db.transaction('medidas', 'readwrite').objectStore('medidas');
    for (const [id, v] of nuevas) s.put(v, id);
    nuevas = [];
  };
  for (const g of lista) {
    const f = firma(g),
      v = guardadas.get(g.id);
    if (v?.f === f) {
      if (v.fila) filas.push(v.fila);
      continue;
    }
    let fila = null;
    try {
      fila = medirUna(g);
    } catch (e) {
      console.error('Couldn\'t measure ' + g.id, e);
    }
    nuevas.push([g.id, { f, fila }]);
    if (fila) filas.push(fila);
    if (performance.now() - desde > 25) {
      guardar();
      await new Promise(r => setTimeout(r));
      desde = performance.now();
    }
  }
  guardar();
  return filas;
}
const dato = (pgn, k) => ((pgn || '').match(new RegExp('\\[' + k + ' "([^"]*)"\\]')) || [])[1] || '';
function medirUna(g) {
  const x = journeyMedidas.fromGame(g),
    out = x && journeyMedidas.measure(x.game);
  if (!out) return null;
  const ap = journeyOpenings.find(out.fens),
    blancas = g.me === 'w',
    elo = k => +dato(g.pgn, k) || 0;
  return journeyFormato.row(
    {
      id: g.id,
      pool: x.pool,
      me: g.me,
      opp: g.opp || g.label || 'Opponent',
      mine: g.myE || elo(blancas ? 'WhiteElo' : 'BlackElo'),
      theirs: x.pool === 'Maia' ? +(String(g.opp).match(/\d{3,4}/) || [0])[0] : g.oe || elo(blancas ? 'BlackElo' : 'WhiteElo'),
      rated: x.pool.startsWith('Lichess') ? !/casual/i.test(dato(g.pgn, 'Event')) : x.pool.startsWith('Chess.com'),
      res: x.game.res,
      t: g.t,
      tc: x.tc ? x.tc[0] / 60 + ' + ' + x.tc[1] : 'No clock',
      opening: ap?.name || '',
      eco: ap?.eco || '',
      account: x.pool === 'Maia' ? '' : (dato(g.pgn, blancas ? 'White' : 'Black') || g.acct || '').toLowerCase(),
    },
    out,
    journeyMedidas.reasons(x.game, out),
  );
}
// Lo que necesita una partida entera, para los dos lados: [conversión, ingenio, errores hasta la 20, mínimo, máximo].
function resumir(g) {
  g.er = 0;
  g.gr = 0;
  if (!g.ev) return;
  g.lado = [0, 1].map(s => {
    let conv = 0,
      ing = 0,
      lim = 0,
      mi = 100,
      ma = 0,
      gr = 0,
      er = 0,
      im = 0;
    for (let k = s; k < g.n; k += 2) {
      const p = g.a + k,
        w = C[6][p],
        m = C[5][p] - 20,
        d = C[1][p];
      if (w > 66 && m > 1) conv = 1;
      if (w < 34 && m < -1) ing = 1;
      if (d >= 10 && k < 40) lim++;
      if (d >= 15) gr++;
      else if (d >= 10) er++;
      else if (d >= 5) im++;
      if (w < mi) mi = w;
      if (w > ma) ma = w;
    }
    return { conv, ing, lim, mi, ma, gr, er, im };
  });
  g.gr = g.lado[g.yo].gr;
  g.er = g.lado[g.yo].er;
}
const cp = (g, k) => CP[g.q + k],
  linea = (g, k) => PV.map(a => uci(a[g.q + k])).filter(Boolean),
  jug = (g, k) => uci(MV[g.a + k]);
const texto = (g, k) => (g.reasons || []).find(x => x[0] === k);
const pts = (g, s) => (s === g.yo ? g.res * 50 : 100 - g.res * 50);

