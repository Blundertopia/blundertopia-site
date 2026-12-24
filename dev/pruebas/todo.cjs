// Todas las pruebas, en orden de lo rápido a lo lento. Es lo que corre antes de publicar.
//   npm test               todo (unos 10 minutos)
//   npm test -- rapido     solo las de Node (medio minuto)
//   npm test -- navegador  solo las que recorren el sitio (con NAVEGADOR=firefox o webkit, en ese)
//   npm test -- paginas | herramientas | cuentas   una parte, para repartirlas entre varias máquinas (así lo hace GitHub)
const { spawn } = require('node:child_process'), fs = require('node:fs'), path = require('node:path');
const { conServidor } = require('./comun.cjs');
const correr = (f, env = {}) =>
  new Promise(ok => {
    const h = spawn(process.execPath, [path.join(__dirname, f)], { cwd: path.resolve(__dirname, '../..'), env: { ...process.env, ...env } });
    let t = '';
    for (const s of [h.stdout, h.stderr]) s.on('data', x => { t += x; if (!/\.test\./.test(f)) process.stdout.write(x); });
    h.on('close', c => { if (/\.test\./.test(f)) console.log((c ? '✗ ' : 'OK ') + f + (c ? '\n' + t : '')); ok(c ? f : null); });
  });
(async () => {
  const mal = [];
  const solo = process.argv[2];
  if (solo && !['rapido', 'navegador', 'paginas', 'herramientas', 'cuentas'].includes(solo)) throw Error('No existe la parte ' + solo);
  // backup prueba el servidor de la versión local, que necesita Go: en Cloudflare no hace falta.
  if (!solo || solo === 'rapido') for (const f of fs.readdirSync(__dirname).filter(f => f.endsWith('.test.cjs') && !(process.env.WORKERS_CI && f === 'backup.test.cjs'))) mal.push(await correr(f));
  const paginas = !solo || solo === 'navegador' || solo === 'paginas', herramientas = !solo || solo === 'navegador' || solo === 'herramientas';
  if (paginas || herramientas) await conServidor(async SITIO => {
    if (paginas) mal.push(await correr('sitio.cjs', { SITIO }));
    if (herramientas) mal.push(await correr('flujos.cjs', { SITIO }));
  });
  // Estas abren su propio servidor y son solo de Chromium.
  if (!solo || solo === 'cuentas') for (const f of ['conectar.cjs', 'cuentas.cjs', 'instalada.cjs']) mal.push(await correr(f));
  const M = mal.filter(Boolean);
  console.log(M.length ? 'Fallaron: ' + M.join(', ') : 'OK: todas las pruebas');
  process.exit(M.length ? 1 : 0);
})();
