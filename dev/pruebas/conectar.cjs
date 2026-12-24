// Prueba de conectar una cuenta de punta a punta, con Lichess y Chess.com de mentira.
//   node dev/pruebas/conectar.cjs     (necesita `npm ci` y Playwright con Chromium; FOTOS=carpeta guarda capturas)
const assert = require('node:assert/strict'), crypto = require('node:crypto'), { spawn } = require('node:child_process'), path = require('node:path');
const { chromium } = require('playwright');
const S = 'http://localhost:8788', FOTOS = process.env.FOTOS;
const w = spawn('npx', ['wrangler', 'dev', '--port', '8788', '--local-protocol', 'http'], { cwd: path.resolve(__dirname, '../..'), detached: true, stdio: 'ignore' });
const dos = n => String(n).padStart(2, '0');
const pgn = (yo, i, sitio) => {
  const d = new Date(Date.UTC(2026, 10 - (i % 14), 3 + (i % 20)));
  return `[Event "Rated"]\n[Site "${sitio === 'L' ? 'https://lichess.org/' + yo.slice(-4) + String(1000 + i) : 'Chess.com'}"]\n${sitio === 'L' ? '' : `[Link "https://www.chess.com/game/live/${1000000 + i}"]\n`}[White "${i % 2 ? yo : 'rival'}"]\n[Black "${i % 2 ? 'rival' : yo}"]\n[Result "${['1-0', '0-1', '1-0', '1/2-1/2'][i % 4]}"]\n[UTCDate "${d.getUTCFullYear()}.${dos(d.getUTCMonth() + 1)}.${dos(d.getUTCDate())}"]\n[UTCTime "12:00:00"]\n[WhiteElo "1500"]\n[BlackElo "1500"]\n[TimeControl "600+0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O O-O 1-0`;
};

