// Maia-3 (CSSLab, Universidad de Toronto): predice la jugada de una persona del nivel elegido. Corre en el navegador con onnxruntime-web.
// Modelos: 5M viene con la app (exportación de maia3-js 0.2.0). Si en esta carpeta está maia3_23m.onnx, se usa ese. Los dos reciben los
// últimos 8 tableros: con 528 jugadas de tus partidas, el historial mejora la predicción (log-verosimilitud 1,529 → 1,475).
// La codificación sigue a CSSLab/maia3 (utils.py, dataset.py). AGPL-3.0, como Maia-3. Ver NOTICE.txt.
(function () {
  const BASE = '/tools/warmup/maia3/', ORT = '/shared/maia/', BIG = BASE + 'maia3_23m.onnx';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  let sess = null, loading = null, size = '5M';
  const PC = { p: 0, n: 1, b: 2, r: 3, q: 4, k: 5 };
  const sq = s => (+s[1] - 1) * 8 + (s.charCodeAt(0) - 97);
  const mir = u => u[0] + (9 - +u[1]) + u[2] + (9 - +u[3]) + u.slice(4);
  // Índice de cada jugada: desde*64+hasta; las coronaciones van desde 4096.
  function idx(u) {
    if (u.length === 4) return sq(u.slice(0, 2)) * 64 + sq(u.slice(2, 4));
    const k = 'qrbn'.indexOf(u[4]); if (k < 0 || u[1] !== '7' || u[3] !== '8') return -1;
    return 4096 + (u.charCodeAt(0) - 97) * 32 + (u.charCodeAt(2) - 97) * 4 + k;
  }
  // 64 casillas x 12 piezas, siempre desde el lado que mueve (con negras se espeja el tablero).
  function board(fen) {
    const [pl, turn] = fen.split(' '), black = turn === 'b', t = new Float32Array(64 * 12), rows = pl.split('/');
    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '8') { f += +ch; continue; }
        const white = ch === ch.toUpperCase(), s = black ? r * 8 + f : (7 - r) * 8 + f, mine = black ? !white : white;
        t[s * 12 + PC[ch.toLowerCase()] + (mine ? 0 : 6)] = 1; f++;
      }
    }
    return t;
  }
  // Últimos 8 tableros, el actual al final. Si hay menos, se repite el más viejo.
  function encode(fens) {
    const list = fens.slice(-8).map(board), out = new Float32Array(64 * 96);
    while (list.length < 8) list.unshift(list[0]);
    for (let s = 0; s < 64; s++) for (let h = 0; h < 8; h++) out.set(list[h].subarray(s * 12, s * 12 + 12), s * 96 + h * 12);
    return out;
  }
  async function read(response, onp) {
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const total = +response.headers.get('content-length') || 0, rd = response.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onp && onp(got, total); }
    const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
  }
  // Nivel (escala anclada a Stockfish) -> {selfElo, temperature}; medido para Maia3-5M por chessoracle-maia (1.000 partidas).
  const CURVE = [[399, 200, 1], [728, 500, 1], [972, 800, 1], [1244, 1100, 1], [1417, 1400, 1], [1489, 1700, 1], [1609, 2000, 1], [1652, 2300, 1], [1723, 2600, 1], [2010, 2600, 0.5], [2068, 2600, 0.25], [2234, 2600, 0]];
  function params(strength) {
    const s = Math.max(400, Math.min(2230, strength)); let i = 0;
    while (i < CURVE.length - 2 && s > CURVE[i + 1][0]) i++;
    const a = CURVE[i], b = CURVE[i + 1], t = Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0])));
    return { selfElo: Math.round(a[1] + (b[1] - a[1]) * t), temperature: Math.round((a[2] + (b[2] - a[2]) * t) * 1000) / 1000 };
  }
  async function open(bytes) {
    if (!window.ort) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = ORT + 'ort.wasm.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    // proxy: el modelo piensa en otro hilo y el tablero no se traba.
    Object.assign(ort.env.wasm, { wasmPaths: new URL(ORT, location.href).href, numThreads: 1, proxy: true });
    return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  }
  async function run(session, fens, legal, selfElo, oppoElo, temperature) {
    const black = fens.at(-1).split(' ')[1] === 'b', elo = e => new ort.Tensor('int64', BigInt64Array.of(BigInt(Math.round(Math.max(0, Math.min(5000, e))))), [1]);
    const r = await session.run({ tokens: new ort.Tensor('float32', encode(fens), [1, 64, 96]), self_elo: elo(selfElo), oppo_elo: elo(oppoElo) });
    const lg = r.logits_move.data, T = temperature > 0 ? temperature : 1e-3;
    const items = legal.map(u => { const k = idx(black ? mir(u) : u); return { u, l: k < 0 ? -1e9 : lg[k] / T }; });
    const mx = Math.max(...items.map(i => i.l)); let z = 0; items.forEach(i => { i.p = Math.exp(i.l - mx); z += i.p; }); items.forEach(i => { i.p /= z; delete i.l; });
    items.sort((a, b) => b.p - a.p);
    const v = Array.from(r.logits_value.data), vm = Math.max(...v), e = v.map(x => Math.exp(x - vm)), es = e.reduce((a, b) => a + b, 0);
    return { moves: items, wdl: { loss: e[0] / es, draw: e[1] / es, win: e[2] / es } };
  }
  // El modelo grande tiene que jugar parecido al que ya conocemos; si no, el archivo no sirve.
  const PROBES = [START, 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', 'r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4', '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'];
  async function check(big, small) {
    for (const fen of PROBES) {
      const legal = new Chess(fen).moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')); if (!legal.length) continue;
      const [a, b] = [await run(small, [fen], legal, 1500, 1500, 1), await run(big, [fen], legal, 1500, 1500, 1)];
      const shared = a.moves.reduce((s, m) => s + Math.min(m.p, b.moves.find(x => x.u === m.u).p), 0);
      if (!(shared > .5)) throw new Error('El modelo no responde como Maia');
    }
  }
  const small = onp => fetch(BASE + 'maia3_5m.onnx').then(r => read(r, onp)).then(open);
  // Prueba el modelo grande una vez por versión del archivo.
  async function large(onp) {
    if (window.journeyWeb) return null; // en internet no está
    const response = await fetch(BIG); if (response.status === 404) return null;
    const tag = response.headers.get('last-modified') + ' ' + response.headers.get('content-length'), next = await open(await read(response, onp));
    let known = null; try { known = localStorage.getItem('maia-23m'); } catch { }
    if (known !== tag) { const ref = await small(); await check(next, ref); ref.release?.(); try { localStorage.setItem('maia-23m', tag); } catch { } }
    return next;
  }
  window.Maia3 = {
    params,
    get size() { return size; },
    ready: () => !!sess,
    load(onp) {
      if (loading) return loading;
      loading = (async () => {
        try { sess = await large(onp); } catch (e) { console.warn('Maia 23M', e); }
        if (sess) { size = '23M'; return true; }
        sess = await small(onp); size = '5M';
        return true;
      })();
      loading.catch(() => { loading = null; });
      return loading;
    },
    // fens: posiciones de la partida, la actual al final. legal: jugadas uci. temperature 1 = la política tal cual.
    policy: (fens, legal, selfElo, oppoElo, temperature = 1) => run(sess, fens, legal, selfElo, oppoElo, temperature)
  };
})();
