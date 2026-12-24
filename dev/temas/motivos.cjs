// Agrega a cada error de app/tools/blunder/positions.json el motivo que reconoce app/local/explain.js (campo mo).
// Uso: node dev/temas/motivos.cjs   (volver a correr después de rehacer positions.json; tarda cerca de un minuto y medio)
'use strict';
const fs = require('fs'), path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const APP = path.join(__dirname, '..', '..', 'app'), FILE = path.join(APP, 'tools', 'blunder', 'positions.json');
if (isMainThread) {
  const list = JSON.parse(fs.readFileSync(FILE)), n = Math.min(4, require('os').cpus().length), count = {};
  let left = n;
  for (let k = 0; k < n; k++) new Worker(__filename, { workerData: { k, n } }).on('message', found => {
    for (const [i, mo] of found) { if (mo) list[i].mo = mo; else delete list[i].mo; count[mo || 'sin motivo'] = (count[mo || 'sin motivo'] || 0) + 1; }
    if (--left) return;
    fs.writeFileSync(FILE, JSON.stringify(list));
    console.log(list.length + ' posiciones', count);
  });
} else {
  const { Chess } = require(path.join(APP, 'shared', 'chess.js')), { explain } = require(path.join(APP, 'local', 'explain.js'));
  const { motive } = require(path.join(APP, 'local', 'errores.js')), { k, n } = workerData;
  const list = JSON.parse(fs.readFileSync(FILE)), found = [];
  for (let i = k; i < list.length; i += n) found.push([i, list[i].j === 'i' ? null : motive(list[i], Chess, explain)]);
  parentPort.postMessage(found);
}
