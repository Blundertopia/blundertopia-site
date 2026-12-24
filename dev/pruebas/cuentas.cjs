// Prueba completa de las cuentas con un Google de mentira: dos dispositivos, juntar progreso, salir y borrar.
//   node dev/pruebas/cuentas.cjs     (necesita `npm ci` y Playwright con Chromium)
const http = require('node:http'), assert = require('node:assert/strict'), { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { chromium } = require('playwright');
const raiz = path.resolve(__dirname, '../..'), S = 'http://localhost:8787', PAGINA = process.env.PAGINA || '/profile/';
let persona = 'ana', pedido = null;
const google = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://localhost:8790');
  if (u.pathname === '/pagina') {
    pedido = Object.fromEntries(u.searchParams);
    r.writeHead(302, { Location: pedido.redirect_uri + '?code=x&state=' + pedido.state });
    return r.end();
  }
  const b = x => Buffer.from(JSON.stringify(x)).toString('base64url');
  r.setHeader('Content-Type', 'application/json');
  r.end(JSON.stringify({ id_token: [b({}), b({ iss: 'https://accounts.google.com', aud: 'prueba', sub: persona, email: persona + '@example.com', nonce: pedido.nonce, exp: Date.now() / 1000 + 60 }), 'x'].join('.') }));
}).listen(8790);
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'cuentas-'));
const w = spawn('npx', ['wrangler', 'dev', '--port', '8787', '--host', 'localhost:8787', '--local-protocol', 'http', '--persist-to', datos, '--var', 'GOOGLE_ID:prueba', '--var', 'LLAVE_NUMEROS:ZV54ZnTZ0-d7wF7R3je0tryJ94iCn588Z552h7QQyJs', '--var', 'GOOGLE_SECRETO:s', '--var', 'GOOGLE_PAGINA:http://localhost:8790/pagina', '--var', 'GOOGLE_LLAVES:http://localhost:8790/llaves'], { cwd: raiz, detached: true });
let registro = '';
w.stdout.on('data', x => (registro += x)); w.stderr.on('data', x => (registro += x));

