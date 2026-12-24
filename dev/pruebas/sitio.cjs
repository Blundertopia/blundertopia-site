// Recorre el sitio entero como lo haría una persona: visitante nuevo y alguien con partidas, en español e inglés, en compu y celular.
//   node dev/pruebas/sitio.cjs            (necesita `npm ci` y Playwright con Chromium)
//   SOLO=nuevo-en-celular node dev/pruebas/sitio.cjs     un solo recorrido
//   PAGINA=/tools/warmup/ node dev/pruebas/sitio.cjs     una sola página
//   FOTOS=carpeta                                        guarda una captura de cada página
//   LISTA=archivo                                        anota cada botón que tocó
// En cada página revisa: errores, archivos que no cargan, carteles de carga que no se van, textos rotos (undefined, NaN), textos en el
// otro idioma, contenido que se sale de la pantalla y enlaces muertos. Después toca todos los botones y listas y vuelve a revisar.
const fs = require('node:fs'), path = require('node:path');
const { partidas } = require('./partidas-prueba.cjs'), { NAVEGADOR, abrirNav, conServidor, mirar, sembrar, seCerro, avisarCierre, textosMal } = require('./comun.cjs');
const { SOLO, PAGINA, FOTOS, LISTA } = process.env;
let S = '';
if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true });

const HERR = fs.readdirSync(path.join(__dirname, '../../app/tools')).filter(t => fs.existsSync(path.join(__dirname, '../../app/tools', t, 'index.html')));
const GUIAS = require('../sitio/buscadores.json').flatMap(p => [p.es, p.en]).filter(d => d.includes('/gui') || d.includes('/crea'));
const PAGINAS = [
  '/', '/#portada', '/#sesion', '/connect/', '/profile/', '/datos/', '/creditos/', '/privacy/', '/terms/',
  ...['jugar', 'partidas', 'entrenar', 'aperturas', 'ap-practicar', 'ap-examen', 'ap-evaluar', 'est-resumen', 'est-explorador', 'est-aperturas', 'est-errores', 'est-tiempo', 'est-actividad', 'est-antes', 'est-logros'].map(x => '/secciones/#' + x),
  ...HERR.map(t => `/tools/${t}/`),
  '/tools/blunder/?modo=repetidos', '/tools/openings/#sim', '/tools/review/#log', '/tools/review/#trends', '/tools/review/#pegar', '/tools/review/?partida=Prb10000&jugada=12', ...GUIAS, '/en/', '/puzzle/HQ-Z7yxUFCznmambZoZmdnZoIhAQAAAAQzXqBoIJ9wu82A', '/partida/CNgEve8kEBQA79eJuphmZmR2ZwIAAAAwIRUDCwoLBQ4ZI1CL',
].filter(p => !PAGINA || p === PAGINA);

// La barra de arriba es la misma en todas: alcanza con tocar sus botones en estas.
const CON_BARRA = ['/profile/', '/tools/warmup/', '/secciones/#partidas'];

const CORTADO = /due to access control checks/;
// Lo que dice cada navegador de una descarga cortada. Solo se perdona mientras la prueba está saliendo de la página.
const RED = /NetworkError when attempting to fetch|Error in input stream|Failed to fetch|Load failed|network error|The operation was aborted/i;
async function abrir(p, r, ruta) {
  r.saliendo = true;
  // A veces Playwright no se entera de que la página ya se fue (visto en Firefox: está en about:blank, contesta, y goto sigue esperando).
  // Se le pide una vez más; si la página de verdad no deja salir, esa también se corta.
  await p.goto('about:blank', { timeout: 10000 }).catch(e => {
    if (!/Timeout/.test(e.message)) throw e;
    console.log(`AVISO: hubo que salir dos veces antes de ${ruta} (${r.nombre})`);
    return p.goto('about:blank');
  });
  // Un aviso puede llegar tarde. Hasta que la página nueva empieza a cargar no hay nada suyo que pueda fallar.
  p.once('framenavigated', () => (r.saliendo = false));
  await p.goto(S + ruta, { waitUntil: 'load' });
}
const APARATOS = { compu: { viewport: { width: 1366, height: 820 } }, celular: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true } };
const RECORRIDOS = ['nuevo', 'conpartidas'].flatMap(q => ['es', 'en'].flatMap(i => Object.keys(APARATOS).map(a => ({ quien: q, idioma: i, aparato: a, nombre: [q, i, a].join('-') })))).filter(r => (!SOLO || SOLO.split(',').includes(r.nombre)) && !(NAVEGADOR === 'firefox' && r.aparato === 'celular'));

