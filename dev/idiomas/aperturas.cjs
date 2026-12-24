// Los nombres de aperturas en inglés: app-en/local/openings-es.js, app-en/local/aperturas.json y app-en/secciones/libro.json.gz.
// Se corre solo si cambian los de app/ (dev/archivo/nombres.cjs o libro.cjs): node dev/idiomas/aperturas.cjs
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const app = path.resolve(__dirname, '../../app'), salida = path.resolve(__dirname, '../../app-en');
const { Chess } = require(app + '/shared/chess.js'), { key } = require(app + '/local/aperturas.js'), M = require(app + '/local/medidas.js');
// Los que están en el libro pero no en el catálogo de Lichess.
const APARTE = {
  "Polaca: sistema Zukertort": "Polish Opening: Zukertort System",
  "Inglesa: defensa angloindia, variante del caballo de rey": "English Opening: Anglo-Indian Defense, King's Knight Variation",
  "Inglesa: Neo-Catalan": "English Opening: Neo-Catalan",
  "Caro-Kann: ataque Accelerated Panov, Pseudo-Scandinavian": "Caro-Kann Defense: Accelerated Panov Attack, Pseudo-Scandinavian",
  "Francesa: Gambito Marshall": "French Defense: Marshall Gambit",
  "Réti: variante Anglo-Slav, variante Bogoljubow": "Réti Opening: Anglo-Slav Variation, Bogoljubow Variation",
  "Francesa: variante clásica, variante Svenonius": "French Defense: Classical Variation, Svenonius Variation",
  "Francesa: variante Winawer, Gambito Winckelmann-Riemer": "French Defense: Winawer Variation, Winckelmann-Riemer Gambit",
  "India: variante King's Indian, variante Fianchetto": "Indian Defense: King's Indian Variation, Fianchetto Variation",
  "Gambito Amar": "Amar Gambit",
  "India: defensa Budapest, defensa Fajarowicz, variante Bonsdorf": "Indian Defense: Budapest Defense, Fajarowicz Defense, Bonsdorf Variation",
  "Apertura del centro: variante Kieseritzky": "Center Game: Kieseritzky Variation",
  "Italiana: variante clásica, Gambito Alexandre": "Italian Game: Classical Variation, Alexandre Gambit",
  "Italiana: defensa de los dos caballos": "Italian Game: Two Knights Defense",
  "Nimzoindia: variante de los tres caballos, variante Duchamp": "Nimzo-Indian Defense: Three Knights Variation, Duchamp Variation",
  "Gambito danés aceptado": "Danish Gambit Accepted",
  "Nimzoindia: variante Sämisch, acelerada": "Nimzo-Indian Defense: Sämisch Variation, Accelerated",
  "India: defensa Budapest, variante Alekhine, variante Abonyi": "Indian Defense: Budapest Defense, Alekhine Variation, Abonyi Variation",
  "Italiana: variante clásica, Giuoco Pianissimo, con h6": "Italian Game: Classical Variation, Giuoco Pianissimo, with h6",
  "Nimzoindia: variante normal, Hübner diferida": "Nimzo-Indian Defense: Normal Variation, Hübner Deferred",
  "Siciliana: variante Yates": "Sicilian Defense: Yates Variation",
  "Nimzoindia: variante de los tres caballos, variante Duchamp, línea moderna": "Nimzo-Indian Defense: Three Knights Variation, Duchamp Variation, Modern Line",
  "Francesa: variante Winawer, variante del avance": "French Defense: Winawer Variation, Advance Variation",
  "Nimzoindia: variante clásica, variante berlinesa, sistema Macieja": "Nimzo-Indian Defense: Classical Variation, Berlin Variation, Macieja System"
};
const names = [], index = new Map(), positions = {}, corto = fen => fen.split(' ').slice(0, 4).join(' ');
for (const v of 'abcde')
  for (const row of fs.readFileSync(path.join(__dirname, '../archivo/eco', v + '.tsv'), 'utf8').trim().split('\n').slice(1)) {
    const [eco, name, pgn] = row.split('\t'), c = new Chess(), label = eco + ' ' + name;
    c.load_pgn(pgn);
    if (!index.has(label)) index.set(label, names.push(label) - 1);
    positions[key(c.fen())] = index.get(label);
  }
fs.mkdirSync(salida + '/local', { recursive: true });
fs.mkdirSync(salida + '/secciones', { recursive: true });
fs.writeFileSync(salida + '/local/aperturas.json', JSON.stringify({ names, positions }));
fs.writeFileSync(salida + '/local/openings-es.js', "// En inglés los nombres quedan como vienen de Lichess o Chess.com.\nwindow.openingEs = name => name || '';\n");
// El libro del examen: se recorre desde la posición inicial para saber qué nombre tiene cada posición.
const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(app + '/secciones/libro.json.gz'))), fens = [corto(new Chess().fen())];
for (const q = [0]; q.length; ) {
  const i = q.shift(), E = j.E[i];
  for (let k = 0; k < E.length; k += 3) {
    const u = M.unpack(E[k]), t = E[k + 1];
    if (fens[t]) continue;
    const c = new Chess(fens[i] + ' 0 1');
    if (!c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })) throw Error('Jugada ilegal en el libro: ' + u);
    fens[t] = corto(c.fen());
    q.push(t);
  }
}
const S = [], de = new Map();
let sin = 0;
j.N = j.N.map(([p, n]) => {
  const at = positions[key(fens[p])];
  if (at == null) sin++;
  const nombre = at == null ? APARTE[j.S[n]] || j.S[n] : names[at].slice(4);
  if (!de.has(nombre)) de.set(nombre, S.push(nombre) - 1);
  return [p, de.get(nombre)];
});
j.S = S;
fs.writeFileSync(salida + '/secciones/libro.json.gz', zlib.gzipSync(JSON.stringify(j), { level: 9 }));
console.log(names.length + ' nombres; libro: ' + j.N.length + ' posiciones con nombre' + (sin ? ', ' + sin + ' sin nombre en el catálogo' : ''));
