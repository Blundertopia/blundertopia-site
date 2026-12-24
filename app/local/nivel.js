// Nivel de Maia que sigue tus resultados: sube cuando ganás y baja cuando perdés, como un rating de una sola pileta.
// La escala es la de Maia-3 (medida contra Stockfish); no equivale a tu rating de Lichess ni de Chess.com.
window.journeyLevel = (() => {
  const START = 1360, K = 48, MIN = 600, MAX = 2230;
  const outcome = r => /Ganaste|won/.test(r.result) ? 1 : /^(Tablas|Draw)/.test(r.result) ? .5 : /Perdiste|Abandonaste|lost|resigned/.test(r.result) ? 0 : null;
  const plies = pgn => (String(pgn).replace(/\d+\.+/g, ' ').match(/\S+/g) || []).length;
  // Cuánto mueve cada partida: mucho en las primeras, cuando el nivel es una estimación, y 24 cuando ya está asentado.
  // Entre rivales parejos, ganar suma la mitad. n: partidas anteriores.
  const step = n => Math.max(24, 96 / (1 + n / 8));
  // El nivel después de una partida: score es 1, .5 o 0 y rival, el nivel con el que jugó Maia.
  const next = (now, rival, score, n) => Math.max(MIN, Math.min(MAX, now + step(n) * (score - 1 / (1 + 10 ** ((rival - now) / 400)))));

  // El nivel inicial sale del rating de tus partidas de Lichess o Chess.com. Es una estimación: vale como 8 partidas.
  const PRIOR = 8;
  // Cada ritmo -> rápidas de Lichess, según la comparación de chessgoals.com/rating-comparison (diciembre de 2026).
  const BLITZ_CC = [[500, 1290], [1000, 1615], [1500, 1905], [2000, 2165], [2500, 2400]];
  const RAPID = {
    'Lichess rapid': [[0, 0], [3000, 3000]],
    'Chess.com rapid': [[815, 1290], [1085, 1490], [1340, 1680], [1500, 1795], [1800, 2015], [1995, 2165], [2260, 2400]],
    'Lichess blitz': [[1090, 1290], [1425, 1615], [1755, 1905], [2080, 2165], [2410, 2400]],
    'Chess.com blitz': BLITZ_CC,
    'Lichess classical': [[0, 0], [3000, 3000]],
    'Lichess bullet': [[1060, 1290], [1375, 1615], [1735, 1905], [2135, 2165], [2550, 2400]],
    'Chess.com bullet': BLITZ_CC // la tabla no trae bullet de Chess.com; se toma como blitz
  };
  // Rápidas de Lichess -> nivel de Maia. Hasta 1400, lo medido para Maia al imitar ese rating (CURVE, en maia.js).
  // Más arriba Maia juega peor que las personas que imita y esa medida ya no sirve: la pendiente es una aproximación.
  const LEVEL = [[500, 728], [800, 972], [1100, 1244], [1400, 1417], [2400, 2217]];
  // Entre dos puntos, en línea recta; afuera, sigue la recta del extremo.
  function along(points, x) {
    let i = 0;
    while (i < points.length - 2 && x > points[i + 1][0]) i++;
    const [[a, b], [c, d]] = points.slice(i, i + 2);
    return b + ((x - a) * (d - b)) / (c - a);
  }
  const speed = ([base, inc]) => { const s = base + 40 * inc; return s < 180 ? 'bullet' : s < 480 ? 'blitz' : s < 1500 ? 'rapid' : 'classical'; };
  // games: partidas bajadas (colección inbox). Usa el último rating del primer ritmo de RAPID que tenga 10 o más.
  function fromRating(games) {
    const pools = {};
    for (const g of games) {
      const r = g?.tc && +(String(g.pgn).match(g.me === 'w' ? /\[WhiteElo "(\d+)"\]/ : /\[BlackElo "(\d+)"\]/) || [])[1];
      if (r) (pools[g.source + ' ' + speed(g.tc)] ||= []).push({ t: g.t, r });
    }
    const pool = Object.keys(RAPID).find(k => pools[k]?.length >= 10);
    if (!pool) return null;
    const last = pools[pool].reduce((a, b) => (b.t > a.t ? b : a)).r;
    return Math.round(Math.max(MIN, Math.min(MAX, along(LEVEL, along(RAPID[pool], last)))) / 10) * 10;
  }

  // Las partidas que cuentan, en orden: contra Maia, terminadas y de 5 jugadas o más por lado.
  const counted = records => records.filter(r => r && Number.isFinite(r.date) && /^Maia/.test(r.bot) && plies(r.pgn) >= 10 && outcome(r) !== null).sort((a, b) => a.date - b.date);
  // records: partidas guardadas en warmupv2. La primera trae en start el nivel inicial, si salió de un rating.
  // Las más viejas no guardaban nivel: eran 1360.
  function level(records) {
    const games = counted(records), start = games[0]?.start;
    let now = start || START;
    games.forEach((r, i) => (now = next(now, r.level || START, outcome(r), i + (start ? PRIOR : 0))));
    return Math.round(now / 10) * 10;
  }
  async function saved(ns) {
    const res = await fetch('/api/db/' + ns, { cache: 'no-store' });
    if (!res.ok) throw Error(ns + ' ' + res.status);
    return Object.entries(await res.json()).filter(([k]) => k.startsWith('games/')).map(([, v]) => v.d);
  }
  const records = () => saved('warmupv2');
  // El nivel inicial según tu rating, mientras no haya partidas con Maia. Después queda fijo en la primera.
  const start = async (list = null) => (counted(list || (await records())).length ? null : fromRating(await saved('inbox')));
  async function current() {
    const list = await records();
    return (await start(list).catch(() => null)) || level(list);
  }
  // Lo último que elegiste (reloj, color, nivel); lo comparten Inicio y la partida.
  const options = {
    read() { try { return JSON.parse(localStorage.getItem('cj-maia') || '{}') } catch { return {} } },
    write(change) { try { localStorage.setItem('cj-maia', JSON.stringify({ ...this.read(), ...change })) } catch { } }
  };
  return { outcome, START, next, level, fromRating, start, records, current, options };
})();
