// Arma app/secciones/libro.json.gz: el libro del examen de aperturas, como un grafo de posiciones (las transposiciones cuentan).
// Uso: node dev/archivo/libro.cjs <carpeta con ecoA.json a ecoE.json>
//   Los archivos son de https://github.com/JeffML/eco.json (licencia MIT, copia en app/secciones/libro-licencia.txt).
//   Se agregan las líneas del repertorio (tools/openings/lines.js).
// Salida: {E: por posición [jugada, destino, peso, ...], N: [[posición, nombre]], S: nombres}. El peso crece con la teoría que hay después.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), { Worker, isMainThread, workerData, parentPort } = require('node:worker_threads');
const app = path.resolve(__dirname, '../../app'), { Chess } = require(app + '/shared/chess.js'), M = require(app + '/local/medidas.js');
const key = fen => fen.split(' ').slice(0, 4).join(' ');

if (!isMainThread) {
  const { fens, ids } = workerData, find = new Map(ids);
  parentPort.postMessage(fens.map(f => {
    const c = new Chess(f + ' 0 1'), out = [];
    for (const m of c.moves({ verbose: true })) { c.move(m); const to = find.get(key(c.fen())); c.undo(); if (to != null) out.push([M.pack(m.from + m.to + (m.promotion || '')), to]); }
    return out;
  }));
} else {
  const dir = process.argv[2];
  if (!dir) { console.error('Uso: node dev/archivo/libro.cjs <carpeta con ecoA.json a ecoE.json>'); process.exit(1); }
  global.window = {}; require(app + '/local/openings-es.js');
  const catalogue = JSON.parse(fs.readFileSync(app + '/local/aperturas.json')), { key: hash } = require(app + '/local/aperturas.js');
  const LINES = new Function(fs.readFileSync(app + '/tools/openings/lines.js', 'utf8') + ';return LINES')();
  const id = new Map(), fens = [], names = [];
  const add = f => { const k = key(f); let i = id.get(k); if (i == null) { i = fens.push(k) - 1; id.set(k, i); } return i; };
  const lines = [];
  for (const x of 'ABCDE') for (const o of Object.values(JSON.parse(fs.readFileSync(path.join(dir, 'eco' + x + '.json'))))) lines.push([o.moves.replace(/\d+\.+\s*/g, '').trim().split(/\s+/), o.src === 'eco_tsv' ? o.name : '']);
  for (const l of LINES) lines.push([l.m.split(' '), '']);
  add(new Chess().fen());
  for (const [moves, name] of lines.sort((a, b) => a[0].length - b[0].length)) {
    const c = new Chess(); let i = 0, ok = true;
    for (const s of moves) { if (!c.move(s, { sloppy: true })) { ok = false; break; } i = add(c.fen()); }
    // El mismo nombre que usa el resto de la app; si no está en el catálogo, el de eco.json traducido.
    if (ok && name) { const n = catalogue.positions[hash(c.fen())]; names[i] = n != null ? catalogue.names[n].slice(4) : window.openingEs(name) || name; }
  }
  const parts = Math.min(4, require('node:os').cpus().length), ids = [...id];
  const run = w => new Promise((ok, no) => new Worker(__filename, { workerData: { fens: fens.filter((_, i) => i % parts === w), ids } }).on('message', ok).on('error', no));
  Promise.all(Array.from({ length: parts }, (_, w) => run(w))).then(lists => {
    const next = fens.map((_, i) => lists[i % parts][i / parts | 0]);
    const after = (i, depth) => depth ? next[i].reduce((s, [, to]) => s + after(to, depth - 1), 1) : 1;
    const S = [], N = [], index = new Map();
    names.forEach((n, i) => { if (!n) return; if (!index.has(n)) index.set(n, S.push(n) - 1); N.push([i, index.get(n)]); });
    const E = next.map(list => list.flatMap(([m, to]) => [m, to, Math.round(Math.sqrt(after(to, 3)))]));
    fs.writeFileSync(app + '/secciones/libro.json.gz', zlib.gzipSync(JSON.stringify({ E, N, S }), { level: 9 }));
    console.log(fens.length + ' posiciones, ' + next.reduce((a, l) => a + l.length, 0) + ' jugadas, ' + S.length + ' nombres');
  });
}
