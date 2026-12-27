// Usa cada herramienta como una persona, de principio a fin, en español e inglés, en compu y celular.
//   node dev/pruebas/flujos.cjs                 (necesita `npm ci` y Playwright con Chromium)
//   SOLO=maia,puzzles node dev/pruebas/flujos.cjs      algunos
//   VARIANTE=en-celular node dev/pruebas/flujos.cjs    una combinación
//   REPETIR=10                                          cada uno varias veces, para ver si alguno falla de vez en cuando
//   FOTOS=carpeta                                       captura al final de cada uno (y siempre de los que fallan)
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { Chess } = require('../../app/shared/chess.js');
const { partida, partidas } = require('./partidas-prueba.cjs'), { NAVEGADOR, abrirNav, conServidor, mirar, sembrar, seCerro, avisarCierre, textosMal } = require('./comun.cjs');
let S = '';
const { SOLO, VARIANTE, FOTOS } = process.env, FALLAS = FOTOS || path.join(require('node:os').tmpdir(), 'flujos-fallas');
fs.mkdirSync(FALLAS, { recursive: true });

/* ---------- el tablero, igual para todas las herramientas ---------- */
// Lee las piezas que se ven: {tablero: {e2: 'wp'}, blancas: si las blancas están abajo}.
const leer = p =>
  p.evaluate(() => {
    const b = [...document.querySelectorAll('.board,#board')].find(e => e.getClientRects().length && e.querySelector('[data-s]')), t = {}, L = [...b.querySelectorAll('[data-s]')];
    const nombre = s => (/^\d+$/.test(s) ? 'abcdefgh'[s % 8] + ((s >> 3) + 1) : s);
    for (const c of L) {
      const m = /(?:^|\s)([wb])([pnbrqk])(?:\s|$)/.exec([c.dataset.piece || '', ...[...c.querySelectorAll('*')].map(x => x.getAttribute('class') || '')].join(' ')), a = c.getAttribute('aria-label') || '';
      if (m) t[nombre(c.dataset.s)] = m[1] + m[2];
      else {
        const k = /(rey|king)|(dama|queen)|(torre|rook)|(alfil|bishop)|(caballo|knight)|(pe[oó]n|pawn)/i.exec(a), w = /blanc|white/i.test(a);
        if (k) t[nombre(c.dataset.s)] = (w ? 'w' : 'b') + 'kqrbnp'[k.slice(1).findIndex(Boolean)];
      }
    }
    return { t, blancas: nombre(L.at(-1).dataset.s) === 'h1' };
  });
const firma = x => JSON.stringify(Object.entries(x.t).sort());
function fenDe({ t, blancas }, turno) {
  let f = '';
  for (let r = 8; r; r--) {
    let n = 0;
    for (const c of 'abcdefgh') {
      const q = t[c + r];
      if (!q) { n++; continue; }
      f += (n || '') + (q[0] === 'w' ? q[1].toUpperCase() : q[1]);
      n = 0;
    }
    f += (n || '') + (r > 1 ? '/' : '');
  }
  return `${f} ${turno || (blancas ? 'w' : 'b')} - - 0 1`;
}
const casilla = (p, s) => p.locator(`.board [data-s="${s}"], #board [data-s="${s}"], .board [data-s="${'abcdefgh'.indexOf(s[0]) + 8 * (s[1] - 1)}"], #board [data-s="${'abcdefgh'.indexOf(s[0]) + 8 * (s[1] - 1)}"]`).filter({ visible: true }).first();
async function tocar(p, s) {
  const e = casilla(p, s);
  await e.scrollIntoViewIfNeeded();
  const r = await e.boundingBox();
  // Con el mouse de verdad: si algo tapa el tablero, la jugada no sale y la prueba lo nota.
  if (p.movil) await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  else await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
}
async function mover(p, u) {
  await tocar(p, u.slice(0, 2));
  await p.waitForTimeout(60);
  await tocar(p, u.slice(2, 4));
}
const hasta = async (p, f, que, ms = 20000) => {
  const fin = Date.now() + ms;
  for (;;) {
    const r = await f().catch(() => false);
    if (r) return r;
    if (Date.now() > fin) throw Error('no pasó: ' + que);
    await p.waitForTimeout(100);
  }
};
// Mientras el perfil carga, lo de arriba crece y empuja este desplegable: si se corre entre apretar y soltar, el clic se pierde.
async function abrirCopia(p) {
  let antes = null, veces = 0;
  await hasta(p, async () => {
    const y = await p.evaluate(() => (document.getElementById('espera') ? null : document.getElementById('copia').getBoundingClientRect().top + scrollY));
    veces = y !== null && y === antes ? veces + 1 : 0;
    antes = y;
    return veces >= 5;
  }, 'el perfil no termina de cargar', 60000);
  await p.locator('#copia summary').click();
  await hasta(p, () => p.locator('#exp').isVisible(), 'no se abre la copia de datos', 3000);
}
// Espera a que la herramienta deje mover y el tablero esté quieto. Nada de pausas fijas: con la máquina ocupada no alcanzan.
const listo = p =>
  hasta(p, async () => {
    // Donde hay botón de pista, la herramienta lo habilita justo cuando te toca mover.
    const deja = () => p.evaluate(() => { const h = document.querySelector('#hint'); return !h || !h.disabled; });
    if (!(await deja())) return false;
    const antes = firma(await leer(p));
    await p.waitForTimeout(400);
    return (await deja()) && firma(await leer(p)) === antes;
  }, 'no deja mover', 60000);