const pendientes = []; // errores de consola que se están leyendo
const hallazgos = new Map(); // texto -> recorridos donde pasó
const anotar = (r, pagina, que) => {
  const k = pagina + ' · ' + que;
  if (!hallazgos.has(k)) hallazgos.set(k, new Set());
  hallazgos.get(k).add(r.nombre);
};

async function abrirNavegador(nav, r) {
  const c = await nav.newContext({ locale: r.idioma === 'es' ? 'es-AR' : 'en-US', ...APARATOS[r.aparato] });
  await sembrar(c, r.nombre);
  const cors = { 'Access-Control-Allow-Origin': '*' };
  await c.route(u => u.origin !== S, x => {
    const u = new URL(x.request().url());
    if (u.hostname === 'lichess.org' && u.pathname.startsWith('/api/games/user/')) return x.fulfill({ headers: cors, body: '' });
    if (u.hostname === 'lichess.org' || u.hostname === 'api.chess.com') return x.fulfill({ status: 404, headers: cors, body: '{}' });
    if (/^(data|blob):/.test(u.protocol)) return x.continue();
    r.afuera = u.origin;
    return x.abort();
  });
  const p = await c.newPage();
  r.pagina = '';
  p.on('pageerror', e => !CORTADO.test(e.message) && !(r.saliendo && RED.test(e.message)) && anotar(r, r.pagina, 'ERROR ' + String(e.message).split('\n')[0] + (r.toque ? ` (al tocar ${r.toque})` : '')));
  // Archivos que no terminaron de bajar porque ya se pasó a otra página: 2152398850 en Firefox, «access control checks» en Safari. «juggler» es la pieza con que Playwright maneja Firefox.
  p.on('console', m => {
    if (m.type() !== 'error') return;
    const { pagina, toque, saliendo } = r, IGNORAR = /lichess\.org|chess\.com|Failed to load resource|downloadable font.*status=2152398850|due to access control checks|wasm streaming (compile )?failed|falling back to ArrayBuffer|TypeError: Load failed|chrome:\/\/juggler/i;
    const nota = t => IGNORAR.test(t) || (saliendo && RED.test(t)) || anotar(r, pagina, 'CONSOLA ' + t.split('\n')[0].slice(0, 200) + (toque ? ` (al tocar ${toque})` : ''));
    if (!/JSHandle@/.test(m.text())) return nota(m.text());
    // Firefox no dice qué error es: hay que pedírselo a la página. Si ya no está, es un pedido cortado al pasar a otra.
    pendientes.push(Promise.all(m.args().map(a => a.evaluate(e => (e?.message !== undefined ? `${e.name}: ${e.message}` : String(e))))).then(L => nota(L.join(' ')), () => console.log(`   ${r.nombre} ${pagina}: un error al salir de la página, sin más datos`)));
  });
  p.on('response', x => x.status() >= 400 && x.url().startsWith(S) && anotar(r, r.pagina, `ARCHIVO ${x.status()} ${x.url().slice(S.length)}`));
  p.on('dialog', d => d.dismiss());
  // La guía se abre sola la primera vez y taparía todo: tiene su propia prueba en flujos.cjs.
  await p.goto(S + '/creditos/');
  const listas = r.quien === 'nuevo' ? [] : [...partidas('Ana_uno', 60), ...partidas('Ana_uno', 8, 'Chess.com')];
  await p.addScriptTag({ url: S + '/local/sync.js' });
  await p.evaluate(async L => {
    const put = (ns, k, d) => fetch(`/api/db/${ns}?p=${encodeURIComponent(k)}`, { method: 'PUT', body: JSON.stringify({ d, t: Date.now() }) }).then(x => { if (!x.ok) throw Error('no guardó ' + ns); });
    window.ChessJourney?.ajustes.set('guias', ['ninguna']);
    if (!L.length) return;
    const J = window.journeySync;
    await put('cuentas', 'cuentas/main', { lista: [{ sitio: 'Lichess', usuario: 'Ana_uno' }] });
    for (const t of L) { const g = J.parse(t, 'ana_uno'); if (g) await put('inbox', 'games/' + g.id, g); }
    localStorage.setItem('cj-sync-at', Date.now());
  }, listas);
  await p.waitForTimeout(300);
  return p;
}