(async () => {
  for (let i = 0; !(await fetch(S).then(r => r.ok).catch(() => false)); i++) {
    if (i > 60) throw Error('wrangler no arrancó');
    await new Promise(r => setTimeout(r, 1000));
  }
  const nav = await chromium.launch();
  async function recorrido(nombre, opciones) {
    const c = await nav.newContext({ locale: 'es-AR', ...opciones }), p = await c.newPage();
    let quien = 'Ana_uno', ida = null, anulado = 0, acepta = true, n = 0;
    p.on('pageerror', e => { console.log('error en la página:', e.message); process.exitCode = 1; });
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    await c.route(/^https:\/\/lichess\.org\//, async r => {
      const q = r.request(), u = new URL(q.url());
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      if (u.pathname === '/oauth') {
        ida = Object.fromEntries(u.searchParams);
        return r.fulfill({ status: 302, headers: { Location: ida.redirect_uri + (acepta ? '?code=x&state=' : '?error=access_denied&state=') + ida.state } });
      }
      if (u.pathname === '/api/token' && q.method() === 'POST') {
        const b = new URLSearchParams(q.postData());
        assert.equal(crypto.createHash('sha256').update(b.get('code_verifier')).digest('base64url'), ida.code_challenge);
        return r.fulfill({ headers: cors, json: { access_token: 'lio_x' } });
      }
      if (u.pathname === '/api/token') return anulado++, r.fulfill({ status: 204, headers: cors });
      if (u.pathname === '/api/account') return assert.equal(q.headers().authorization, 'Bearer lio_x'), r.fulfill({ headers: cors, json: { username: quien, createdAt: 1.6e12, perfs: { rapid: { games: 9, rating: 1459 }, blitz: { games: 0, rating: 1500 } } } });
      if (u.pathname.startsWith('/api/games/user/')) return r.fulfill({ headers: cors, body: Array.from({ length: 60 }, (_, i) => pgn(quien, i, 'L')).join('\n\n\n') });
      return r.fulfill({ status: 404, headers: cors });
    });
    await c.route(/^https:\/\/api\.chess\.com\//, r => {
      const u = r.request().url();
      if (/noexiste/.test(u)) return r.fulfill({ status: 404, headers: cors, json: {} });
      if (/archives$/.test(u)) return r.fulfill({ headers: cors, json: { archives: ['https://api.chess.com/pub/player/ana/games/2026/11'] } });
      if (/2026\/11$/.test(u)) return r.fulfill({ headers: cors, json: { games: [1, 2, 3].map(i => ({ rules: 'chess', pgn: pgn('ana_dos', i, 'C') })) } });
      if (/stats$/.test(u)) return r.fulfill({ headers: cors, json: { chess_rapid: { last: { rating: 1060 } } } });
      return r.fulfill({ headers: cors, json: { username: 'ana_dos', joined: 1.5e9 } });
    });
    const foto = async k => {
      const m = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(m <= 0, `${nombre}: ${k} se sale ${m} px`);
      if (FOTOS) await p.waitForTimeout(400), await p.screenshot({ path: `${FOTOS}/${nombre}-${n++}-${k}.png` });
    };
    const cuentas = () => p.evaluate(() => fetch('/api/db/cuentas').then(r => r.json()).then(x => x['cuentas/main']?.d));
    const dato = ns => p.evaluate(ns => fetch('/api/db/' + ns).then(r => r.json()).then(x => Object.keys(x).length), ns);
    const h1 = t => p.waitForFunction(t => document.querySelector('#conecta h1')?.textContent === t, t);

    // La portada invita una vez, sin formulario.
    await p.goto(S + '/'); await p.waitForSelector('.ptraer:not([hidden])');
    assert.equal(await p.locator('main input').count(), 0);
    await p.locator('.ptraer').scrollIntoViewIfNeeded(); await foto('portada');
    await p.click('.ptraer .lk'); await p.waitForSelector('[data-sitio]'); await foto('elegir');

    // Lichess: si no acepta, no pasa nada; si acepta, se ve quién es y llegan las partidas.
    acepta = false; await p.click('[data-sitio=Lichess]'); await p.waitForFunction(() => /no se autorizó/.test(document.querySelector('#conecta [role=status]')?.textContent));
    assert.equal(await cuentas(), undefined);
    acepta = true; await p.click('[data-sitio=Lichess]'); await h1('Confirmar cuenta'); await foto('sos-vos');
    assert.equal(new URL(p.url()).search, '');
    assert.equal(anulado, 1);
    await p.click('[data-si]'); await p.waitForSelector('#listo:not([hidden])'); await foto('llegaron');
    assert.equal(await dato('inbox'), 60);
    assert.deepEqual((await cuentas()).lista, [{ sitio: 'Lichess', usuario: 'Ana_uno' }]);

    // Chess.com: con el usuario.
    await p.click('[data-sitio="Chess.com"]'); await p.fill('#usuario', 'noexiste'); await p.keyboard.press('Enter');
    await p.waitForFunction(() => /No existe/.test(document.querySelector('#conecta [role=status]').textContent)); await foto('usuario');
    await p.fill('#usuario', 'ana_dos'); await p.keyboard.press('Enter'); await h1('Confirmar cuenta');
    await p.click('[data-si]'); await p.waitForSelector('#listo:not([hidden])');
    assert.equal(await dato('inbox'), 63);

    // Ya conectada: ni la portada ni Inicio la vuelven a pedir.
    await p.goto(S + '/'); await p.waitForSelector('#ultimas .cab a'); await p.keyboard.press('Escape');
    assert.equal(await p.locator('main a[href="/connect/"]:visible').count(), 0); await foto('inicio');
    await p.goto('about:blank'); await p.goto(S + '/#portada'); await p.waitForSelector('#portada h1'); await p.waitForTimeout(500);
    assert.equal(await p.locator('.ptraer:visible').count(), 0);

    // Perfil: sin campos para escribir. Desconectar conserva o borra.
    await p.goto(S + '/profile/'); await p.waitForSelector('[data-abre]'); await p.keyboard.press('Escape');
    assert.equal(await p.locator('#misCuentas input').count(), 0);
    await p.waitForTimeout(800);
    await p.click('[data-abre="0"]'); await p.waitForSelector('.admin'); await p.locator('.admin').scrollIntoViewIfNeeded(); await foto('perfil');
    await p.click('[data-deja]'); await p.waitForFunction(() => /se conservaron/.test(document.querySelector('#cuentas [role=status]').textContent));
    assert.equal(await dato('inbox'), 63);

    // El primer cambio se puede; el segundo espera 30 días; volver a la de antes se puede siempre.
    const lichess = async u => { quien = u; await p.goto(S + '/connect/'); await p.click('[data-sitio=Lichess]'); };
    await lichess('Ana_tres'); await h1('Confirmar cuenta'); await p.click('[data-si]'); await p.waitForSelector('#listo:not([hidden])');
    await p.goto(S + '/profile/'); await p.waitForSelector('[data-abre="1"]'); await p.waitForTimeout(800); await p.click('[data-abre="1"]'); await p.click('[data-deja]');
    await p.waitForFunction(() => /se conservaron/.test(document.querySelector('#cuentas [role=status]').textContent));
    await lichess('Ana_cuatro'); await h1('Cambio no disponible'); await foto('espera');
    await lichess('Ana_tres'); await h1('Confirmar cuenta'); await p.click('[data-si]'); await p.waitForSelector('#listo:not([hidden])');

    // Borrar pide dos toques y se lleva solo las de esa cuenta.
    await p.goto(S + '/profile/'); await p.waitForSelector('[data-abre="0"]'); await p.waitForTimeout(800); await p.click('[data-abre="0"]');
    const habia = await dato('inbox');
    await p.click('[data-borra]'); assert.equal(await dato('inbox'), habia);
    await p.click('[data-borra]'); await p.waitForFunction(() => /se eliminaron/.test(document.querySelector('#cuentas [role=status]').textContent));
    assert.equal(await dato('inbox'), habia - 3);
    assert.deepEqual(Object.keys((await cuentas()).borradas), ['Chess.com/ana_dos']);
    assert.deepEqual((await cuentas()).lista.map(x => x.usuario), ['Ana_tres']);
    await c.close();
    console.log('OK: ' + nombre);
  }
  await Promise.all([recorrido('compu', { viewport: { width: 1366, height: 820 } }), recorrido('celular', { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true })]);
  // En inglés no queda nada en español.
  const c = await nav.newContext({ locale: 'en-US' }), p = await c.newPage();
  await p.goto(S + '/connect/'); await p.waitForSelector('[data-sitio]');
  assert.match(await p.textContent('#conecta'), /Connect account.*Sign in to Lichess.*Enter username.*Cancel/s);
  console.log('OK: inglés');
  await nav.close();
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => { try { process.kill(-w.pid); } catch {} setTimeout(() => process.exit(), 500); });
