// En internet no hay servidor propio: tu progreso y tus partidas quedan en este navegador (IndexedDB).
// Contesta los pedidos a /api/ igual que dev/servidor/main.go. Lo carga antes que shim.js solo la versión que arma dev/sitio/armar.cjs.
(() => {
  const real = window.fetch.bind(window);
  const pedir = r => new Promise((ok, no) => ((r.onsuccess = () => ok(r.result)), (r.onerror = () => no(r.error))));
  const base = new Promise((ok, no) => {
    const r = indexedDB.open('blundertopia', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('docs'); // clave [colección, ruta] -> {d, t}
      r.result.createObjectStore('uso', { autoIncrement: true });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  base.catch(e => console.error('El navegador no permite guardar datos', e));
  const ARCHIVO = 'archivo';
  const NOMBRE = /^[a-z0-9][a-z0-9_-]{0,59}$/; // las que empiezan con «_» son de nube.js
  const todo = ns => IDBKeyRange.bound([ns], [ns, []]);
  const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json' } });
  const error = (t, status) => new Response(t, { status });
  // Espera a que quede escrito, no solo pedido.
  const cierre = tx => new Promise((ok, no) => ((tx.oncomplete = () => ok()), (tx.onerror = tx.onabort = () => no(tx.error))));

  const nube = window.journeyNube.montar({ base, pedir, cierre, real }); // tu cuenta, si tenés

  // Conteo anónimo de uso: cada navegador avisa una sola vez, a lo sumo, que lo empezó a usar alguien, que trajo partidas,
  // que terminó un ejercicio y que volvió otro día. Va solo esa palabra, sin cookies ni identificador (dev/sitio/cuentas.js suma uno).
  // Lo que ya avisó queda en localStorage. Quien usaba el sitio desde antes no entra, y quien pide no ser rastreado tampoco.
  const CONTEO = 'cj-conteo';
  function contar(que) {
    try {
      if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
      const x = JSON.parse(localStorage.getItem(CONTEO)), marcar = v => localStorage.setItem(CONTEO, JSON.stringify({ ...JSON.parse(localStorage.getItem(CONTEO)), [que]: v }));
      if (!x || x.antes || x[que]) return;
      marcar(1);
      const falla = () => marcar(); // se intenta de nuevo la próxima vez
      real('/account/contar', { method: 'POST', body: que, credentials: 'omit', keepalive: true }).then(r => r.ok || falla(), falla);
    } catch {}
  }
  try {
    if (!localStorage.getItem(CONTEO)) localStorage.setItem(CONTEO, JSON.stringify(localStorage.getItem('cj-ajustes') ? { antes: 1 } : {}));
  } catch {}
  // Cuenta desde el primer toque: abrir la página y nada más es una visita, y los robots no tocan.
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => {
    try {
      const x = JSON.parse(localStorage.getItem(CONTEO)), hoy = new Date(Date.now() - 5 * 36e5).toDateString(); // el día empieza a las 5
      if (!x || x.antes || x.volvio) return;
      if (!x.dia) localStorage.setItem(CONTEO, JSON.stringify({ ...x, dia: hoy }));
      contar('empezo');
      if (x.dia && x.dia !== hoy) contar('volvio');
    } catch {}
  }, { passive: true, capture: true });
  // Sin sesión, al guardar un resultado o una partida con Maia se ofrece iniciarla: un aviso chico en una esquina, que se puede cerrar.
  // Sale una vez por día como mucho. En las vistas previas las cuentas no están activadas: ahí se muestra igual, hacia Perfil.
  const OFRECIO = 'cj-ofrecio';
  const GOOGLE = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5Z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 32 47 24.6Z"/><path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6l8-6.2Z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48Z"/></svg>';
  // Tras la tercera jugada del día en cualquier tablero.
  let jugadas = 0;
  const DIAS = 'cj-dias', DONO = 'cj-dono';
  const diaDeHoy = () => new Date(Date.now() - 5 * 36e5).toDateString(); // el día empieza a las 5
  document.addEventListener('cj-jugada', () => {
    if (++jugadas === 3) ofrecer();
    if (jugadas > 1) return;
    try {
      // en cuántos días distintos se jugó: solo el número y el último día
      const [n, dia] = (localStorage.getItem(DIAS) || '0|').split('|');
      if (dia !== diaDeHoy()) localStorage.setItem(DIAS, +n + 1 + '|' + diaDeHoy());
    } catch {}
  });
  // Al terminar un ejercicio o una partida, desde el tercer día de uso: nunca el día del aviso de iniciar sesión, y no otra vez por 30 días.
  function donar() {
    try {
      const hoy = diaDeHoy();
      if (parseInt(localStorage.getItem(DIAS)) < 3 || !localStorage.getItem(DIAS)) return;
      if (localStorage.getItem(OFRECIO) === hoy || document.getElementById('ofrece') || document.getElementById('dona')) return;
      if (Date.now() - +localStorage.getItem(DONO) < 30 * 864e5) return;
      localStorage.setItem(DONO, Date.now());
      localStorage.setItem(OFRECIO, hoy); // ese día tampoco sale el de iniciar sesión
      const e = document.createElement('aside');
      e.id = 'dona';
      e.setAttribute('aria-label', 'Donaciones');
      const compu = !matchMedia('(max-width:760px)').matches;
      // en computadora, la misma tarjeta que el aviso de iniciar sesión; en teléfono, al final de la página, debajo de los botones
      e.style.cssText = 'position:relative;box-sizing:border-box;background:#1d221d;border:1px solid #39413a;color:#e6dfd0;line-height:1.45;' + (compu ? 'position:fixed;z-index:95;top:84px;right:24px;width:380px;padding:22px 48px 22px 22px;border-top:3px solid #e6be72;font-size:16px;box-shadow:0 10px 30px #0008;opacity:0;transform:translateY(-8px);transition:opacity .35s,transform .35s' : 'margin:20px 16px;padding:16px 44px 16px 16px;font-size:15px');
      const bt = 'display:inline-flex;align-items:center;min-height:42px;margin:12px 10px 0 0;padding:0 14px;border:1px solid #4a544b;color:inherit;font-weight:500;text-decoration:none';
      e.innerHTML = `<h2 style="margin:0 0 8px;font:500 ${compu ? 22 : 19}px/1.2 News,serif;color:#e6be72">Blundertopia es gratuito</h2><p style="margin:0">Se mantiene con donaciones. Si te resulta útil, podés hacer una donación.</p>${document.documentElement.dataset.pais === 'AR' ? `<a href="https://cafecito.app/blundertopia" style="${bt}">Donar en Cafecito</a>` : ''}<a href="https://github.com/sponsors/MauroEBordon" style="${bt}">Donar en GitHub</a><button type="button" aria-label="Cerrar" style="position:absolute;top:4px;right:4px;width:40px;height:40px;border:0;background:none;color:#aaaa9e;font:inherit;font-size:22px;line-height:1;cursor:pointer">×</button>`;
      e.querySelector('button').onclick = () => e.remove();
      const pie = document.getElementById('pie');
      compu || !pie ? document.body.append(e) : pie.before(e);
      requestAnimationFrame(() => ((e.style.opacity = 1), (e.style.transform = 'none')));
    } catch {}
  }
  async function ofrecer() {
    try {
      const hoy = new Date(Date.now() - 5 * 36e5).toDateString(); // el día empieza a las 5
      if (localStorage.getItem(OFRECIO) === hoy || document.getElementById('ofrece')) return;
      const x = await (await real('/account/yo', { cache: 'no-store' })).json();
      if (x.cuenta || !(x.activo || location.hostname.endsWith('.workers.dev'))) return;
      localStorage.setItem(OFRECIO, hoy);
      const e = document.createElement('aside');
      e.id = 'ofrece';
      e.setAttribute('aria-label', 'Iniciar sesión');
      e.style.cssText = 'position:fixed;z-index:95;right:16px;bottom:16px;width:min(340px,calc(100vw - 32px));padding:16px 44px 16px 16px;background:#1d221d;border:1px solid #39413a;color:#e6dfd0;font-size:15px;line-height:1.45;box-shadow:0 10px 30px #0008;opacity:0;transition:opacity .25s';
      const compu = !matchMedia('(max-width:760px)').matches;
      if (compu) e.style.cssText += ';bottom:auto;top:84px;right:24px;width:380px;padding:22px 48px 22px 22px;border-top:3px solid #e6be72;font-size:16px;transform:translateY(-8px);transition:opacity .35s,transform .35s';
      else e.style.cssText += ';bottom:auto;top:0;left:0;right:0;width:auto;padding:0 44px 0 0;border-width:0 0 1px;box-shadow:none'; // en el teléfono ocupa el lugar de la barra: no tapa el tablero ni los botones
      const ir = x.activo ? '/account/login?volver=' + encodeURIComponent(location.pathname) : '/profile/';
      e.innerHTML = `${compu ? '<h2 style="margin:0 0 8px;font:500 22px/1.2 News,serif;color:#e6be72">Guardá tu progreso</h2>' : ''}<p style="margin:0">Iniciá sesión para guardar tus partidas y tu progreso en todos tus dispositivos.</p><a href="${ir}" style="display:inline-flex;align-items:center;gap:10px;min-height:42px;margin-top:12px;padding:0 14px;border:1px solid #4a544b;color:inherit;font-weight:500;text-decoration:none">${GOOGLE}<span>Iniciar sesión con Google</span></a><button type="button" aria-label="Cerrar" style="position:absolute;top:4px;right:4px;width:40px;height:40px;border:0;background:none;color:#aaaa9e;font:inherit;font-size:22px;line-height:1;cursor:pointer">×</button>`;
      if (!compu) e.innerHTML = `<a href="${ir}" style="display:flex;align-items:center;gap:12px;min-height:60px;padding:8px 8px 8px 16px;color:inherit;text-decoration:none">${GOOGLE}<span>Iniciá sesión con Google para guardar tu progreso.</span></a><button type="button" aria-label="Cerrar" style="position:absolute;top:10px;right:4px;width:40px;height:40px;border:0;background:none;color:#aaaa9e;font:inherit;font-size:22px;line-height:1;cursor:pointer">×</button>`;
      e.querySelector('button').onclick = () => e.remove();
      document.body.append(e);
      requestAnimationFrame(() => ((e.style.opacity = 1), (e.style.transform = 'none')));
    } catch {}
  }
  const contarGuardado = (ns, p, d) => {
    if ((ns === 'inbox' || ns === 'analysis') && /^games\/(?!maia)/.test(p)) contar('importo');
    if (p.startsWith('runs/') || (p.startsWith('progress/') && (d?.log?.length || d?.hechas?.length))) contar('ejercicio'), donar();
    else if (ns.startsWith('warmup') && p.startsWith('games/')) donar();
  };

  async function coleccion(ns) {
    await nube.lista;
    const s = (await base).transaction('docs').objectStore('docs'),
      m = IDBKeyRange.bound(['_sinc', ns], ['_sinc', ns, []]),
      [k, v, mk, mv] = await Promise.all([pedir(s.getAllKeys(todo(ns))), pedir(s.getAll(todo(ns))), pedir(s.getAllKeys(m)), pedir(s.getAll(m))]);
    const revs = new Map(mk.map((x, i) => [x[2], mv[i].rev]));
    k.forEach((x, i) => nube.leido(ns, x[1], v[i], revs.get(x[1])));
    return Object.fromEntries(k.map((x, i) => [x[1], v[i]]));
  }
  // Se guarda solo si es más nuevo (o igual) que lo que hay.
  async function guardar(lista) {
    const tx = (await base).transaction('docs', 'readwrite'),
      s = tx.objectStore('docs'),
      fin = cierre(tx);
    let n = 0;
    for (const [ns, p, x] of lista) {
      const r = s.get([ns, p]);
      r.onsuccess = () => {
        const a = r.result?.t || 0,
          b = x.t || 0;
        if (r.result && a > b) return;
        n++;
        nube.guardando(s, ns, p, x, r.result, y => s.put(y, [ns, p]));
      };
    }
    await fin;
    if (n) nube.cambio();
    return n;
  }
  async function db(ns, p, metodo, cuerpo) {
    if (!NOMBRE.test(ns)) return error('bad ns', 400);
    if (metodo === 'GET') return json(await coleccion(ns));
    if (!p || p.length > 300) return error('bad path', 400);
    if (metodo === 'PUT') {
      const x = JSON.parse(cuerpo), n = await guardar([[ns, p, x]]);
      if (n) contarGuardado(ns, p, x?.d);
      return json(n ? { ok: true } : { kept: 'newer' });
    }
    if (metodo !== 'DELETE') return error('method', 405);
    const tx = (await base).transaction('docs', 'readwrite');
    const s = tx.objectStore('docs'), fin = cierre(tx);
    nube.guardando(s, ns, p, null, null, () => s.delete([ns, p]));
    await fin;
    nube.cambio();
    return json({ ok: true });
  }
  async function anotarUso(lista) {
    const tx = (await base).transaction('uso', 'readwrite');
    for (const x of lista) tx.objectStore('uso').add(x);
    await cierre(tx);
    await nube.uso(lista);
    nube.cambio();
  }
  // Lo de este navegador y, con cuenta, lo de tus otros dispositivos.
  const uso = async () => {
    const tx = (await base).transaction(['uso', 'docs']),
      [aca, otros] = await Promise.all([pedir(tx.objectStore('uso').getAll()), pedir(tx.objectStore('docs').getAll(todo('_uso')))]);
    return [...aca, ...otros.flatMap(x => x.d || [])];
  };
  // El archivo de partidas es grande y las páginas ya lo leen por su lado: va solo en la exportación completa.
  async function exportar(completa) {
    await nube.lista;
    const s = (await base).transaction('docs').objectStore('docs'),
      out = {};
    // Se leen solo las colecciones que van: el archivo y las copias de nube.js pesan varios MB.
    const nombres = new Set((await pedir(s.getAllKeys())).map(k => k[0]).filter(ns => ns[0] !== '_' && (completa || ns !== ARCHIVO)));
    await Promise.all(
      [...nombres].map(async ns => {
        const [k, v] = await Promise.all([pedir(s.getAllKeys(todo(ns))), pedir(s.getAll(todo(ns)))]);
        out[ns] = Object.fromEntries(k.map((x, i) => [x[1], v[i]]));
      }),
    );
    return json({ format: 'chess-journey-local-export', version: 1, exported: new Date().toISOString(), db: out, usage: await uso() });
  }
  // Importar suma: lo que ya hay en este navegador se junta con lo del archivo, sin perder ninguno de los dos.
  async function sumar(lista) {
    await nube.lista;
    const tx = (await base).transaction('docs', 'readwrite'), s = tx.objectStore('docs'), fin = cierre(tx), ahora = Date.now();
    let n = 0;
    for (const [ns, p, x] of lista) {
      const r = s.get([ns, p]);
      r.onsuccess = () => {
        const hay = r.result;
        let y = x;
        if (hay) {
          const nuevo = (hay.t || 0) >= (x.t || 0) ? hay : x, d = window.journeyNube.juntar(ns, undefined, nuevo.d, (nuevo === hay ? x : hay).d);
          if (window.journeyNube.igual(d, hay.d)) return;
          y = { ...nuevo, d, t: ahora };
          // Estas marcan adentro cuándo cambiaron, y las páginas les creen a esas fechas.
          if (ns === 'ajustes') d.t = ahora;
          if ('updated' in (d || {})) d.updated = ahora;
        }
        n++;
        s.put(1, ['_sucio', ns, p]);
        s.put(y, [ns, p]);
      };
    }
    await fin;
    if (n) nube.cambio();
    return n;
  }
  async function importar(cuerpo) {
    let x;
    try { x = JSON.parse(cuerpo); } catch {}
    if (!x?.db || typeof x.db !== 'object') return error('Ese archivo no es una exportación de Blundertopia.', 400);
    const lista = Object.entries(x.db).flatMap(([ns, docs]) => (NOMBRE.test(ns) ? Object.entries(docs || {}).map(([p, d]) => [ns, p, d]) : [])).filter(f => f[2] && typeof f[2] === 'object');
    const docs = await sumar(lista),
      firma = e => JSON.stringify(Object.entries(e).sort(([a], [b]) => (a < b ? -1 : 1))),
      hay = new Set((await uso()).map(firma)),
      nuevos = (Array.isArray(x.usage) ? x.usage : []).filter(e => e && typeof e === 'object' && !hay.has(firma(e)) && hay.add(firma(e)));
    if (nuevos.length) await anotarUso(nuevos);
    return json({ docs, usage: nuevos.length });
  }
  // Tu archivo propio (colección «archivo»): datos que en la versión local venían dentro de la app, como tus partidas viejas ya analizadas.
  // Reemplazan a los archivos vacíos o de arranque del sitio, solo en tu navegador. Van comprimidos y en partes: ruta#0, ruta#1...
  const PROPIO = /^\/(inicio|secciones|tools\/[\w-]+)\/[\w.-]+\.(json|gz)$/;
  async function propio(ruta) {
    await nube.lista;
    const partes = await pedir((await base).transaction('docs').objectStore('docs').getAll(IDBKeyRange.bound([ARCHIVO, ruta + '#'], [ARCHIVO, ruta + '#\uffff'])));
    if (!partes.length || partes.length !== partes[0].d?.de) return null;
    const z = partes.map(x => x.d).sort((a, b) => a.n - b.n).map(x => x.z).join(''),
      cuerpo = new Blob([window.journeyNube.bytes(z)]);
    return new Response(ruta.endsWith('.gz') ? cuerpo : cuerpo.stream().pipeThrough(new DecompressionStream('gzip')), { headers: { 'Content-Type': ruta.endsWith('.gz') ? 'application/gzip' : 'application/json' } });
  }

  // Lichess y Chess.com dejan que cada navegador les pida partidas directo.
  function afuera(q, signal) {
    const url = q.get('url') || '',
      accept = q.get('accept');
    if (!/^https:\/\/(lichess\.org\/api\/|api\.chess\.com\/pub\/)/.test(url)) return error('only Lichess and Chess.com API addresses', 403);
    return real(url, { signal, credentials: 'omit', headers: accept ? { Accept: accept } : {} });
  }

  async function responder(u, o) {
    const metodo = (o.method || 'GET').toUpperCase(),
      ruta = u.pathname.slice(5),
      q = u.searchParams;
    try {
      if (ruta.startsWith('db/')) return await db(ruta.slice(3), q.get('p'), metodo, o.body);
      if (ruta === 'usage') return await anotarUso(JSON.parse(o.body)), json({ ok: true });
      // vacio: acá todavía no hay nada tuyo (lo usa la portada). Los ajustes no cuentan.
      if (ruta === 'info') return json({ web: true, vacio: (await pedir((await base).transaction('docs').objectStore('docs').getAllKeys())).every(k => k[0] === 'ajustes' || (k[0] === '_sucio' && k[1] === 'ajustes')), accounts: (await coleccion('cuentas').catch(() => ({})))['cuentas/main']?.d || {} });
      if (ruta === 'fetch') return await afuera(q, o.signal);
      if (ruta === 'export') return await exportar(q.has('completa'));
      if (ruta === 'import') return await importar(o.body);
      return error('No existe en la versión de internet', 404);
    } catch (e) {
      if (ruta === 'fetch') throw e;
      console.error(e);
      return error(String(e?.message || e), 500);
    }
  }
  window.fetch = (x, o = {}) => {
    const u = typeof x === 'string' && x.startsWith('/api/') ? new URL(x, location.origin) : null;
    if (u) return responder(u, o);
    const r = typeof x === 'string' && (!o.method || o.method === 'GET') ? new URL(x, document.baseURI) : null;
    if (r?.origin === location.origin && PROPIO.test(r.pathname)) return propio(r.pathname).catch(e => console.error(e)).then(y => y || real(x, o));
    return real(x, o);
  };
  // Abierta desde el ícono del celular: se guarda para usarla sin conexión (dev/sitio/sw.js), y se pide que el navegador no borre nada.
  const guardarApp = () => {
    navigator.storage?.persist?.();
    navigator.serviceWorker?.register('/sw.js?l=' + document.documentElement.lang, { updateViaCache: 'none' }).catch(e => console.warn('sw.js', e));
  };
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) addEventListener('load', guardarApp);
  else addEventListener('appinstalled', guardarApp);
  window.journeyWeb = true;
  window.journeyNube.aca = nube;
})();