async function revisar(p, r, momento = '') {
  let x = await p.evaluate(mirar).catch(() => null);
  // Entre secciones el contenido entra desde un costado: se vuelve a medir cuando termina.
  if (x?.ancho > 1) await p.waitForTimeout(700), (x = await p.evaluate(mirar).catch(() => null));
  // Con la máquina ocupada, una página puede tardar en dibujarse: vacía es la que sigue vacía después de 10 segundos.
  if (!momento) for (let i = 0; i < 20 && x && x.cuerpo < 20; i++) await p.waitForTimeout(500), (x = await p.evaluate(mirar).catch(() => null));
  if (!x) return null;
  // Lo que ya estaba mal antes de tocar no se repite por cada botón.
  if (!momento) r.ya = new Set();
  const A = q => r.ya.has(q) || (r.ya.add(q), anotar(r, r.pagina, q + (momento ? ` (${momento})` : '')));
  if (x.ancho > 1) A(`SE SALE de ancho: ${x.salidos.join(', ')}`);
  if (x.cuerpo < 20) A('VACÍA');
  for (const s of x.imagenes) A('IMAGEN rota ' + s);
  for (const e of new Set(x.sinNombre)) A('SIN NOMBRE ' + e);
  for (const t of textosMal(x, r.idioma)) A(t);
  return x;
}
const CARGA = /^(cargando|abriendo|analizando|descargando|buscando|preparando|loading|opening your|analy[sz]ing|downloading|searching|preparing|getting)\b.*(…|\.\.\.)$/i;
// Maia tarda unos 5 segundos en Safari con la máquina libre y más de un minuto con 16 páginas cargándola a la vez.
async function sinCarga(p, r, ms = 150000) {
  const hasta = Date.now() + ms;
  let quedan;
  do {
    quedan = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => !e.children.length && e.getClientRects().length).map(e => e.textContent.trim())).then(L => L.filter(t => CARGA.test(t))).catch(() => ['?']);
    if (!quedan.length) return;
    await p.waitForTimeout(400);
  } while (Date.now() < hasta);
  anotar(r, r.pagina, 'NO TERMINA DE CARGAR «' + quedan[0].slice(0, 80) + '»');
}

