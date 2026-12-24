// Arma la versión en inglés: app-en/ tiene solo los archivos con texto; lo demás se sirve de app/.
//   node dev/idiomas/armar.cjs            arma app-en/ (lo hace solo `node dev/versiones.cjs`)
//   node dev/idiomas/armar.cjs --faltan   lista los textos en español que todavía no están en en.json
// Los textos se escriben en español en app/, como siempre, y su inglés va en en.json:
//   textos: valen en todas las páginas. archivos: palabras sueltas que solo se traducen en ese archivo («texto@2» es la segunda vez que aparece).
//   igual: se quedan como están. Lo que va entre ${ } en una plantilla se escribe {0}, {1}... y puede cambiar de orden.
const fs = require('node:fs'), path = require('node:path'), partes = require('./partes.cjs');
const app = path.resolve(__dirname, '../../app'), salida = path.resolve(__dirname, '../../app-en');
const { textos, archivos, igual } = JSON.parse(fs.readFileSync(path.join(__dirname, 'en.json'), 'utf8'));
const OTRO = { 'local/openings-es.js': 1, 'local/aperturas.json': 1, 'secciones/libro.json.gz': 1 }; // los arma aperturas.cjs
const lista = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? lista(path.join(d, e.name)) : [path.join(d, e.name)]));

const sinVersion = t => t.replace(/\?v=[0-9a-f]{10}/g, ''); // las versiones las pone dev/versiones.cjs
const faltan = [], usados = new Set();
const codigo = es => /[;{}<>=]|\(.*,.*\)/.test(es.replace(/\{\d+\}/g, '')) || es.split(' ').every(x => /^(O-O(-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?)[+#]?$/.test(x)) || /^[1-8pnbrqkPNBRQK/]{15,} [wb] /.test(es);
const parece = (es, tipo, enCodigo) => !(enCodigo && codigo(es)) && ( tipo !== 'js' || /[áéíóúñ¿¡ª]|\d a \d/i.test(es) || /[a-z]{2,} [a-z]{2,}/i.test(es));

function traducir(nombre, src) {
  const propios = archivos[nombre] || {}, vistos = {}, { L } = partes(nombre, src);
  L.sort((x, y) => x.a - y.a || y.b - x.b);
  const cambios = [];
  for (const p of L) {
    const n = (vistos[p.es] = (vistos[p.es] || 0) + 1);
    const clave = [p.es + '@' + n, p.es].find(k => k in propios), en = clave != null ? propios[clave] : textos[p.es];
    if (en == null) { if (p.tipo !== 'clave' && parece(p.es, p.tipo, p.cierre) && !igual.includes(p.es)) faltan.push(nombre + '\t' + p.es); continue; }
    usados.add(clave != null ? nombre + '\t' + clave : p.es);
    // El signo que cierra el texto en el código no puede quedar suelto.
    cambios.push({ ...p, en: p.cierre ? en.replace(/\\[^]|["'`]/g, c => (c === p.cierre ? '\\' + c : c)) : en });
  }
  const armar = (a, b, C) => {
    let out = '', i = a;
    for (let k = 0; k < C.length; k++) {
      const c = C[k];
      if (c.a < i) continue;
      const dentro = C.filter(x => x !== c && x.a >= c.a && x.b <= c.b);
      out += src.slice(i, c.a) + c.en.replace(/\{(\d+)\}/g, (_, h) => (c.huecos[h] ? armar(...c.huecos[h], dentro.filter(x => x.a >= c.huecos[h][0] && x.b <= c.huecos[h][1])) : _));
      i = c.b;
    }
    return out + src.slice(i, b);
  };
  return armar(0, src.length, cambios)
    .replace(/(<html\b[^>]*\blang=")es"/, '$1en"')
    .replace(/'es-AR'/g, "'en-GB'").replace(/"es-AR"/g, '"en-GB"')
    .replace(/\.replace\((['"])\.\1, ?(['"]),\2\)/g, '')
    .replace(/\} %(?=[<`.,)])/g, '}%').replace(/(['"]) %/g, '$1%')
    .replace(/«/g, '“').replace(/»/g, '”');
}

const nuevos = new Map();
for (const f of lista(app)) {
  const n = path.relative(app, f).split(path.sep).join('/');
  if (!/\.(js|html)$/.test(n) || /(^|\/)(shared|maia3|licencias)\//.test(n) || OTRO[n]) continue;
  const src = fs.readFileSync(f, 'utf8'), en = traducir(n, src);
  if (en !== src || n.endsWith('.html')) nuevos.set(n, en);
}
if (process.argv.includes('--check') || /\.test\.cjs$/.test(process.argv[1])) {
  // Solo se usa el resultado (dev/pruebas/syntax.test.cjs).
} else if (process.argv.includes('--faltan')) {
  console.log(faltan.length ? faltan.join('\n') : 'OK: no falta ningún texto');
  process.exitCode = faltan.length ? 1 : 0;
} else {
  for (const f of fs.existsSync(salida) ? lista(salida) : []) {
    const n = path.relative(salida, f).split(path.sep).join('/');
    if (!nuevos.has(n) && !OTRO[n]) fs.rmSync(f);
  }
  for (const [n, t] of nuevos) {
    const f = path.join(salida, n);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    if (!fs.existsSync(f) || sinVersion(fs.readFileSync(f, 'utf8')) !== sinVersion(t)) fs.writeFileSync(f, t);
  }
  if (faltan.length) console.log('Textos sin inglés (se ven en español): ' + faltan.length + '. Lista: node dev/idiomas/armar.cjs --faltan');
}
// Lo que ya no se usa en ninguna página se puede borrar de en.json.
if (process.argv.includes('--sobran')) console.log(Object.keys(textos).filter(t => !usados.has(t)).join('\n'));
module.exports = { nuevos, faltan, sinVersion };
