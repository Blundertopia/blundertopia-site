// Tu repertorio sale de tus partidas: se queda con tu jugada, cambia la que cuesta y respeta lo que elegís.
const assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
const app = path.resolve(__dirname, '../../app'), { Chess } = require(app + '/shared/chess.js');
const R = require(app + '/local/repertorio.js'), M = require(app + '/local/mirepertorio.js'), N = require(app + '/local/notas-aperturas.js');
const LINES = new Function(fs.readFileSync(app + '/tools/openings/lines.js', 'utf8') + ';return LINES')(), libro = R.create(LINES, Chess);
const uci = t => { const c = new Chess(); return t.split(' ').map(s => { const m = c.move(s); assert.ok(m, s); return m.from + m.to + (m.promotion || ''); }); };
const juego = (t, res, caro = {}) => ({ u: uci(t), res, costo: k => caro[k] ?? 0, mejor: () => '' }), veces = (n, g) => Array(n).fill(g);
const clave = (lado, t) => { let b = R.START, k = 0; for (const u of t ? uci(t) : []) { b = R.step(b, u); k++; } return lado + String(k % 2) + b; };
const nodo = (r, t) => r.nodos.get(clave(r.lado, t).slice(1));

const partidas = [...veces(6, juego('e4 e5 Nf3 Nc6 Bb5 a6', 2)), ...veces(2, juego('e4 e5 Nf3 Nc6 Bc4 Bc5', 1)), ...veces(5, juego('e4 e5 Nf3 Bc5 Bc4', 0, { 4: 11 }))];
let r = M.armar({ partidas, lado: 0, libro });
assert.deepEqual([nodo(r, 'e4 e5 Nf3 Nc6').u, nodo(r, 'e4 e5 Nf3 Nc6').por], ['f1b5', 'tuya']); // la tuya, aunque el propuesto diga Bc4
assert.equal(nodo(r, 'e4 e5 Nf3 Nc6').firme, false);
assert.equal(nodo(r, '').firme, true);
assert.deepEqual([nodo(r, 'e4 e5 Nf3 Bc5').u, nodo(r, 'e4 e5 Nf3 Bc5').por, nodo(r, 'e4 e5 Nf3 Bc5').antes], ['f3e5', 'cambio', 'f1c4']);
assert.equal(nodo(r, 'e4 e5 Nf3 Nc6 Bb5 a6'), undefined, 'sin jugada tuya no hay posición');
// Entre 5 y 10 puntos se cambia solo si además te va mal.
const tibia = res => M.armar({ partidas: veces(5, juego('e4 e5 Nf3 Bc5 Bc4', res, { 4: 6 })), lado: 0, libro });
assert.deepEqual([nodo(tibia(2), 'e4 e5 Nf3 Bc5').por, nodo(tibia(0), 'e4 e5 Nf3 Bc5').por], ['tuya', 'cambio']);
// Lo elegido a mano manda, y lo ya practicado no cambia solo.
const id = clave(0, 'e4 e5 Nf3 Nc6');
assert.equal(nodo(M.armar({ partidas, lado: 0, libro, elige: { [id]: 'f1c4' } }), 'e4 e5 Nf3 Nc6').u, 'f1c4');
assert.equal(nodo(M.armar({ partidas, lado: 0, libro, fijas: { [id]: 'f1c4' } }), 'e4 e5 Nf3 Nc6').u, 'f1c4');
// Una línea agregada entra entera aunque nunca te haya tocado.
const linea = uci('e4 c5 Nf3 d6 d4 cxd4 Nxd4'), elige = {};
linea.forEach((u, i) => { if (i % 2 === 0) elige[clave(0, 'e4 c5 Nf3 d6 d4 cxd4 Nxd4'.split(' ').slice(0, i).join(' '))] = u; });
r = M.armar({ partidas, lado: 0, libro, ramas: [linea], elige });
assert.ok(r.lineas.some(l => l.u.join() === linea.join()));
assert.equal(M.armar({ partidas: [], lado: 1, libro }).nodos.size, 0);
// Todas las notas son de jugadas posibles y no hay dos para la misma.
assert.equal(N.notas(Chess, R).size, N.NOTAS.length);
N.consejo(Chess, R);
console.log('OK: tu repertorio');