// Una jugada legal cualquiera del que está abajo; capturas primero, y nunca una que deje la dama colgada a la vista.
async function jugarAlgo(p) {
  const x = await leer(p), c = new Chess(fenDe(x)), L = c.moves({ verbose: true }).filter(m => !m.promotion);
  assert.ok(L.length, 'no hay jugadas legales en ' + fenDe(x));
  const v = { p: 1, n: 3, b: 3, r: 5, q: 9 }, valor = m => {
    c.move(m);
    const r = c.moves({ verbose: true }).filter(z => z.captured).reduce((a, z) => Math.max(a, v[z.captured] || 0), 0), pierde = c.moves().some(z => z.endsWith('#')), mate = c.in_checkmate(), tablas = c.in_draw();
    c.undo();
    return (mate ? 100 : tablas ? -50 : pierde ? -200 : 0) + (v[m.captured] || 0) - r;
  };
  const m = L.map(m => [valor(m), m]).sort((a, b) => b[0] - a[0])[0][1];
  await mover(p, m.from + m.to);
  return { u: m.from + m.to, antes: firma(x) };
}
// Tu jugada y la respuesta: el tablero cambia por la tuya y después otra vez.
async function idaYVuelta(p, u, ms = 60000) {
  const x = await leer(p), antes = firma(x);
  if (u) await mover(p, u);
  else ({ u } = await jugarAlgo(p));
  const color = x.t[u.slice(0, 2)]?.[0];
  assert.ok(color, 'no hay pieza en ' + u);
  await hasta(p, async () => { const y = await leer(p); return firma(y) !== antes && y.t[u.slice(2, 4)]?.[0] === color; }, 'la jugada ' + u + ' no se hizo', 4000);
  const rivales = y => JSON.stringify(Object.entries(y.t).filter(([s, q]) => q[0] !== color && s !== u.slice(2, 4)).sort()), r0 = rivales(x);
  await hasta(p, async () => rivales(await leer(p)) !== r0, 'el rival no contestó a ' + u, ms);
  await p.waitForTimeout(350);
}
const texto = p => p.evaluate(() => document.body.innerText);
const boton = (p, re) => p.getByRole('button', { name: re }).filter({ visible: true }).first();

