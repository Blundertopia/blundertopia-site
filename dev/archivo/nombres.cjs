// Arma app/local/aperturas.json: el nombre de cada posición de apertura (catálogo lichess-org/chess-openings, CC0,
// en dev/archivo/eco/). Uso: node dev/archivo/nombres.cjs
const fs = require('node:fs'), path = require('node:path');
const app = path.resolve(__dirname, '../../app');
global.window = {};
require(app + '/local/openings-es.js');
const { Chess } = require(app + '/shared/chess.js');
const { key } = require(app + '/local/aperturas.js');
const names = [], index = new Map(), positions = {};
for (const volume of 'abcde') {
  const rows = fs.readFileSync(path.join(__dirname, 'eco', volume + '.tsv'), 'utf8').trim().split('\n').slice(1);
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t'), game = new Chess();
    if (!game.load_pgn(pgn)) throw Error('No se pudo leer ' + pgn);
    const label = eco + ' ' + (window.openingEs(name) || name);
    if (!index.has(label)) index.set(label, names.push(label) - 1);
    positions[key(game.fen())] = index.get(label);
  }
}
const out = path.join(app, 'local/aperturas.json');
fs.writeFileSync(out, JSON.stringify({ names, positions }));
console.log(Object.keys(positions).length + ' posiciones, ' + names.length + ' nombres, ' + (fs.statSync(out).size >> 10) + ' KB');