const TOPE = 12; // de un mismo tipo, por página
// Toca, uno por uno, cada botón o lista que se vea, también los que aparecen después de tocar otro.
// Un botón puede cambiar la pantalla entera y dejar sin tocar los que tenía al lado: cuando no queda ninguno, abre la página de nuevo
// y sigue con los que faltan. Termina cuando recién abierta ya no hay nada sin tocar.
async function tocarTodo(p, r, ruta) {
  const hechos = new Set(), grupos = {}, desde = p.url().split('#')[0], fin = Date.now() + 480000;
  let recienAbierta = true;
  for (let n = 0; ; n++) {
    if (n > 250 || Date.now() > fin) { anotar(r, ruta, `QUEDARON BOTONES SIN TOCAR después de ${n}`); break; }
    const que = await p.evaluateHandle(([H, conBarra, grupos, TOPE]) => {
      const L = [], D = [];
      (function bajar(raiz) {
        for (const e of raiz.querySelectorAll('*')) {
          if (e.id === 'v2navigation' && !conBarra) { if (e.shadowRoot.querySelector('dialog[open]')) e.shadowRoot.querySelector('dialog[open]').close(); continue; }
          if (e.shadowRoot) bajar(e.shadowRoot);
          if (e.matches('dialog:modal')) D.push(e);
          if (e.matches('button,select,summary,input:not([type=file],[readonly]),[role=button],[role=tab]')) L.push(e);
        }
      })(document);
      // Con un cartel abierto, primero lo de adentro; cuando ya se tocó todo, se cierra y se sigue.
      // checkVisibility descarta también lo que está dentro de un desplegable cerrado: se toca cuando se abre.
      const cartel = D.at(-1), sirve = e => {
        if (!e.getClientRects().length || !e.checkVisibility({ visibilityProperty: true }) || e.disabled || e.closest('[inert],.board,#board,#tab') || e.dataset.idioma || /google|entrar/i.test(e.className)) return false;
        const k = [e.tagName, e.id, Object.values(e.dataset).join(), (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\d+/g, '#').slice(0, 30)].join('|');
        // En una lista larga (las jugadas del libro, cada partida) alcanza con unos cuantos iguales.
        const grupo = [e.tagName, e.id, e.dataset.k || e.className].join('|');
        if (H.includes(k) || (grupos[grupo] || 0) >= TOPE) return false;
        e.__k = k;
        e.__g = grupo;
        return true;
      };
      const barra = document.getElementById('v2navigation')?.shadowRoot, aj = barra?.querySelector('#aj');
      if (cartel) {
        const e = L.filter(e => cartel.contains(e)).find(sirve);
        if (e) return e;
        cartel.close();
      }
      if (aj && !aj.hidden) {
        const e = L.filter(e => aj.contains(e)).find(sirve);
        if (e) return e;
        barra.querySelector('#abre').click();
      }
      return L.find(sirve) || null;
    }, [[...hechos], CON_BARRA.includes(ruta), grupos, TOPE]).catch(() => null);
    const e = que?.asElement();
    if (!e) {
      if (recienAbierta) break;
      r.toque = '';
      await abrir(p, r, ruta);
      await p.waitForTimeout(400);
      await sinCarga(p, r);
      recienAbierta = true;
      continue;
    }
    recienAbierta = false;
    const [k, grupo] = await e.evaluate(e => [e.__k, e.__g]).catch(() => []);
    if (!k) continue;
    hechos.add(k);
    grupos[grupo] = (grupos[grupo] || 0) + 1;
    r.toque = k.replace(/\s+/g, ' ').split('|').filter(Boolean).slice(0, 4).join(' ').slice(0, 60);
    try {
      const tipo = await e.evaluate(e => e.tagName + (e.type || ''));
      if (tipo.startsWith('SELECT')) {
        const vals = await e.evaluate(e => [...e.options].filter(o => !o.disabled).map(o => o.value));
        for (const v of [...new Set([vals.at(-1), vals[1], vals[0]])].filter(v => v !== undefined)) if (await e.isVisible().catch(() => false)) await e.selectOption(v, { timeout: 8000 }), await p.waitForTimeout(80);
      } else if (/^INPUT(text|search|number)?$/.test(tipo)) await e.fill(tipo === 'INPUTnumber' ? '1200' : 'a', { timeout: 8000 });
      else if (tipo === 'INPUTrange') await e.press('ArrowRight', { timeout: 8000 });
      else await e.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })), await e.click({ timeout: 8000 });
    } catch (x) {
      // Algo que pasa por encima un momento (un aviso, una animación) no cuenta: tiene que seguir tapado 2 s después.
      if (/intercepts pointer events/.test(x.message) && (await p.waitForTimeout(2000), await e.click({ timeout: 3000, trial: true }).then(() => false, y => /intercepts pointer events/.test(y.message)))) anotar(r, ruta, `TAPADO ${r.toque}: ${(/<[^>]+>/.exec(x.message.split('\n').find(l => /intercepts/.test(l))) || [''])[0].slice(0, 90)}`);
      else if (/outside of the viewport/.test(x.message)) anotar(r, ruta, 'FUERA DE LA PANTALLA ' + r.toque);
      // Un botón que desaparece solo no es un error; uno que sigue ahí y no se deja tocar, sí.
      else if (await e.evaluate(e => e.isConnected && !!e.getClientRects().length && e.checkVisibility({ visibilityProperty: true }) && !e.disabled).catch(() => false)) anotar(r, ruta, `NO SE PUDO TOCAR ${r.toque}: ${x.message.split('\n')[0].slice(0, 90)}`);
    }
    await p.waitForTimeout(70);
    if (p.url().split('#')[0].split('?')[0] !== desde.split('?')[0]) {
      await sinCarga(p, r);
      await abrir(p, r, ruta);
      await p.waitForTimeout(600);
      continue;
    }
    await revisar(p, r, 'al tocar ' + r.toque);
  }
  r.toque = '';
  r.tocados = (r.tocados || 0) + hechos.size;
  if (LISTA) for (const k of hechos) fs.appendFileSync(LISTA, `${r.nombre} ${ruta} ${k.replace(/\s+/g, ' ')}\n`);
}