/* ---------- los flujos ---------- */
const FLUJOS = {
  // De la portada a una partida terminada, su análisis y la lista de partidas.
  async maia(p, r) {
    await p.goto(S + '/');
    await p.locator('#portada a, #portada button').filter({ hasText: /Jugar con Maia|Play Maia/ }).first().click();
    await hasta(p, async () => !/^\/$/.test(new URL(p.url()).pathname), 'el botón de la portada no lleva a ningún lado');
    if (r.movil && !/warmup/.test(p.url())) await p.locator('a.bt').first().click();
    const emp = p.locator('#start');
    if (await emp.isVisible().catch(() => false)) await emp.click();
    await p.waitForSelector('#play:not([hidden])', { timeout: 90000 });
    await p.waitForTimeout(500);
    if (!(await leer(p)).blancas) throw Error('eligió blancas y juega con negras');
    await idaYVuelta(p, 'e2e4', 90000);
    await idaYVuelta(p, 'g1f3');
    for (let i = 0; i < 4 && !(await p.locator('#play.ended').count()); i++) await idaYVuelta(p);
    // Salir a mitad de partida no la pierde.
    if (await p.locator('#play.ended').count()) throw Error('la partida terminó sola antes de la jugada 8: ' + (await p.locator('#status').innerText()));
    const antes = firma(await leer(p));
    await p.goto(S + '/secciones/#jugar');
    await p.locator(r.movil ? 'a[href*="seguir=1"]' : 'a.bt').filter({ visible: true }).first().click();
    await hasta(p, async () => (await p.locator('#resumeGame').isVisible().catch(() => false)) || (await p.locator('#play:not([hidden])').count()), 'no ofrece seguir la partida', 60000);
    if (await p.locator('#resumeGame').isVisible()) await p.locator('#resumeGame').click();
    await p.waitForSelector('#play:not([hidden])', { timeout: 60000 });
    await hasta(p, async () => firma(await leer(p)) === antes, 'al volver no sigue la misma posición', 8000);
    await idaYVuelta(p);
    await p.locator('#end').click();
    await p.locator('#confirm').click();
    await p.waitForSelector('#toReview:not([hidden])');
    // Compartirla: el enlace trae la misma posición final, y se puede recorrer.
    const final = Object.keys((await leer(p)).t).sort().join();
    await p.locator('#compartir').click();
    await hasta(p, () => p.locator('dialog[open] img').evaluate(i => i.complete && i.naturalWidth === 1200), 'no carga la vista previa de la partida');
    const enlace = await p.locator('dialog[open] input').inputValue();
    await p.locator('dialog[open] [data-c=cerrar]').click();
    assert.match(await (await fetch(enlace)).text(), r.en ? /og:title" content="Loss against Maia/ : /og:title" content="Derrota contra Maia/);
    const revisar = await p.locator('#toReview').getAttribute('href');
    await p.goto(enlace);
    await hasta(p, async () => (await p.evaluate(() => [...document.querySelectorAll('#tablero .pz')].length)) === final.split(',').length, 'la partida compartida no termina igual');
    await p.locator('#antes').click();
    assert.equal(await p.locator('#despues').isEnabled(), true, 'no retrocede');
    await p.locator('#reproducir').click();
    await hasta(p, async () => /(Reproducir|Play)/.test(await p.locator('#reproducir').innerText()) && (await p.locator('#despues').isDisabled()), 'no reproduce hasta el final');
    await p.revisar('partida compartida');
    await p.goto(new URL(revisar, S).href);
    await p.waitForURL(/review/);
    await hasta(p, async () => /(Precisión|Accuracy)/.test(await texto(p)) || (await p.locator('#start').isVisible().catch(() => false)), 'el análisis no termina', 100000);
    await p.goto(S + '/secciones/#partidas');
    await hasta(p, () => p.locator('#lp a.r').count(), 'la partida no aparece en Partidas');
  },
  async negras(p) {
    await p.goto(S + '/tools/warmup/?time=0&side=b&nueva=1');
    await p.waitForSelector('#play:not([hidden])', { timeout: 90000 }); // con color y reloj en la dirección arranca sola
    await hasta(p, async () => { const x = await leer(p); return !x.blancas && Object.keys(x.t).some(s => /[345]/.test(s[1])); }, 'Maia no empieza con blancas', 90000);
    await p.waitForTimeout(400);
    await idaYVuelta(p);
    await idaYVuelta(p);
  },
  async clean20(p) {
    await p.goto(S + '/tools/clean20/');
    await hasta(p, async () => (await leer(p)).t.e2 === 'wp', 'no carga el tablero', 60000);
    await listo(p);
    await idaYVuelta(p, 'e2e4', 90000);
    const antes = await texto(p);
    await p.locator('#hint').click();
    await hasta(p, async () => (await texto(p)) !== antes, 'la pista no dice nada');
    await p.locator('#restart').click();
    await hasta(p, async () => (await leer(p)).t.e2 === 'wp', 'reiniciar no vuelve al comienzo');
  },
  async resistir(p) {
    await p.goto(S + '/tools/defend/');
    await hasta(p, async () => Object.keys((await leer(p)).t).length > 2, 'no carga la posición');
    await hasta(p, () => p.evaluate(() => window.__df().maiaState === 'ready'), 'Maia no carga', 150000);
    await listo(p);
    const antes = firma(await leer(p));
    const { u } = await jugarAlgo(p);
    await hasta(p, async () => firma(await leer(p)) !== antes || (await p.locator('#playon').isVisible()), 'la jugada ' + u + ' no se hizo', 30000);
    await hasta(p, async () => (await p.locator('#playon').isVisible()) || (await p.locator('#retry').isVisible()) || Object.values((await leer(p)).t).length > 0 && /(Te toca|Tu turno|Your turn)/i.test(await texto(p)), 'el rival no contesta', 90000);
    await p.locator('#new:visible, #next2:visible').first().click();
    await hasta(p, async () => firma(await leer(p)) !== antes, 'otra posición no cambia nada');
  },
  // Al coronar se abre la elección de pieza y queda abierta: en el celular, el mismo toque la cerraba.
  async coronar(p, r) {
    await p.goto(S + '/tools/puzzles/');
    await hasta(p, () => p.evaluate(() => typeof cur === 'object' && !!cur?.moves), 'no carga el puzzle');
    await p.evaluate(() => load(['prueba', 'k7/4P3/8/8/8/8/8/K7 b - - 0 1', 'a8b7 e7e8q', 1500, [], -1]));
    await hasta(p, () => p.evaluate(() => canMove()), 'no deja mover');
    await mover(p, 'e7e8');
    await p.waitForTimeout(400);
    await p.locator('.promotionPiece.wq').click({ timeout: 4000 });
    await hasta(p, () => p.evaluate(() => state === 'done'), 'no corona');
    await p.goto(S + (r.movil ? '/secciones/#jugar' : '/tools/warmup/?nueva=1'));
    if (r.movil) await p.locator('a.bt').filter({ visible: true }).first().click(), await p.waitForLoadState();
    if (await p.locator('#start').isVisible().catch(() => false)) await p.locator('#start').click();
    await p.waitForSelector('#play:not([hidden])', { timeout: 90000 });
    await idaYVuelta(p, 'e2e4', 90000);
    await p.evaluate(() => { game.load('8/4P2k/8/8/8/8/8/K7 w - - 0 1'); draw(); });
    await mover(p, 'e7e8');
    await p.waitForTimeout(400);
    await p.locator('[data-piece="r"]').click({ timeout: 4000 });
    await hasta(p, async () => (await leer(p)).t.e8 === 'wr', 'no corona contra Maia');
  },
  async puzzles(p, r) {
    await p.goto(S + '/tools/puzzles/');
    for (let i = 0; i < 3; i++) {
      await hasta(p, () => p.evaluate(() => typeof cur === 'object' && !!cur?.moves), 'no carga el puzzle');
      for (let k = 0; k < 12; k++) {
        const x = await hasta(p, () => p.evaluate(() => (step >= cur.moves.length ? { fin: 1 } : canMove() ? { u: cur.moves[step], s: step } : null)), 'no deja mover', 10000);
        if (x.fin) break;
        await mover(p, x.u);
        if (x.u[4]) await p.locator('.promotionPiece[class$="' + x.u[4] + '"]').click();
        await hasta(p, () => p.evaluate(s => step > s, x.s), 'no acepta la jugada correcta ' + x.u, 4000);
      }
      const id = await p.evaluate(() => cur.id);
      await p.locator('#bNext').click();
      await hasta(p, () => p.evaluate(id => cur.id !== id, id), 'Siguiente no trae otro puzzle');
    }
    assert.match(await texto(p), r.en ? /3\s*Today/i : /3\s*Hoy/i, 'no cuenta los tres resueltos');
    await p.locator('#mStreak').click();
    await hasta(p, () => p.evaluate(() => canMove()), 'Racha no arranca');
    await mover(p, await p.evaluate(() => cur.moves[step].slice(0, 4)));
    await p.locator('#mNormal').click();
    await hasta(p, () => p.evaluate(() => canMove()), 'no vuelve a Práctica');
    await p.locator('#bShow').click();
    await hasta(p, () => p.evaluate(() => state === 'done'), 'Ver solución no la muestra');
  },
  async finales(p) {
    await p.goto(S + '/tools/endgames/');
    await hasta(p, async () => Object.keys((await leer(p)).t).length > 2, 'no carga');
    await listo(p);
    const inicio = firma(await leer(p));
    await idaYVuelta(p, null, 30000);
    await p.locator('#undo').click();
    await hasta(p, async () => firma(await leer(p)) === inicio, 'Deshacer no vuelve a la posición anterior');
    await p.locator('#hint').click();
    await hasta(p, () => p.locator('.sq.hint').count(), 'la pista no marca nada');
    const n = await p.locator('#endChoice option').count();
    for (let i = 0; i < n; i++) {
      await p.locator('#endChoice').selectOption({ index: i });
      await hasta(p, async () => Object.keys((await leer(p)).t).length > 2, 'no carga el final ' + i);
      await p.waitForTimeout(400);
      assert.doesNotMatch(await texto(p), /undefined|NaN/, 'texto roto en el final ' + i);
    }
  },
  // El circuito entero, contestando lo que sea: tiene que llegar al resultado.
  async amenazas(p) {
    await p.goto(S + '/tools/vision/');
    await p.locator('#wB').click();
    for (let i = 0; i < 60; i++) {
      await p.waitForTimeout(150);
      if (await p.locator('#wB').isVisible().catch(() => false)) return p.revisar('el resultado');
      for (const s of ['#nextB', '#goB', '#doneB', '#yesB', '#work [data-k]']) {
        const b = p.locator(s + ':visible:enabled').first();
        if (!(await b.count())) continue;
        await b.click({ timeout: 3000 }).catch(() => {}); // puede desaparecer justo: lo que importa es llegar al resultado
        break;
      }
    }
    throw Error('la práctica breve no llega al resultado: ' + (await p.locator('#work').innerText()).slice(0, 80));
  },
  async repertorio(p) {
    await p.goto(S + '/tools/openings/');
    await p.locator('#bNext').click(); // practicar línea
    await p.waitForTimeout(500);
    for (let i = 0; i < 40 && !(await leer(p)).blancas; i++) await p.locator('#bNext').click(), await p.waitForTimeout(500);
    await listo(p);
    await idaYVuelta(p, 'e2e4');
    await p.locator('#bHint').click();
    await p.goto('about:blank');
    await p.goto(S + '/tools/openings/#sim');
    await hasta(p, async () => Object.keys((await leer(p)).t).length === 32, 'no carga la partida desde el repertorio');
    // El color sale por sorteo.
    for (let i = 0; i < 40 && !(await leer(p)).blancas; i++) await p.locator('#bNext').click(), await p.waitForTimeout(500);
    await listo(p);
    await idaYVuelta(p, 'e2e4', 30000);
  },
  async examen(p) {
    await p.goto(S + '/secciones/#ap-examen');
    await p.locator('[data-k=exya]').click();
    await p.waitForTimeout(800);
    const punto = async s => { const r = await p.locator('#tab').boundingBox(); const x = r.x + (('abcdefgh'.indexOf(s[0]) + 0.5) * r.width) / 8, y = r.y + ((8.5 - s[1]) * r.width) / 8; p.movil ? await p.touchscreen.tap(x, y) : await p.mouse.click(x, y); };
    await p.locator('#tab').scrollIntoViewIfNeeded();
    const antes = await p.locator('#tab').innerHTML();
    await punto('e2'); await punto('e4');
    await hasta(p, async () => (await p.locator('#tab').innerHTML()) !== antes && /1\.\s*e4/.test(await texto(p)), 'el examen no toma 1. e4');
    await p.waitForTimeout(1200);
    await p.locator('[data-k=exdejo]').click();
    await p.waitForTimeout(500);
    assert.ok(await p.locator('[data-k=exya], [data-k=exotra]').filter({ visible: true }).count(), 'después del examen no hay cómo seguir');
  },
  // Inicio: una posición con la respuesta a la vista y las quince de Práctica mixta.
  async inicio(p, r) {
    await p.evaluate(() => localStorage.setItem('cj-dentro', 1));
    await p.goto(S + '/');
    await p.locator('#solution').click();
    await hasta(p, () => p.locator('#again').isVisible(), 'Ver respuesta no muestra la respuesta');
    await p.locator('#again').click();
    await p.waitForTimeout(500);
    const antes = firma(await leer(p));
    await jugarAlgo(p);
    await hasta(p, async () => firma(await leer(p)) !== antes, 'no deja jugar');
    await hasta(p, async () => !(await p.locator('#mistakeGrade').isVisible()) || !/(Analizando|Analyzing)/i.test(await p.locator('#mistakeGrade').innerText()), 'no termina de evaluar', 40000);
    assert.doesNotMatch(await p.locator('#scene').innerText(), /Sin evaluación|No evaluation/, 'el motor no contestó');
    // Ver respuesta cuando la respuesta es coronar.
    await p.route('**/inicio/posiciones.json*', async x => {
      const una = ['7k/4P3/8/8/8/8/8/K7 w - - 0 1', ['e7e8q'], null, 'prueba', 1, 'g8h8', 'e8', '', 'w', 0];
      await x.fulfill({ json: { ...(await (await x.fetch()).json()), rapidas: [[una], [], []] } });
    });
    await p.goto('about:blank');
    await p.goto(S + '/');
    await hasta(p, async () => (await leer(p)).t.e7 === 'wp', 'no carga la posición de coronar');
    await p.locator('#solution').click();
    await hasta(p, async () => (await leer(p)).t.e8 === 'wq', 'Ver respuesta no corona');
    await p.unroute('**/inicio/posiciones.json*');
    await p.goto('about:blank');
    await p.goto(S + '/#sesion');
    for (let i = 0; i < 40; i++) {
      await p.waitForSelector('#lesson:not([hidden])');
      if (/(Sesión completa|Session complete)/.test(await p.locator('#counter').innerText())) break;
      await p.locator('#show').click();
      await p.locator('#next').click();
    }
    assert.match(await p.locator('#counter').innerText(), /Sesión completa|Session complete/);
    await p.locator('#next').click();
    await hasta(p, () => p.locator('#home').isVisible(), 'al terminar no vuelve a Inicio');
  },
  // Con partidas: analizar una, revisar sus errores y practicarlos.
  // Compartir un error propio desde los tres lugares, y resolverlo como alguien que recibe el enlace.
  async compartir(p, r) {
    // 1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#, con negras: el error es 3... Nf6.
    const s = 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#'.split(' '), c = new Chess(), u = s.map(x => { const m = c.move(x); return m.from + m.to; });
    const pos = [30, 30, -20, 10, 0, 20, 9999, 10000].map((e, i) => ({ e, b: i === 5 ? 'g7g6' : u[i] || null, pv: i === 5 ? ['g6', 'Qf3'] : s.slice(i, i + 1), m: i === 5 ? [{ u: 'g7g6', cp: 20 }, { u: 'd8e7', cp: 40 }] : [] }));
    await p.evaluate(g => fetch('/api/db/analysis?p=games/' + g.id, { method: 'PUT', body: JSON.stringify({ d: g, t: Date.now() }) }), { id: 'compartida', me: 'b', s, u, pos, t: Date.now(), opp: 'Rival_secreto', res: 'loss', label: 'Prueba', op: 'Prueba', pgn: c.pgn(), nBlun: 1, accuracy: 50 });
    await p.evaluate(() => localStorage.setItem('cj-dentro', 1));
    const enlaces = [];
    const compartir = async boton => {
      await p.locator(boton).click();
      await p.locator('dialog[open] img').waitFor();
      await hasta(p, () => p.locator('dialog[open] img').evaluate(i => i.complete && i.naturalWidth === 1200), 'no carga la vista previa');
      await p.revisar('ventana de Compartir');
      enlaces.push(await p.locator('dialog[open] input').inputValue());
      await p.locator('dialog[open] [data-c=cerrar]').click();
    };
    await p.goto(S + '/tools/blunder/');
    await compartir('#bShare');
    await p.goto(S + '/tools/review/#game-compartida');
    await p.locator('#start').click();
    await p.locator('#go').click();
    await compartir('#share');
    // En Inicio, solo si la posición es propia.
    let propia = false;
    const [fen, ultima] = [new Chess(), u[4]];
    s.slice(0, 5).forEach(x => fen.move(x));
    await p.route('**/inicio/posiciones.json*', async x => x.fulfill({ json: { ...(await (await x.fetch()).json()), rapidas: [[[fen.fen(), ['g7g6', 'd8e7'], propia ? 'Nf6' : null, '2026-12-01', 3, ultima, 'c4', '', 1, 0, true]], [], []] } }));
    await p.evaluate(() => fetch('/api/db/analysis?p=games/compartida', { method: 'DELETE' }));
    await p.goto(S + '/');
    await p.locator('#solution').waitFor();
    assert.equal(await p.locator('#compartir').isVisible(), false, 'ofrece compartir un puzzle de Lichess');
    propia = true;
    await p.reload();
    await compartir('#compartir');
    await p.unroute('**/inicio/posiciones.json*');
    assert.equal(new Set(enlaces).size, 1, 'los tres enlaces tendrían que ser iguales: ' + enlaces.join(' '));
    // La vista previa de los chats, en el idioma de quien compartió.
    const html = await (await fetch(enlaces[0])).text();
    assert.match(html, r.en ? /og:title" content="Black to move/ : /og:title" content="Juegan negras/);
    assert.doesNotMatch(html, /Rival_secreto/);
    // Quien lo recibe: primero la jugada de la partida, después la correcta.
    await p.goto(enlaces[0]);
    const T = p.locator('#tablero'), estado = () => p.locator('#estado').innerText();
    const jugar = async x => {
      for (const q of [x.slice(0, 2), x.slice(2)]) {
        const b = await T.boundingBox(), l = b.width / 8, [cx, cy] = [b.x + (7 - 'abcdefgh'.indexOf(q[0]) + 0.5) * l, b.y + (q[1] - 0.5) * l];
        if (p.movil) await p.touchscreen.tap(cx, cy);
        else await p.mouse.click(cx, cy);
        await p.waitForTimeout(60);
      }
    };
    await p.locator('#pista').waitFor();
    assert.equal(await p.locator('#reintentar').isVisible(), false, 'Reintentar aparece antes de jugar');
    await p.locator('#pista').click();
    await jugar('g8f6');
    await hasta(p, async () => /^(Incorrecto|Incorrect) · Nf6/.test(await estado()), 'no marca el error', 30000);
    assert.match(await p.locator('#detalle').innerText(), /Qxf7#/);
    await p.revisar('puzzle, error');
    await p.locator('#reintentar').click();
    await jugar('g7g6');
    await hasta(p, async () => /^(Correcto|Correct) · g6/.test(await estado()), 'no acepta la solución');
    await hasta(p, async () => (await p.locator('#regla').innerText()).length > 5, 'no explica el error', 30000);
    await p.locator('#final #conectar').waitFor();
    assert.equal(await p.locator('#invita').isVisible(), true, 'sin cuenta no invita a conectarla');
    assert.equal(await p.locator('#acciones').isVisible(), false, 'quedan los botones de antes');
    await compartir('#compartir');
    assert.equal(enlaces.at(-1), enlaces[0]);
    // Un enlace cortado lo dice y no rompe la página.
    await p.goto(enlaces[0].slice(0, -3));
    await hasta(p, async () => /(no válido|Invalid)/.test(await p.locator('#turno').innerText()), 'no avisa que el enlace está mal');
  },
  async analisis(p) {
    await p.goto(S + '/secciones/#partidas');
    await p.locator('#lp a.r').nth(2).click();
    await p.waitForURL(/review/);
    await p.waitForSelector('#v-flow:not([hidden])');
    await hasta(p, async () => /(Precisión|Accuracy)/.test(await texto(p)) || (await p.locator('#rOk').isVisible()), 'el análisis no termina', 100000);
    const tocados = [];
    for (let i = 0; i < 40 && !tocados.includes('save'); i++) {
      const b = p.locator('#rOk:enabled:visible, #rClean:visible, #start:visible, #go:visible, #save:visible').first();
      if (await b.count()) tocados.push(await b.getAttribute('id')), await b.click();
      await p.waitForTimeout(350);
    }
    assert.ok(tocados.includes('save'), 'el repaso de errores no llega a guardar ninguno: ' + tocados);
    assert.doesNotMatch(await texto(p), /undefined|NaN/);
    // Lo que se resuelve en Inicio cuenta en Corregir jugadas, una sola vez.
    await p.goto(S + '/');
    await p.locator('#solution').click();
    await p.waitForSelector('#again:not([hidden])');
    const hechas = () => p.evaluate(async () => {
      const lee = async ns => (await (await fetch('/api/db/' + ns)).json())['progress/main']?.d, b = await lee('blunder'), l = (b?.log || []).filter(x => x.why === 'inicio');
      return { inicio: (await lee('coachv2'))?.hechas?.length || 0, propia: !/Lichess/.test(document.querySelector('#sceneOrigin')?.textContent || ''), log: l.length, n: b?.pos[l[0]?.id]?.n };
    });
    await hasta(p, async () => (await hechas()).inicio === 1, 'Inicio no anota la posición');
    assert.ok((await hechas()).propia, 'Inicio no muestra primero tus errores');
    await p.goto(S + '/tools/blunder/');
    await hasta(p, () => p.locator('#bShow').isEnabled(), 'Corregir jugadas no tiene posiciones después de analizar');
    for (let i = 0; i < 2; i++) {
      await hasta(p, async () => (await hechas()).log === 1, 'Corregir jugadas no cuenta lo resuelto en Inicio');
      assert.deepEqual([(await hechas()).log, (await hechas()).n], [1, 1], 'lo de Inicio se cuenta más de una vez');
      await p.reload();
      await hasta(p, () => p.locator('#bShow').isEnabled(), 'Corregir jugadas no vuelve a abrir');
    }
    await p.locator('#bShow').click();
    await p.waitForSelector('#reveal:not([hidden])');
    // Y al revés: lo de Corregir jugadas cuenta en Inicio, una sola vez, y lo que vino de Inicio no vuelve.
    await hasta(p, () => p.evaluate(async () => (await (await fetch('/api/db/blunder')).json())['progress/main'].d.log.some(l => l.why === 'shown')), 'Corregir jugadas no guarda el intento');
    const [id, t] = await p.evaluate(async () => {
      const x = (await (await fetch('/api/db/blunder')).json())['progress/main'], t = Date.now() - 1000, id = x.d.log.find(l => l.why === 'shown').id;
      x.d.log.push({ id, t, ok: 1, why: 'ok', m: 'find' }, { id, t: t + 1, ok: 1, why: 'ok', m: 'safe' }, { id, t: t + 2, ok: 0, why: 'skipped', m: 'find' });
      await fetch('/api/db/blunder?p=progress/main', { method: 'PUT', body: JSON.stringify({ d: { ...x.d, updated: Date.now() }, t: Date.now() }) });
      return [id, t];
    });
    const enInicio = () => p.evaluate(async id => {
      const lee = async ns => (await (await fetch('/api/db/' + ns)).json())['progress/main']?.d, d = await lee('coachv2');
      const fen = (await journeyHistory.analyses()).flatMap(g => journeyHistory.positions(g, Chess)).find(x => x.id === id).fen;
      return { corregidas: d.corregidas || [], hechas: d.hechas.length, resuelta: d.solved[fen] || 0, intentos: d.attempts.filter(a => a.key === fen).length, repaso: !!d.cards[fen] };
    }, id);
    for (let i = 0; i < 2; i++) {
      await p.goto(S + (i ? '/?otra' : '/'));
      await p.waitForSelector('#solution:visible');
      await hasta(p, async () => (await enInicio()).corregidas.length === 2, 'Inicio no cuenta lo resuelto en Corregir jugadas');
      const x = await enInicio();
      assert.ok(x.corregidas.includes(t));
      assert.deepEqual({ ...x, corregidas: 0 }, { corregidas: 0, hechas: 1, resuelta: 1, intentos: 1, repaso: true }, 'Inicio cuenta mal lo de Corregir jugadas');
    }
    await p.goto(S + '/secciones/#est-resumen');
    await hasta(p, async () => /(rating)/i.test(await texto(p)), 'no hay resumen');
  },
  async pegarPgn(p) {
    await p.goto(S + '/tools/review/#pegar');
    await p.locator('textarea:visible').first().fill('esto no es una partida');
    await p.locator('#analyse').click();
    await hasta(p, async () => (await p.locator('#pasteMsg').innerText()).trim(), 'no avisa que el PGN está mal');
    await p.locator('textarea:visible').first().fill(partida('Ana_uno', 4));
    await p.locator('#analyse').click();
    await hasta(p, async () => (await p.locator('#v-flow').isVisible()) || (await p.locator('#dlg').isVisible()), 'no abre la partida pegada', 60000);
    if (await p.locator('#dlg').isVisible()) await p.locator('#dlgOk').click();
    await hasta(p, async () => /(Precisión|Accuracy)/.test(await texto(p)) || (await p.locator('#rOk').isVisible()), 'el análisis no termina', 100000);
  },
  async pausa(p) {
    await p.goto(S + '/tools/tilt-guard/');
    await p.locator('#mood button').nth(3).click();
    await p.locator('#energy button').nth(3).click();
    await p.locator('#rev button').nth(1).click();
    await p.locator('#ciSave').click();
    const partidas = () => p.locator('#games li').count();
    for (const [i, k] of ['l', 'l', 'w', 'd'].entries()) {
      await p.locator(`.wdl [data-r=${k}]`).click();
      await hasta(p, async () => (await partidas()) === i + 1, 'no anota la partida ' + (i + 1));
      if (i === 1) await hasta(p, async () => /Evitá más partidas|Avoid (more|further|playing)/i.test(await texto(p)), 'no avisa después de dos derrotas');
    }
    await p.locator('#undo').click();
    await hasta(p, async () => (await partidas()) === 3, 'Deshacer no saca la última partida');
    await p.locator('#done').click();
    await hasta(p, async () => /Día cerrado|Day closed/i.test(await texto(p)), 'Terminar por hoy no cierra el día');
  },
  // La primera vez aparece una línea que no tapa la página y se va al tocar; desde ahí o con el «?» se abre la guía, no se sale de la pantalla y se puede terminar.
  async guia(p, r) {
    await p.evaluate(() => { localStorage.setItem('cj-dentro', 1); ChessJourney.ajustes.set('guias', []); });
    await p.waitForTimeout(300);
    for (const u of ['/', '/secciones/#jugar', '/secciones/#partidas', '/secciones/#aperturas', '/secciones/#entrenar', '/secciones/#est-resumen', '/profile/', ...[...(r.movil ? [] : ['warmup']), 'clean20', 'defend', 'tilt-guard', 'review', 'openings', 'blunder', 'puzzles', 'vision', 'endgames'].map(t => `/tools/${t}/`)]) {
      await p.goto('about:blank');
      await p.goto(S + u);
      const nota = p.locator('dialog #nota'), linea = p.locator('#linea'), v = p.viewportSize();
      // Corregir jugadas sin posiciones no tiene tablero ni modos que explicar: ahí no hay línea.
      const vacio = p.locator('body.vacio');
      await linea.or(vacio).first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => { throw Error('la línea de la guía no aparece en ' + u); });
      if (await vacio.count()) {
        assert.equal(await linea.isVisible(), false, 'hay línea de guía sin nada que explicar en ' + u);
        await p.revisar('la página ' + u);
        continue;
      }
      assert.equal(await nota.isVisible(), false, 'la guía se abre sola en ' + u);
      const l = await linea.boundingBox();
      assert.ok(l.x >= 0 && l.x + l.width <= v.width + 1 && l.y + l.height <= v.height + 1 && l.height < 130, 'la línea de la guía no entra en ' + u);
      // Pegasus salta del logo a la línea, después a la guía, y al cerrarla vuelve al logo.
      const pegasus = (donde, falla) => p.locator(donde + ' svg').waitFor({ state: 'attached', timeout: 4000 }).catch(() => { throw Error(falla + ' en ' + u); });
      await pegasus('#linea .peg', 'Pegasus no llega a la línea de la guía');
      if (u === '/') {
        await p.locator('#quita').click();
        await linea.waitFor({ state: 'hidden' });
        await p.locator('#guia').click();
      } else await p.locator('#toda').click();
      await nota.waitFor({ state: 'visible' });
      assert.equal(await linea.isVisible(), false, 'queda la línea con la guía abierta en ' + u);
      await pegasus('#nota .peg', 'Pegasus no llega a la guía');
      for (let i = 0; i < 6 && (await nota.isVisible()); i++) {
        await p.waitForTimeout(450);
        const b = await nota.boundingBox();
        assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width + 1 && b.y + b.height <= v.height + 1, 'la guía se sale de la pantalla en ' + u);
        await p.locator('#sigue').click();
      }
      assert.ok(!(await nota.isVisible()), 'la guía no se cierra en ' + u);
      await pegasus('.marca #peg', 'Pegasus no vuelve al logo');
      await p.revisar('la página ' + u);
    }
  },
  // Ajustes, idioma, exportar e importar en otro navegador.
  async ajustes(p, r) {
    await p.goto(S + '/profile/');
    // El perfil crece mientras carga las partidas: un clic dado en ese momento cae en otro lado. Se espera a que quede quieto.
    await hasta(p, async () => { const a = await p.evaluate(() => document.body.scrollHeight); await p.waitForTimeout(300); return a === (await p.evaluate(() => document.body.scrollHeight)); }, 'el perfil no termina de cargar');
    await p.locator('[data-tabl=nogal]').click();
    await hasta(p, () => p.evaluate(() => document.documentElement.dataset.tabl === 'nogal'), 'no cambia el tablero');
    await p.locator('#abre').click();
    await p.locator(`[data-idioma=${r.en ? 'es' : 'en'}]`).filter({ visible: true }).click();
    await hasta(p, () => p.evaluate(l => document.documentElement.lang === l && document.readyState === 'complete', r.en ? 'es' : 'en'), 'no cambia el idioma');
    await hasta(p, async () => (r.en ? /Copia de tus datos/ : /Copy of your data/).test(await texto(p)), 'el perfil no cambia de idioma');
    await abrirCopia(p);
    const [d] = await Promise.all([p.waitForEvent('download'), p.locator('#exp').click()]);
    const f = path.join(FALLAS, r.nombre + '-datos.json');
    await d.saveAs(f);
    await p.evaluate(() => new Promise(ok => { const q = indexedDB.open('blundertopia'); q.onsuccess = () => { const t = q.result.transaction('docs', 'readwrite'); t.objectStore('docs').clear(); t.oncomplete = ok; }; }));
    await p.reload();
    await abrirCopia(p);
    await p.locator('#imp').setInputFiles(f);
    await hasta(p, async () => /Importación completa|Import complete/.test(await p.locator('#impst').innerText()), 'no importa: ' + (await p.locator('#impst').innerText()));
    await p.goto(S + '/secciones/#partidas');
    await hasta(p, () => p.locator('#lp a.r').count(), 'después de importar no están las partidas');
    fs.rmSync(f, { force: true });
  },
  async reportar(p, r) {
    await p.goto(S + '/secciones/#jugar');
    if (r.movil) { await p.locator('#abre').click(); await p.locator('[data-reporta]').click(); } else await p.locator('#reporta').click();
    await p.locator('#rep textarea').fill('prueba');
    await p.locator('#rep [data-r=guardar]').click();
    await hasta(p, () => p.evaluate(() => fetch('/api/db/reportes').then(x => x.json()).then(x => Object.keys(x).length)), 'no guarda el reporte');
  },
  // La barra lleva a cada sección y se ve entera, con sus íconos en el celular.
  // El pie está en todas las páginas, menos mientras se juega o se resuelve. Cafecito, solo desde Argentina.
  async pie(p, r) {
    const version = p.locator('#pie small'), pie = p.locator('#pie footer'), cafecito = p.locator('#pie a[href*="cafecito"]');
    // Irse con algo a medio bajar da errores en Firefox que no son de la página.
    const irse = () => p.waitForLoadState('networkidle', { timeout: 90000 });
    await p.goto(S + '/terms/');
    await p.evaluate(() => localStorage.setItem('cj-dentro', 1)); // sin la portada
    // Lo que haría dev/sitio/trabajador.js: wrangler no deja elegir el país.
    let pais;
    await p.route('**/*', async x => {
      if (x.request().resourceType() !== 'document') return x.fallback();
      // WebKit no pasa el idioma en los pedidos interceptados.
      try {
        const y = await x.fetch({ headers: { ...x.request().headers(), 'accept-language': r.en ? 'en' : 'es' } });
        await x.fulfill({ response: y, body: (await y.text()).replace(/ data-pais="\w+"/, '').replace('<html', `<html data-pais="${pais}"`) });
      } catch (e) {
        console.log(`   ${r.nombre}: pedido cortado (${e.message.split('\n')[0]})`); // si la página no abrió, falla lo que sigue
      }
    });
    for (const n of [1, 0]) {
      pais = n ? 'AR' : 'UY';
      for (const u of ['/', '/profile/', '/#portada', '/secciones/#jugar', '/tools/review/', '/tools/warmup/']) {
        await irse();
        await p.goto(S + u);
        await hasta(p, () => pie.isVisible(), 'no está el pie en ' + u);
        assert.match(await version.innerText(), /^v1\.1\.\d+$/, 'versión en ' + u);
        assert.deepEqual([await cafecito.count(), await p.locator('#pie a[href*="sponsors"]').count()], [n, 1], `donaciones desde ${pais} en ${u}`);
      }
    }
    for (const u of ['/#sesion', '/tools/puzzles/', '/tools/clean20/', '/tools/warmup/?time=0&side=w&nueva=1']) {
      await irse();
      await p.goto(S + u);
      await hasta(p, async () => (await p.locator('#pie').count()) && !(await pie.isVisible()), 'el pie se ve mientras se juega en ' + u, 60000);
    }
  },
  // Inicio destaca lo que más conviene practicar: un error repetido, antes que los repasos, antes que la sesión.
  async destacada(p) {
    const va = async (href, ...guardar) => {
      for (const [ns, d] of guardar) await p.evaluate(([ns, d]) => fetch(`/api/db/${ns}?p=progress/main`, { method: 'PUT', body: JSON.stringify({ d, t: Date.now() }) }), [ns, d]);
      await p.goto(S + '/');
      await hasta(p, async () => (await p.locator('#practicas .hoy').getAttribute('href')) === href, 'Inicio no destaca ' + href);
      assert.equal(await p.locator('#practicas a').count(), 8, 'falta una práctica');
    };
    const hace = d => Date.now() - d * 864e5;
    await p.goto(S + '/terms/');
    await p.evaluate(() => localStorage.setItem('cj-dentro', 1)); // sin la portada
    await va('/#sesion');
    await va('/tools/puzzles/#repaso', ['puzzles', { log: [['x', 0, hace(3)]] }]);
    await va('/tools/blunder/?modo=repetidos', ['blunder', { rep: { colgada: { stage: 1, last: hace(5), n: 4, ok: 4 } } }]);
  },
  async barra(p, r) {
    await p.evaluate(() => localStorage.setItem('cj-dentro', 1));
    await p.goto(S + '/secciones/#jugar');
    for (const k of ['partidas', 'aperturas', 'entrenar', 'estadisticas', 'jugar', 'perfil', 'inicio']) {
      const a = p.locator(`#v2navigation nav>a[data-k=${k}]`);
      if (r.movil || k === 'perfil') {
        await hasta(p, async () => (await a.locator('svg').boundingBox())?.width >= 20, 'la barra no muestra el ícono de ' + k, 5000);
        // Las dos medidas en el mismo instante: por separado, la barra puede moverse en el medio.
        if (r.movil && k !== 'perfil') await hasta(p, () => a.evaluate(e => e.querySelector('small').getBoundingClientRect().top >= e.querySelector('svg').getBoundingClientRect().bottom - 2), 'el nombre de ' + k + ' tapa su ícono', 5000);
      }
      await a.click();
      await hasta(p, async () => (await a.getAttribute('aria-current')) === 'page', 'la barra no marca ' + k);
      await p.waitForTimeout(500);
    }
    if (r.movil) for (const u of ['/profile/', '/creditos/', '/secciones/#jugar']) {
      await p.goto(S + u); await p.waitForTimeout(300);
      await hasta(p, async () => {
        const [a, b] = [await p.locator('#v2navigation a[data-k=perfil]').boundingBox(), await p.locator('#abre').boundingBox()];
        return b.x + b.width > p.viewportSize().width - 20 && a.x > p.viewportSize().width / 2;
      }, 'Perfil y Ajustes no están a la derecha en ' + u, 5000);
    }
  },
};
const CON_PARTIDAS = new Set(['analisis', 'ajustes', 'guia']);

