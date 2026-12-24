// Nombre de la apertura y tiempo por jugada en el análisis.
const assert = require('node:assert/strict'), path = require('node:path');
const app = path.resolve(__dirname, '../../app');
const { Chess } = require(app + '/shared/chess.js');
const openings = require(app + '/local/aperturas.js'), data = require(app + '/local/aperturas.json');
const fens = moves => { const c = new Chess(), out = [c.fen()]; for (const san of moves.split(' ')) { assert.ok(c.move(san), san); out.push(c.fen()); } return out; };
const find = moves => openings.find(fens(moves), data);

assert.deepEqual(find('e4 e5 Nf3 Nc6 Bc4 Bc5 d3'), { eco: 'C50', name: 'Italiana: Giuoco Pianissimo', ply: 7 });
assert.equal(find('d4 d5 c4').eco, 'D06');
// Por transposición también se reconoce, y lo que sigue sin nombre no borra el último que hubo.
assert.equal(find('Nf3 Nc6 e4 e5 Bc4').eco, find('e4 e5 Nf3 Nc6 Bc4').eco);
assert.equal(find('e4 e5 Nf3 Nc6 Bc4 Bc5 d3 h6 h3 a6 a3').ply, 7);
assert.equal(openings.find(fens('a4'), { names: [], positions: {} }), null);
// La clave es la misma que usa el libro del análisis: si no, "Libro hasta…" y el nombre no coincidirían.
const book = new Set(require(app + '/tools/review/book.json').split(','));
assert.ok(Object.keys(data.positions).every(k => book.has(k)));

// El tiempo guardado por Maia llega a la lista de partidas; las viejas quedan sin dato.
global.window = {};
require(app + '/local/history.js');
const row = { date: 5, color: 'w', clock: '5 + 3', bot: 'Maia 1300', result: 'Abandonaste', pgn: '1. e4 e5' };
const [now, old] = [{ ...row, date: 6, spent: [0, 90], clocks: [30300, 30210] }, row].map(r => window.journeyHistory.merge([], [r], [])[0]);
assert.deepEqual([now.spent, now.c], [[0, 90], [30300, 30210]]);
assert.equal('spent' in old, false);
console.log('OK: nombre de la apertura y tiempo por jugada');