const enlaces = new Set();
async function recorrer(nav, r, paginas) {
  let p = await abrirNavegador(nav, r), repetida = '';
  for (let i = 0; i < paginas.length; i++) {
    const ruta = paginas[i];
    try {
      await recorrerPagina(p, r, ruta);
    } catch (e) {
      if (!seCerro(e) || repetida === ruta) throw e;
      avisarCierre(`${r.nombre} ${ruta}`);
      repetida = ruta;
      await p.context().close();
      p = await abrirNavegador(nav, r);
      i--;
    }
  }
  await p.context().close();
}
async function recorrerPagina(p, r, ruta) {
  r.pagina = ruta;
  r.toque = '';
  await abrir(p, r, ruta);
  await p.waitForTimeout(500);
  await sinCarga(p, r);
  const x = await revisar(p, r);
  for (const h of x?.enlaces || []) enlaces.add(h);
  if (FOTOS) await p.screenshot({ path: `${FOTOS}/${r.nombre}${ruta.replace(/[^a-z0-9]+/gi, '_')}.png` });
  await tocarTodo(p, r, ruta);
  if (r.afuera) anotar(r, ruta, 'PIDE AFUERA ' + r.afuera), (r.afuera = null);
}

conServidor(async url => {
    S = url;
    const nav = await abrirNav();
    // Cada recorrido se parte en cuatro para usar mejor los procesadores.
    const cola = RECORRIDOS.flatMap(r => [0, 1, 2, 3].map(m => [{ ...r }, PAGINAS.filter((d, i) => i % 4 === m && !((r.idioma === 'es' ? d.startsWith('/en/') : /^\/(guias|creadores)\//.test(d))))])).filter(x => x[1].length);
    const total = cola.length;
    let tocados = 0;
    await Promise.all(Array.from({ length: +process.env.JUNTOS || 6 }, async () => {
      for (let t; (t = cola.shift()); ) {
        const t0 = Date.now();
        await recorrer(nav, ...t).catch(e => anotar(t[0], t[0].pagina, 'SE CORTÓ ' + e.message.replace(/\s*\n\s*/g, ' ').slice(0, 300)));
        tocados += t[0].tocados || 0;
        console.log(`${total - cola.length}/${total} ${t[0].nombre} ${Math.round((Date.now() - t0) / 1000)} s, ${t[0].tocados || 0} botones`);
      }
    }));
    await Promise.all(pendientes);
    await nav.close();
    for (const h of enlaces) if (h.startsWith(S)) { const x = await fetch(h.split('#')[0]); if (!x.ok) anotar({ nombre: 'todos' }, h.slice(S.length), 'ENLACE MUERTO ' + x.status); }
    const L = [...hallazgos].sort(([a], [b]) => (a < b ? -1 : 1));
    for (const [k, v] of L) console.log(`✗ ${k}   [${v.size === RECORRIDOS.length ? 'todos' : [...v].join(', ')}]`);
    console.log(L.length ? `${L.length} problemas` : `OK: ${PAGINAS.length} páginas en ${RECORRIDOS.length} recorridos, ${tocados} botones`);
    process.exitCode = L.length ? 1 : 0;
}).catch(e => { console.error(e); process.exitCode = 1; }).finally(() => setTimeout(() => process.exit(), 500));
