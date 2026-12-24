// Análisis en vivo con Stockfish 19: varias jugadas candidatas, cada una con su evaluación y su línea.
// journeyMotor.create({onUpdate}) maneja el motor; quien lo usa decide qué posición mirar y cómo mostrarla.
window.journeyMotor = (() => {
  const URL = '/shared/sf19/stockfish-19-lite-single.js', FIRST = 12000, MORE = 60000;
  // Evaluación desde las blancas. Mate en n = ±(10000 − n), igual que en el resto de la app.
  function parse(text, white) {
    if (!text.startsWith('info') || / (lower|upper)bound /.test(text)) return null;
    const score = text.match(/ score (cp|mate) (-?\d+)/), pv = text.split(' pv ')[1];
    if (!score || !pv) return null;
    const n = +score[2], own = score[1] === 'cp' ? n : n > 0 ? 10000 - n : -10000 - n, num = k => +(text.match(new RegExp(' ' + k + ' (\\d+)')) || [])[1] || 0;
    return { rank: num('multipv') || 1, depth: num('depth'), cp: white ? own : -own, pv: pv.trim().split(' ') };
  }
  // Línea en notación, con el número delante de cada jugada blanca y de la primera: [{u, san, no}].
  function line(fen, pv, Chess, max = 16) {
    const c = new Chess(fen), out = [];
    for (const u of pv.slice(0, max)) {
      const white = c.turn() === 'w', no = c.fen().split(' ')[5];
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      if (!m) break;
      out.push({ u, san: m.san, no: white ? no + '.' : out.length ? '' : no + '…' });
    }
    return out;
  }
  function create({ onUpdate }) {
    let worker = null, ready = false, failed = false, count = 3, want = null, running = null, timer = 0;
    const seen = new Map(); // fen -> {lines, depth, done, count}
    const notify = () => { if (!timer) timer = setTimeout(() => { timer = 0; onUpdate(); }, 120); };
    const post = text => worker.postMessage(text);
    function start() {
      if (worker || failed) return;
      const broken = () => { failed = true; worker = running = null; notify(); };
      try { worker = new Worker(URL); } catch { return broken(); }
      worker.onerror = broken;
      worker.onmessage = e => receive(String(e.data));
      ['uci', 'setoption name Hash value 64', 'isready'].forEach(post);
    }
    function next() {
      if (!ready || running || !want) return;
      const { fen, ms } = want; want = null;
      running = { fen, white: fen.split(' ')[1] === 'w', count, lines: [], ms };
      post('setoption name MultiPV value ' + count);
      post('position fen ' + fen);
      post('go movetime ' + ms);
    }
    function receive(text) {
      if (text === 'readyok') { ready = true; next(); return; }
      if (!running) return;
      if (text.startsWith('bestmove')) {
        const old = seen.get(running.fen);
        if (old && !running.stopped) old.done = true;
        running = null; notify(); next(); return;
      }
      if (running.stopped) return;
      const info = parse(text, running.white); if (!info) return;
      running.lines[info.rank - 1] = info;
      const lines = running.lines.filter(Boolean), old = seen.get(running.fen);
      // Al volver a una posición ya vista no se cambia una respuesta profunda por una más superficial.
      if (old && old.count === running.count && old.depth > lines[0].depth) return;
      if (old?.count === running.count && lines.length < old.lines.length && lines[0].depth <= old.depth + 1) return;
      if (seen.size > 400) seen.delete(seen.keys().next().value);
      seen.set(running.fen, { lines, depth: lines[0].depth, done: false, count: running.count });
      notify();
    }
    function stop() { want = null; if (running && !running.stopped) { running.stopped = true; post('stop'); } }
    function look(fen, ms = FIRST) {
      const old = seen.get(fen);
      if (failed || (old?.done && old.count === count && ms === FIRST)) { stop(); return; }
      if (running && !running.stopped && running.fen === fen && running.count === count && ms === FIRST) { want = null; return; }
      stop(); want = { fen, ms }; start(); next();
    }
    return {
      look, stop, get: fen => seen.get(fen), more: fen => look(fen, MORE),
      thinking: fen => !!(want?.fen === fen || running && !running.stopped && running.fen === fen),
      lines: n => { count = n; }, failed: () => failed
    };
  }
  return { create, parse, line };
})();
