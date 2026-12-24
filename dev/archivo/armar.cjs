// Arma app/secciones/archivo.json.gz y jugadas.bin.gz: tus partidas viejas ya medidas, para no volver a calcularlas en cada visita.
// Uso: USUARIOS=usuario1,usuario2 node dev/archivo/armar.cjs <lichess.pgn> <chesscom.pgn> <evals.jsonl>
//   evals.jsonl: una línea por partida, {id, pos: [[evaluación, línea del motor], ...]}. Las partidas contra Maia y las nuevas no van acá: se miden en vivo.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const app = path.resolve(__dirname, '../../app'), M = require(app + '/local/medidas.js'), F = require(app + '/secciones/formato.js');
const E = require(app + '/local/epocas.js'), openings = require(app + '/local/aperturas.js');
const names = JSON.parse(fs.readFileSync(app + '/local/aperturas.json')), ME = (process.env.USUARIOS || '').toLowerCase().split(',').filter(Boolean);
const seconds = s => { const p = s.split(':').map(Number); return p[0] * 3600 + p[1] * 60 + p[2]; };

function parse(text, site, evals) {
  const h = {};
  for (const m of text.matchAll(/^\[(\w+) "(.*)"\]$/gm)) h[m[1]] = m[2];
  if ((h.Variant || 'Standard') !== 'Standard' || h.SetUp === '1') return null;
  const san = [], clock = [], body = text.replace(/^\[.*\]$/gm, '').replace(/\n/g, ' ');
  for (const m of body.matchAll(/\{([^}]*)\}|(\d+\.(?:\.\.)?)|(1-0|0-1|1\/2-1\/2|\*)|([^\s{}]+)/g)) {
    if (m[1] != null) { const c = m[1].match(/%clk ([\d:.]+)/); if (c) clock[san.length - 1] = seconds(c[1]); }
    else if (m[4] && !/^\$/.test(m[4])) san.push(m[4].replace(/[?!]+$/, ''));
  }
  if (san.length < 2) return null;
  const lichess = site === 'Lichess', id = lichess ? h.GameId : (h.Link || '').split('/').pop();
  const me = ME.includes((h.White || '').toLowerCase()) ? 'w' : 'b', timed = /^\d+(\+\d+)?$/.test(h.TimeControl || ''), [base, inc] = (h.TimeControl || '').split('+').map(Number);
  const speed = lichess && ((h.Event || '').match(/(bullet|blitz|rapid|classical|correspondence)/) || [])[1] || (timed ? E.speedOf(base, inc || 0) : 'correspondence');
  const res = h.Result === '1/2-1/2' ? 1 : (h.Result === '1-0') === (me === 'w') ? 2 : 0, end = h.Termination || '', pos = evals.get(id);
  const game = { me, res, san, clock, base: timed ? base : 0, inc: timed ? inc || 0 : 0, timeout: /time/i.test(end), abandoned: /abandon/i.test(end), cps: pos ? pos.map(p => p[0]) : null, pv: pos ? pos.map(p => p[1] ? p[1].split(' ') : []) : null };
  const out = M.measure(game);
  if (!out) return null;
  const opening = openings.find(out.fens, names);
  return F.row({
    id: (lichess ? '' : 'cc') + id, pool: site + ' ' + speed, me, opp: me === 'w' ? h.Black : h.White, mine: +(me === 'w' ? h.WhiteElo : h.BlackElo) || 0, theirs: +(me === 'w' ? h.BlackElo : h.WhiteElo) || 0,
    rated: lichess ? /^rated/i.test(h.Event) : true, res, t: Date.parse((h.UTCDate || h.Date).replace(/\./g, '-') + 'T' + (h.UTCTime || '12:00:00') + 'Z'),
    tc: timed ? Math.round(base / 60 * 10) / 10 + ' + ' + (inc || 0) : 'Sin reloj', opening: opening?.name || '', eco: opening?.eco || '', account: (me === 'w' ? h.White : h.Black).toLowerCase()
  }, out, M.reasons(game, out));
}
const split = text => text.split(/\n\n+(?=\[Event )/).filter(s => s.trim());

if (!isMainThread) {
  const { files, part, parts } = workerData, [li, cc, ev] = files.map(f => fs.readFileSync(f, 'utf8'));
  const evals = new Map(ev.split('\n').filter(Boolean).map(l => { const g = JSON.parse(l); return [g.id, g.pos]; }));
  const all = [...split(li).map(t => ['Lichess', t]), ...split(cc).map(t => ['Chess.com', t])];
  parentPort.postMessage(all.filter((_, i) => i % parts === part).map(([site, t]) => parse(t, site, evals)).filter(Boolean));
} else {
  const files = process.argv.slice(2), parts = Math.min(4, require('node:os').cpus().length);
  if (files.length !== 3) { console.error('Uso: node dev/archivo/armar.cjs <lichess.pgn> <chesscom.pgn> <evals.jsonl>'); process.exit(1); }
  const run = part => new Promise((ok, no) => new Worker(__filename, { workerData: { files, part, parts } }).on('message', ok).on('error', no));
  Promise.all(Array.from({ length: parts }, (_, i) => run(i))).then(lists => {
    const seen = new Set(), rows = lists.flat().sort((a, b) => b.t - a.t).filter(r => !seen.has(r.id) && seen.add(r.id)), { json, bin } = F.pack(rows);
    fs.writeFileSync(app + '/secciones/archivo.json.gz', zlib.gzipSync(JSON.stringify(json), { level: 9 }));
    fs.writeFileSync(app + '/secciones/jugadas.bin.gz', zlib.gzipSync(Buffer.from(bin), { level: 9 }));
    console.log(rows.length + ' partidas, ' + rows.filter(r => r.ev).length + ' con análisis, ' + rows.reduce((a, r) => a + r.reasons.length, 0) + ' errores explicados');
  });
}
