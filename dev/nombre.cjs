// Cambia el nombre visible de la app en todas las páginas, el servidor y los textos:
//   node dev/nombre.cjs "Nuevo nombre"
// El nombre actual sale de app/local/directory.js. No toca los nombres internos (ChessJourney, chess-journey-…),
// que identifican datos ya guardados. Si el nombre actual es una palabra común, revisá el resultado con git diff.
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const raiz = path.resolve(__dirname, '..'), nuevo = (process.argv[2] || '').trim();
const actual = fs.readFileSync(path.join(raiz, 'app/local/directory.js'), 'utf8').match(/journeySitio = \{ nombre: '([^']+)'/)[1];
if (!nuevo || /['"<>&`\\$]/.test(nuevo)) {
  console.error(`Nombre actual: ${actual}\nUso: node dev/nombre.cjs "Nuevo nombre" (sin comillas, <, >, &, $ ni barras)`);
  process.exit(1);
}
const archivos = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => {
  const f = path.join(d, e.name);
  if (e.isDirectory()) return /^(\.git|node_modules|licencias|data)$/.test(e.name) ? [] : archivos(f);
  return (/\.(html|js|cjs|css|go|md)$/.test(e.name) || f.endsWith(path.join('idiomas', 'en.json'))) && f !== __filename ? [f] : [];
});
let n = 0;
for (const f of archivos(raiz)) {
  const antes = fs.readFileSync(f, 'utf8'), despues = antes.split(actual).join(nuevo);
  if (despues !== antes) fs.writeFileSync(f, despues), n++;
}
execFileSync(process.execPath, [path.join(__dirname, 'versiones.cjs')]);
console.log(`${actual} → ${nuevo}: ${n} archivos`);
