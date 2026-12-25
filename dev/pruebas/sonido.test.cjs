// Sonidos: el juego por defecto, el jaque que damos y el que recibimos, y el volumen de cada sonido de Clásico.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const codigo = fs.readFileSync(path.join(__dirname, '../../app/sound.js'), 'utf8');
// Un navegador mínimo: lo guardado en Ajustes y un parlante que anota cada sonido con su pico.
function abrir(guardado) {
  const sonados = [];
  let dato = guardado && { ...guardado };
  class AudioContext {
    constructor() { this.sampleRate = 48000; this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    createGain() { return { gain: {}, connect() {} }; }
    createBuffer(c, n) { const d = new Float32Array(n); return { length: n, getChannelData: () => d }; }
    createBufferSource() {
      const s = { playbackRate: {}, connect() {}, start() { const d = s.buffer.getChannelData(0); sonados.push({ pico: d.reduce((m, v) => Math.max(m, Math.abs(v)), 0), fin: Math.abs(d[d.length - 1]), inicio: Math.abs(d[0]), largo: d.length / 48000 }); } };
      return s;
    }
  }
  const window = { AudioContext, addEventListener() {}, ChessJourney: { ajustes: { get: () => dato, set: (k, v) => { dato = v; } } } };
  const document = { currentScript: { dataset: { ui: 'off', tool: 'prueba' } }, readyState: 'complete' };
  let reloj = 0;
  new Function('window', 'document', 'location', 'localStorage', 'performance', 'addEventListener', 'Math', codigo)(
    window, document, { pathname: '/' }, { getItem: () => null, setItem() {} }, { now: () => (reloj += 100) }, () => {}, Math);
  return { S: window.ChessSound, sonados, guardado: () => dato };
}

// Sin nada guardado suena Clásico, y los tres anteriores siguen disponibles.
let { S, sonados, guardado } = abrir();
assert.equal(S.set, 'clasico');
assert.deepEqual(S.sets, ['clasico', 'wood', 'clean', 'soft']);
assert.equal(guardado(), undefined, 'abrir una página no guarda nada');

// Jaque: «check» si lo damos, «checked» si lo recibimos.
const blancas = { san: 'Qh5+', color: 'w', flags: 'n' }, negras = { san: 'Qh4+', color: 'b', flags: 'n' };
assert.equal(S.kind(blancas), 'check', 'sin saber quién juega, suena como jaque propio');
assert.equal(S.kind(blancas, 'w'), 'check');
assert.equal(S.kind(negras, 'w'), 'checked');
assert.equal(S.kind(negras, 'b'), 'check');
assert.equal(S.kind('Qh4+', false), 'checked');
assert.equal(S.kind('Qh4#', true), 'check');
S.yo = 'b';
assert.equal(S.kind(blancas), 'checked', 'ChessSound.yo vale para toda la página');
assert.equal(S.kind(blancas, true), 'check', 'lo que dice la llamada gana');
S.yo = null;
// Al recorrer jugadas con las flechas llega la notación y el color de quien movió.
assert.equal(S.kind({ san: 'Qh4+', color: 'b' }, 'w'), 'checked');
assert.equal(S.kind({ san: 'Qh4+', color: 'b' }, 'b'), 'check');
assert.equal(S.kind({ san: 'Qxh4', color: 'b' }, 'w'), 'capture');
assert.equal(S.kind({ san: 'Nxe5', color: 'w', flags: 'c' }, 'b'), 'capture');
assert.equal(S.kind({ san: 'O-O', color: 'w', flags: 'k' }), 'castle');

// Cada sonido existe en los cuatro juegos, empieza y termina en silencio y no satura.
for (const juego of S.sets) {
  S.set = juego;
  for (const n of S.names) {
    const antes = sonados.length;
    S.play(n);
    assert.equal(sonados.length, antes + 1, juego + ': falta ' + n);
    const s = sonados.at(-1);
    assert.ok(s.pico > .1 && s.pico <= .9001, `${juego} ${n}: pico ${s.pico}`);
    assert.ok(s.inicio < .02 && s.fin < .002, `${juego} ${n}: corta de golpe`);
  }
}
assert.ok(S.names.includes('checked'));

// Clásico: el movimiento alterna entre el golpe corto y el grave, que suena 4 dB más bajo.
S.set = 'clasico';
const picos = new Set();
for (let i = 0; i < 40; i++) { S.play('move'); picos.add(sonados.at(-1).pico.toFixed(2)); }
assert.deepEqual([...picos].sort(), ['0.58', '0.90']);
S.play('move'); S.play('capture');
assert.ok(sonados.at(-1).largo < .15, 'la captura es corta');

// Quien tenía guardado el juego por defecto anterior pasa una vez a Clásico; quien eligió otro lo conserva.
({ S, guardado } = abrir({ vol: .5, mute: false, set: 'wood' }));
assert.equal(S.set, 'clasico');
assert.deepEqual(guardado(), { vol: .5, mute: false, set: 'clasico', gen: 2 });
S.set = 'wood';
({ S } = abrir(guardado()));
assert.equal(S.set, 'wood', 'si vuelve a Madera, queda en Madera');
({ S } = abrir({ vol: .8, mute: false, set: 'soft' }));
assert.equal(S.set, 'soft');
console.log('OK: sonidos');