conServidor(async url => {
    S = url;
    const nav = await abrirNav(), fallas = [];
    const nombres = Object.keys(FLUJOS).filter(n => !SOLO || SOLO.split(',').includes(n));
    const cola = nombres.flatMap(n => ['es-compu', 'en-compu', 'es-celular', 'en-celular'].filter(v => (!VARIANTE || VARIANTE === v) && !(NAVEGADOR === 'firefox' && v.endsWith('celular'))).flatMap(v => Array(+process.env.REPETIR || 1).fill([n, v]))), total = cola.length;
    await Promise.all(Array.from({ length: +process.env.JUNTOS || 4 }, async () => {
      for (let t; (t = cola.shift()); ) {
        const [n, v, repetido] = t, r = { nombre: n + '-' + v, en: v.startsWith('en'), movil: v.endsWith('celular') }, t0 = Date.now();
        const c = await nav.newContext({ locale: r.en ? 'en-US' : 'es-AR', acceptDownloads: true, ...(r.movil ? { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true } : { viewport: { width: 1366, height: 820 } }) });
        c.setDefaultTimeout(12000);
        await sembrar(c, r.nombre);
        await c.route(u => u.origin !== S, x => x.fulfill({ status: 404, headers: { 'Access-Control-Allow-Origin': '*' }, body: '' }));
        const p = await c.newPage(), errores = [];
        p.movil = r.movil;
        // Antes de tocar algo lo lleva al medio de la pantalla, como quien desliza: la barra de abajo del celular no cuenta como tapado.
        const locator = p.locator.bind(p), con = l => { const clic = l.click.bind(l), [uno, n, f] = [l.first.bind(l), l.nth.bind(l), l.filter.bind(l)]; l.click = async o => { await l.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }), null, { timeout: 12000 }); return clic(o); }; l.first = () => con(uno()); l.nth = i => con(n(i)); l.filter = o => con(f(o)); return l; };
        p.locator = (...a) => con(locator(...a));
        p.revisar = async donde => assert.deepEqual([...new Set(textosMal(await p.evaluate(mirar), r.en ? 'en' : 'es'))], [], donde || 'textos');
        p.on('pageerror', e => /due to access control checks/.test(e.message) || errores.push(e.message.split('\n')[0]));
        p.on('dialog', d => d.accept());
        try {
          await p.goto(S + '/creditos/');
          await p.addScriptTag({ url: S + '/local/sync.js' });
          await p.evaluate(async L => {
            ChessJourney.ajustes.set('guias', ['ninguna']);
            for (const t of L) { const g = journeySync.parse(t, 'ana_uno'); if (g) await fetch('/api/db/inbox?p=games/' + g.id, { method: 'PUT', body: JSON.stringify({ d: g, t: Date.now() }) }); }
            if (L.length) await fetch('/api/db/cuentas?p=cuentas/main', { method: 'PUT', body: JSON.stringify({ d: { lista: [{ sitio: 'Lichess', usuario: 'Ana_uno' }] }, t: Date.now() }) });
            localStorage.setItem('cj-sync-at', Date.now());
          }, CON_PARTIDAS.has(n) ? partidas('Ana_uno', 40) : []);
          await p.waitForTimeout(200);
          await FLUJOS[n](p, r);
          if (n !== 'ajustes') await p.revisar();
          assert.deepEqual(errores, [], 'errores en la página');
          if (FOTOS) await p.screenshot({ path: `${FOTOS}/${r.nombre}.png` });
          console.log(`OK ${r.nombre} ${Math.round((Date.now() - t0) / 1000)} s`);
        } catch (e) {
          if (seCerro(e) && !repetido && !errores.length) {
            avisarCierre(r.nombre);
            cola.push([n, v, true]);
            await c.close();
            continue;
          }
          await p.screenshot({ path: `${FALLAS}/${r.nombre}.png` }).catch(() => {});
          fallas.push(r.nombre);
          console.log(`✗ ${r.nombre}: ${e.message.split('\n').slice(0, 3).join(' ').slice(0, 260)}${errores.length ? ' · ' + errores[0] : ''}`);
        }
        await c.close();
      }
    }));
    await nav.close();
    console.log(fallas.length ? `${fallas.length} de ${total} fallaron. Capturas en ${FALLAS}` : `OK: ${total} recorridos`);
    process.exitCode = fallas.length ? 1 : 0;
}).catch(e => { console.error(e); process.exitCode = 1; }).finally(() => setTimeout(() => process.exit(), 500));