(async () => {
  for (let i = 0; ; i++) {
    if (await fetch(S + '/account/yo').then(r => r.ok).catch(() => false)) break;
    if (i > 90) throw Error('wrangler no arrancó');
    await new Promise(r => setTimeout(r, 1000));
  }
  const nav = await chromium.launch();
  const abrir = async instalada => {
    const c = await nav.newContext({ locale: 'es-AR' }), p = await c.newPage();
    p.on('pageerror', e => { console.log('error en la página:', e.message); process.exitCode = 1; });
    await c.route(/lichess\.org|chess\.com/, r => r.abort());
    await p.goto(S + PAGINA); await p.waitForSelector('#cuenta:not([hidden])');
    // Con la app instalada, los pedidos pasan por sw.js: entrar y sincronizar tienen que andar igual.
    if (instalada) {
      await p.evaluate(() => { dispatchEvent(new Event('appinstalled')); });
      await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 60000 });
    }
    return p;
  };
  const put = (p, ns, d, t) => p.evaluate(([ns, d, t]) => fetch(`/api/db/${ns}?p=progress/main`, { method: 'PUT', body: JSON.stringify({ d, t: t || Date.now() }) }).then(r => r.json()), [ns, d, t]);
  const get = (p, ns) => p.evaluate(ns => fetch('/api/db/' + ns).then(r => r.json()).then(x => x['progress/main']?.d), ns);
  const entrar = async p => { await p.click('#cuenta .entrar'); await listo(p); };
  const listo = async p => {
    await p.waitForFunction(() => /Sincronización completa/.test(document.querySelector('#cuenta [role=status]')?.textContent));
    await p.waitForTimeout(700); // puede recargar para mostrar lo que llegó
    await p.waitForFunction(() => /Sincronización completa/.test(document.querySelector('#cuenta [role=status]')?.textContent));
  };
  const sinc = async p => { await p.click('#cnYa'); await listo(p); };
  const dos = async (p, id) => { await p.click(id); await p.click(id); };

  // Dos dispositivos con progreso de antes de tener cuenta.
  const pc = await abrir(), cel = await abrir(true);
  await put(pc, 'puzzles', { log: [['a', 1, 1.78e12]], updated: 1 });
  await put(cel, 'puzzles', { log: [['b', 0, 1.78e12 + 5]], updated: 2 });
  await put(cel, 'blunder', { pos: { x: { due: 3 } } });
  const juegos = (p, d) => p.evaluate(d => fetch('/api/db/cuentas?p=cuentas/main', { method: 'PUT', body: JSON.stringify({ d, t: Date.now() }) }).then(() => 0), d);
  await juegos(pc, { lichess: 'uno', chesscom: '' }); await juegos(cel, { lista: [{ sitio: 'Chess.com', usuario: 'dos' }] });
  assert.equal(pedido, null);
  await entrar(pc); await entrar(cel); await sinc(pc);
  for (const p of [pc, cel]) {
    assert.deepEqual((await p.evaluate(() => fetch('/api/db/cuentas').then(r => r.json())))['cuentas/main'].d.lista.map(x => x.usuario).sort(), ['dos', 'uno']);
    assert.deepEqual((await get(p, 'puzzles')).log.map(x => x[0]), ['a', 'b']);
    assert.deepEqual((await get(p, 'blunder')).pos, { x: { due: 3 } });
  }
  console.log('OK: el progreso de antes se junta en la cuenta');

  // Una página abierta desde antes guarda sin haber visto lo que llegó.
  const viejo = await get(pc, 'puzzles');
  const enCel = await get(cel, 'puzzles');
  await put(cel, 'puzzles', { ...enCel, log: [...enCel.log, ['c', 1, 1.78e12 + 9]] }); await sinc(cel);
  await sinc(pc);
  await pc.evaluate(() => 0);
  await put(pc, 'puzzles', { ...viejo, log: [...viejo.log, ['d', 1, 1.78e12 + 12]] }); await sinc(pc); await sinc(cel);
  assert.deepEqual((await get(cel, 'puzzles')).log.map(x => x[0]), ['a', 'b', 'c', 'd']);
  console.log('OK: una página vieja no pisa lo de otro dispositivo');

  // Los dos a la vez y sin conexión en el medio.
  const [x, y] = [await get(pc, 'puzzles'), await get(cel, 'puzzles')];
  await cel.context().setOffline(true);
  await put(cel, 'puzzles', { ...y, log: [...y.log, ['e', 1, 1.78e12 + 20]] });
  await put(pc, 'puzzles', { ...x, log: [...x.log, ['f', 1, 1.78e12 + 21]] }); await sinc(pc);
  await cel.click('#cnYa'); await cel.waitForFunction(() => /No se pudo sincronizar/.test(document.querySelector('#cuenta [role=status]').textContent));
  await cel.context().setOffline(false); await sinc(cel); await sinc(pc);
  assert.deepEqual((await get(pc, 'puzzles')).log.map(x => x[0]).join(''), 'abcdef');
  console.log('OK: cambios a la vez y sin conexión');

  // El uso (jugadas por día) de los dos dispositivos se suma, sin duplicarse.
  const uso = p => p.evaluate(() => fetch('/api/export').then(r => r.json()).then(x => x.usage.filter(e => e.ev === 'prueba').length));
  await pc.evaluate(() => ChessJourney.log('prueba')); await cel.evaluate(() => ChessJourney.log('prueba'));
  await pc.waitForTimeout(300); await sinc(pc); await sinc(cel); await sinc(pc);
  assert.deepEqual([await uso(pc), await uso(cel)], [2, 2]);
  console.log('OK: el uso de los dos dispositivos');

  // Las partidas de una cuenta de juego que ya no está conectada llegan al otro dispositivo; las de la conectada no viajan.
  const juego = (id, yo, mes = '11') => ({ id, t: Date.parse(`2026-${mes}-05T12:00:00Z`), me: 'w', source: 'Lichess', opp: 'rival', res: 'win', pgn: `[White "${yo}"]\n[Black "rival"]\n\n1. e4 e5 1-0` });
  const baja = (p, ...l) => p.evaluate(async l => { for (const d of l) await fetch('/api/db/inbox?p=games/' + d.id, { method: 'PUT', body: JSON.stringify({ d, t: Date.now() }) }); }, l);
  const ids = p => p.evaluate(() => fetch('/api/db/inbox').then(r => r.json()).then(x => Object.keys(x).map(k => k.slice(6)).sort().join()));
  await baja(pc, juego('viejaaa1', 'Vieja'), juego('viejaaa2', 'Vieja', '10'), juego('unoooo01', 'uno'));
  await baja(cel, juego('viejaaa3', 'vieja'));
  await sinc(pc); await sinc(cel); await sinc(pc);
  assert.equal(await ids(pc), 'unoooo01,viejaaa1,viejaaa2,viejaaa3');
  assert.equal(await ids(cel), 'viejaaa1,viejaaa2,viejaaa3');
  // Reemplazarla después de sincronizar también las lleva.
  const quitar = (p, borra) => p.evaluate(async borra => {
    const x = (await (await fetch('/api/db/cuentas')).json())['cuentas/main'].d, c = x.lista.find(c => c.usuario === 'uno');
    const d = { ...x, lista: x.lista.filter(y => y !== c), borradas: borra ? { 'Lichess/uno': 1 } : {} };
    await fetch('/api/db/cuentas?p=cuentas/main', { method: 'PUT', body: JSON.stringify({ d, t: Date.now() }) });
    if (borra) await fetch('/api/db/inbox?p=games/unoooo01', { method: 'DELETE' });
  }, borra);
  await quitar(pc); await sinc(pc); await sinc(cel);
  assert.equal(await ids(cel), 'unoooo01,viejaaa1,viejaaa2,viejaaa3');
  // Si la quitaste con sus partidas, no vuelven desde el otro dispositivo, y el otro no pierde nada.
  await pc.evaluate(() => fetch('/api/db/cuentas').then(r => r.json()).then(x => { const d = x['cuentas/main'].d; return fetch('/api/db/cuentas?p=cuentas/main', { method: 'PUT', body: JSON.stringify({ d: { ...d, lista: [...d.lista, { sitio: 'Lichess', usuario: 'uno' }] }, t: Date.now() }) }); }).then(() => 0));
  await sinc(pc); await sinc(cel);
  await quitar(pc, true); await sinc(pc); await sinc(cel); await sinc(pc);
  assert.equal(await ids(pc), 'viejaaa1,viejaaa2,viejaaa3');
  assert.equal(await ids(cel), 'unoooo01,viejaaa1,viejaaa2,viejaaa3');
  assert.equal(await pc.evaluate(() => fetch('/api/export').then(r => r.json()).then(x => Object.keys(x.db).filter(k => k[0] === '_').length)), 0);
  console.log('OK: las partidas de una cuenta reemplazada');

  // Se sincroniza solo al volver a abrir.
  const z = await get(cel, 'puzzles');
  await put(cel, 'puzzles', { ...z, log: [...z.log, ['g', 1, 1.78e12 + 30]] }); await sinc(cel);
  await pc.evaluate(() => localStorage.removeItem('cj-nube-at')); await pc.goto(S + '/tools/puzzles/'); await pc.waitForTimeout(1500);
  assert.equal((await get(pc, 'puzzles')).log.length, 7);
  await pc.goto(S + PAGINA); await listo(pc);
  console.log('OK: al abrir la app llega lo nuevo');

  // Salir limpia este navegador; otra persona no ve ni recibe nada.
  await dos(cel, '#cnSalir'); await cel.waitForURL(S + '/');
  assert.equal(await get(cel, 'puzzles'), undefined);
  persona = 'beto';
  await cel.goto(S + PAGINA); await cel.waitForSelector('#cuenta .entrar'); await entrar(cel);
  assert.equal(await get(cel, 'puzzles'), undefined);
  console.log('OK: salir y entrar con otra cuenta');

  // Pedidos ajenos o sin sesión.
  const post = (h, c = '{}') => fetch(S + '/account/sinc', { method: 'POST', headers: h, body: c }).then(r => r.status);
  assert.equal(await post({}), 403);
  assert.equal(await post({ Origin: S }), 401);
  assert.equal(await post({ Origin: S, Cookie: '__Host-blundertopia=' + 'a'.repeat(64) + '.x' }), 401);
  const id = (await cel.context().cookies()).find(c => c.name === '__Host-blundertopia');
  assert.ok(id.httpOnly && id.secure);
  assert.equal(await post({ Origin: S, Cookie: '__Host-blundertopia=' + id.value.split('.')[0] + '.otra' }, '{"nac":"x","desde":0,"cambios":[]}'), 401);
  assert.equal(await fetch(S + '/account/google?code=x&state=falso', { redirect: 'manual' }).then(r => r.headers.get('location')), '/?login=error');
  assert.equal(await cel.evaluate(() => fetch('/account/login?volver=//malo.com', { redirect: 'manual' }).then(r => r.type)), 'opaqueredirect');
  console.log('OK: sin sesión no se llega a los datos');

  // Borrar la cuenta deja el progreso en el navegador y la sesión deja de valer.
  if (process.env.FOTO) await pc.screenshot({ path: process.env.FOTO });
  const antes = (await pc.context().cookies()).find(c => c.name === '__Host-blundertopia').value;
  await dos(pc, '#cnBorrar'); await pc.waitForFunction(() => /Cuenta eliminada/.test(document.querySelector('#cuenta [role=status]').textContent));
  assert.equal((await get(pc, 'puzzles')).log.length, 7);
  assert.equal(await post({ Origin: S, Cookie: '__Host-blundertopia=' + antes }, '{"nac":"x","desde":0,"cambios":[]}'), 401);
  persona = 'ana'; await pc.reload(); await pc.waitForSelector('#cuenta .entrar'); await entrar(pc);
  assert.equal((await get(pc, 'puzzles')).log.length, 7);
  console.log('OK: borrar la cuenta y volver a crearla');

  // El conteo de uso: cada navegador suma una vez en cada columna, sin cookies y sin decir quién es.
  const numeros = async () => [...(await fetch(S + '/account/numeros?k=prueba').then(r => r.text())).matchAll(/<dd>(\d+)/g)].map(m => +m[1]);
  const visita = async inicio => {
    const c = await nav.newContext({ locale: 'es-AR' }), p = await c.newPage(), avisos = [];
    if (inicio) await c.addInitScript(inicio);
    await c.route(/lichess\.org|chess\.com/, r => r.abort());
    p.on('request', r => /contar/.test(r.url()) && avisos.push([r.postData(), r.headers().cookie]));
    await p.clock.install();
    await p.goto(S + '/creditos/');
    const guardar = (ns, ruta, d) => p.evaluate(([ns, ruta, d]) => fetch(`/api/db/${ns}?p=${ruta}`, { method: 'PUT', body: JSON.stringify({ d, t: Date.now() }) }).then(() => 0), [ns, ruta, d]);
    const todo = async () => {
      await p.mouse.click(5, 5); await p.mouse.click(5, 5);
      await guardar('analysis', 'games/maia1', {}); await guardar('puzzles', 'progress/main', { log: [] }); await p.waitForTimeout(400);
    };
    return { c, p, avisos, guardar, todo };
  };
  const n0 = await numeros(), v = await visita();
  await v.p.waitForTimeout(400);
  assert.deepEqual(v.avisos, [], 'abrir la página no cuenta');
  await v.todo();
  assert.deepEqual(v.avisos, [['empezo', undefined]], 'ni una partida con Maia ni un progreso vacío cuentan');
  for (let i = 0; i < 2; i++) { await v.guardar('inbox', 'games/a' + i, {}); await v.guardar('puzzles', 'progress/main', { log: [[1]] }); }
  await v.p.clock.setSystemTime(Date.now() + 864e5);
  await v.todo(); await v.p.reload(); await v.todo();
  assert.deepEqual(v.avisos.map(x => x[0]), ['empezo', 'importo', 'ejercicio', 'volvio']);
  assert.deepEqual(await numeros(), n0.map(x => x + 1));
  for (const inicio of ["Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true })", "localStorage.getItem('cj-conteo') || localStorage.setItem('cj-ajustes', '{}')"]) {
    const o = await visita(inicio);
    await o.todo(); await o.guardar('inbox', 'games/a', {});
    await o.p.waitForTimeout(300);
    assert.deepEqual(o.avisos, [], 'no cuenta a quien pide no ser rastreado ni a quien ya usaba el sitio');
  }
  const contar = (h, b) => fetch(S + '/account/contar', { method: 'POST', headers: h, body: b }).then(r => r.status);
  assert.deepEqual([await contar({}, 'empezo'), await contar({ Origin: S }, 'otra'), await contar({ Origin: S }, 'x'.repeat(50))], [403, 400, 400]);
  assert.equal((await fetch(S + '/account/numeros?k=otra')).status, 404);
  if (process.env.FOTO) { await v.p.setViewportSize({ width: 390, height: 780 }); await v.p.goto(S + '/account/numeros?k=prueba'); await v.p.screenshot({ path: process.env.FOTO + '.numeros.png' }); await v.p.goto(S + '/privacy/'); await v.p.screenshot({ path: process.env.FOTO + '.priv.png', fullPage: true }); }
  console.log('OK: el conteo de uso');
  await nav.close();
})().catch(e => { console.error(e, '\n' + registro.slice(-1500)); process.exitCode = 1; }).finally(() => { try { process.kill(-w.pid); } catch {} google.close(); setTimeout(() => process.exit(), 500); });
