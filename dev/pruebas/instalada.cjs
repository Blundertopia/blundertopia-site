// La app instalada en el celular: que se pueda instalar, que ande sin conexión, que Maia se baje una sola vez y que se vea lo último al publicar.
//   node dev/pruebas/instalada.cjs     (necesita Playwright con Chromium)
const http = require('node:http'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { chromium, devices } = require('playwright'), { conServidor } = require('./comun.cjs');
const sitio = path.resolve(__dirname, '../../sitio');
const PAGINAS = ['/', '/connect/', '/profile/', '/datos/', '/creditos/', '/secciones/#jugar', '/secciones/#partidas', '/puzzle/HQ-Z7yxUFCznmambZoZmdnZoIhAQAAAAQzXqBoIJ9wu82A', '/partida/CNgEve8kEBQA79eJuphmZmR2ZwIAAAAwIRUDCwoLBQ4ZI1CL', '/en/', '/en/guides/stop-hanging-pieces/',
  ...fs.readdirSync(path.resolve(__dirname, '../../app/tools')).map(t => `/tools/${t}/`)];

// wrangler dev no cambia el ETag de un archivo editado mientras corre (Cloudflare sí, en cada publicación) y contestaría «no cambió».
// Por eso sw.js se pide sin ETag, a través de este intermediario.
const intermediario = destino => new Promise(ok => {
  const s = http.createServer((q, r) => {
    const headers = { ...q.headers };
    if (q.url.startsWith('/sw.js')) delete headers['if-none-match'];
    q.pipe(http.request(destino + q.url, { method: q.method, headers }, x => { r.writeHead(x.statusCode, x.headers); x.pipe(r); }).on('error', () => r.destroy()));
  }).listen(0, () => ok(s));
});

conServidor(async destino => {
  const medio = await intermediario(destino), S = 'http://localhost:' + medio.address().port, nav = await chromium.launch();
  try {
    const c = await nav.newContext({ ...devices['Pixel 7'], locale: 'es-AR' }), p = await c.newPage(), errores = [];
    await c.route(/lichess\.org|chess\.com/, r => r.abort());
    p.on('pageerror', e => errores.push(p.url() + ': ' + e.message));
    // Lo pesado que se baja entero de internet. Contestar «no cambió» no cuenta.
    const bajado = [];
    c.on('response', r => r.status() === 200 && !r.fromServiceWorker() && /\.onnx|b64\.txt|ort-.*\.wasm/.test(r.url()) && bajado.push(new URL(r.url()).pathname));
    const hasta = async (f, arg, que, ms = 60000) => {
      for (const fin = Date.now() + ms; !(await p.evaluate(f, arg)); await p.waitForTimeout(300)) if (Date.now() > fin) throw Error(que);
    };
    const copia = () => p.evaluate(async () => (await (await caches.open('blundertopia')).keys()).map(r => r.url.split('/').pop()));
    const instalar = async () => {
      await p.evaluate(() => { dispatchEvent(new Event('appinstalled')); });
      await hasta(async () => { const r = await navigator.serviceWorker.getRegistration(); return r?.active && !r.installing && !r.waiting && navigator.serviceWorker.controller?.scriptURL.endsWith('l=' + document.documentElement.lang); }, null, 'no se guardó la copia');
    };
    const maia = async () => {
      await p.goto(S + '/tools/defend/');
      await p.waitForFunction(() => window.__df?.().maiaState === 'ready', null, { timeout: 150000 });
      await p.goto(S + '/tools/warmup/?time=0&side=b&nueva=1');
      await p.waitForFunction(() => window.Maia3?.ready(), null, { timeout: 150000 });
    };

    await p.goto(S + '/', { waitUntil: 'load' });
    const cdp = await c.newCDPSession(p), { errors, data } = await cdp.send('Page.getAppManifest');
    assert.deepEqual(errors, []); assert.equal(JSON.parse(data).lang, 'es');
    assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.filter(e => e.errorId !== 'in-incognito'), []);
    for (const i of JSON.parse(data).icons) assert.equal((await fetch(S + i.src)).status, 200, i.src);
    assert.equal(await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
    console.log('OK: se puede instalar, y en el navegador no se guarda nada');

    await instalar();
    const livianos = (await copia()).length;
    await maia();
    await hasta(async n => (await (await caches.open('blundertopia')).keys()).length >= n, livianos + 4, 'Maia no quedó guardada'); // 3 partes de Maia y el motor que comparten
    bajado.length = 0;

    await c.setOffline(true);
    assert.equal(await p.evaluate(() => fetch('/version.json').then(() => 1, () => 0)), 0, 'sigue habiendo conexión');
    const recorrer = async (lengua, paginas) => {
      for (const u of paginas) {
        await p.goto('about:blank');
        await p.goto(S + u, { waitUntil: 'load' });
        await p.waitForFunction(() => document.body.innerText.trim().length > 60, null, { timeout: 20000 }).catch(() => { throw Error('vacía sin conexión: ' + u); });
        await p.waitForTimeout(400);
        assert.equal(await p.evaluate(() => document.documentElement.lang), lengua, u);
      }
    };
    await recorrer('es', PAGINAS.filter(u => !u.startsWith('/en/')));
    await maia();
    assert.deepEqual(errores, []);
    console.log('OK: sin conexión abren todas las páginas y se juega con Maia');

    // Se publica otra versión: la portada cambia.
    await c.setOffline(false);
    const f = path.join(sitio, 'index.html'), sw = path.join(sitio, 'sw.js');
    const [, vieja] = fs.readFileSync(f, 'utf8').match(/<!--(\w{10})-->$/), nueva = crypto.randomBytes(5).toString('hex');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(`<!--${vieja}-->`, '<i id="publicada"></i>$&').replace(vieja, nueva));
    const publicada = () => p.locator('#publicada').count();
    for (let i = 0; i < 40 && !(await fetch(S + '/', { headers: { 'Accept-Language': 'es' } }).then(r => r.text())).includes(nueva); i++) await new Promise(r => setTimeout(r, 500));
    await p.goto(S + '/', { waitUntil: 'load' });
    assert.equal(await publicada(), 1, 'con conexión no se ve lo último');
    fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(vieja, nueva));
    for (let i = 0; i < 40 && !(await fetch(S + '/sw.js').then(r => r.text())).includes(nueva); i++) await new Promise(r => setTimeout(r, 500));
    await p.goto(S + '/', { waitUntil: 'load' });
    await hasta(async ([n, v]) => { const k = (await (await caches.open('blundertopia')).keys()).map(r => r.url.split('/').pop()); return k.includes(n) && !k.includes(v); }, [nueva, vieja], 'no se actualizó la copia');
    await c.setOffline(true);
    await p.goto(S + '/', { waitUntil: 'load' });
    assert.equal(await publicada(), 1, 'sin conexión quedó la versión anterior');
    await maia();
    assert.deepEqual(bajado, [], 'Maia se bajó de nuevo');
    console.log('OK: al publicar se ve lo último, y Maia no se baja de nuevo');

    // Pasar a inglés guarda la copia en inglés.
    await c.setOffline(false);
    await c.addCookies([{ name: 'cj-idioma', value: 'en', url: S }]);
    await p.goto(S + '/', { waitUntil: 'load' });
    await instalar();
    await c.setOffline(true);
    await recorrer('en', PAGINAS);
    await maia();
    assert.deepEqual(errores, []);
    console.log('OK: en inglés también');
  } finally {
    await nav.close();
    medio.close();
  }
}).catch(e => { console.error(e); process.exitCode = 1; });
