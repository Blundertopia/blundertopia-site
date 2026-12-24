// Tu cuenta (opcional): junta el progreso de este navegador con el de tus otros dispositivos.
// Lo carga antes que navegador.js solo la versión de internet. Sin cuenta no hace ningún pedido.
//
// Todo vive en la misma base de navegador.js, en colecciones que empiezan con “_” y no salen en la exportación:
//   ['_cuenta', '']      {uid, nac, disp, desde, caida}  de quién es este navegador y hasta dónde está al día
//   ['_sinc', ns, p]     {rev, base}  la última versión que coincidió con la cuenta
//   ['_sucio', ns, p]    1  falta subirlo
//   ['_uso', disp/día]   el uso de tus otros dispositivos (el de este está en “uso”)
//   ['_partidas', sitio/usuario/mes]  {id: partida}  las de cuentas que ya no están conectadas, para tus otros dispositivos
window.journeyNube = (() => {
  const igual = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  const objeto = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const numeros = l => l.length > 0 && l.every(x => typeof x === 'number');

  // ---------- juntar dos versiones ----------
  // n es la más nueva, v la otra y base la última en común (puede faltar).
  // Lo agregado en cualquiera de las dos queda. Lo borrado se nota solo si hay base.
  function fusionar(base, n, v, k = '') {
    if (v === undefined || igual(n, v)) return n;
    if (n === undefined) return v;
    if (base !== undefined) {
      if (igual(n, base)) return v;
      if (igual(v, base)) return n;
    }
    if (Array.isArray(n) && Array.isArray(v)) return lista(Array.isArray(base) ? base : null, n, v);
    if (objeto(n) && objeto(v)) {
      // Una ficha de repaso va entera: mezclar sus campos daría una fecha que nadie calculó.
      if ('due' in n && 'due' in v) {
        const c = x => x.last ?? x.t ?? x.at;
        return c(v) > c(n) ? v : n;
      }
      const b = objeto(base) ? base : null,
        out = {};
      for (const c of new Set([...Object.keys(v), ...Object.keys(n)])) {
        const borrado = b && c in b && ((!(c in n) && igual(v[c], b[c])) || (!(c in v) && igual(n[c], b[c])));
        if (!borrado) out[c] = fusionar(b?.[c], n[c], v[c], c);
      }
      return out;
    }
    if (k === 'best' && n < v) return v; // la mejor racha
    if (k === 'desde' && v && v < n) return v; // tu primer día
    return n;
  }
  // Las cuentas de Lichess y Chess.com se guardaban de otra forma: {lichess, chesscom}.
  const alDia = (ns, d) => (ns !== 'cuentas' || !d || d.lista ? d : { lista: [['Lichess', d.lichess], ['Lichess', d.lichess_old], ['Chess.com', d.chesscom]].filter(x => x[1]).map(([sitio, usuario]) => ({ sitio, usuario })) });
  const juntar = (ns, ...x) => {
    const [base, n, v] = x.map(d => alDia(ns, d)), junto = fusionar(base, n, v);
    return ns === 'cuentas' && Array.isArray(junto?.lista) ? { ...junto, lista: unaPorSitio(junto.lista, n?.lista || [], v?.lista || []) } : junto;
  };
  // Una cuenta por sitio: si cada dispositivo tenía otra, queda la de la versión más nueva.
  // A quien ya tenía dos de antes en un mismo dispositivo no se le saca ninguna: la quita en Perfil.
  function unaPorSitio(l, n, v) {
    const clave = c => c.sitio + '/' + c.usuario.toLowerCase(), nuevas = new Set(n.map(clave)), quedan = new Set();
    for (const s of new Set(l.map(c => c.sitio))) {
      const tope = Math.max(1, ...[n, v].map(x => new Set(x.filter(c => c.sitio === s).map(clave)).size));
      const suyas = [...new Set(l.filter(c => c.sitio === s).map(clave))].sort((a, b) => nuevas.has(b) - nuevas.has(a));
      for (const k of suyas.slice(0, tope)) quedan.add(k);
    }
    return l.filter(c => quedan.delete(clave(c))).map(c => n.find(x => clave(x) === clave(c)) || c);
  }
  function lista(base, n, v) {
    // Pares como [intentos, aciertos]: no se pueden unir como una lista.
    if (numeros(n) && numeros(v) && [...n, ...v].some(x => x < 10000)) return n.length === v.length ? n.map((x, i) => Math.max(x, v[i])) : n;
    const sirve = c => [n, v].every(l => l.every(x => objeto(x) && x[c] != null) && new Set(l.map(x => x[c])).size === l.length);
    const campo = ['start', 'at'].find(sirve),
      id = x => (campo && objeto(x) ? String(x[campo]) : JSON.stringify(x));
    const enBase = new Map((base || []).map(x => [id(x), x])),
      enN = new Map(n.map(x => [id(x), x])),
      enV = new Map(v.map(x => [id(x), x]));
    const out = [
      ...v.filter(x => !enN.has(id(x)) && !(enBase.has(id(x)) && igual(enBase.get(id(x)), x))),
      ...n.filter(x => enV.has(id(x)) || !(enBase.has(id(x)) && igual(enBase.get(id(x)), x))).map(x => (campo ? fusionar(enBase.get(id(x)), x, enV.get(id(x))) : x)),
    ];
    const hora = x => (typeof x === 'number' ? x : Array.isArray(x) ? x.find(y => typeof y === 'number' && y > 1e12) : (x?.at ?? x?.start ?? x?.t ?? x?.day));
    return out.every(x => typeof hora(x) === 'number') ? out.map((x, i) => [x, i]).sort((a, b) => hora(a[0]) - hora(b[0]) || a[1] - b[1]).map(x => x[0]) : out;
  }

  // ---------- empaquetar ----------
  async function comprimir(x) {
    const b = new Uint8Array(await new Response(new Blob([JSON.stringify(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let s = '';
    for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
    return btoa(s);
  }
  // Con un bucle: Uint8Array.from con una función es unas diez veces más lento en archivos grandes.
  function bytes(z) {
    const s = atob(z), b = new Uint8Array(s.length);
    for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  const abrir = async z => JSON.parse(await new Response(new Blob([bytes(z)]).stream().pipeThrough(new DecompressionStream('gzip'))).text());

  // ---------- sincronizar ----------
  const CADA = 60000, // entre páginas no hace falta volver a preguntar
    ESPERA = 2000, // lo máximo que una página espera a la nube, solo si hace rato que no se sincroniza
    RATO = 30 * 60000,
    PAUSA = 30000, // después de guardar algo
    LOTE = 1.5e6;
  const HORA = 'cj-nube-at';
  // Las partidas bajadas no se suben: cada dispositivo las vuelve a pedir a Lichess y Chess.com.
  // Las de una cuenta que ya no está conectada no las pide nadie: esas viajan juntas por mes (partidas).
  // Pesan mucho y no se editan: se guardan sin copia de la última versión en común.
  const SIN_BASE = new Set(['analysis', 'archivo', '_partidas']);
  const propia = ns => ns !== 'inbox' && (ns === '_uso' || ns === '_partidas' || ns[0] !== '_');

  function montar({ base, pedir, cierre, real }) {
    const vistos = new Map(); // lo que leyó esta página: clave -> {rev, d}
    const clave = (ns, p) => ns + '\n' + p;
    const rango = ns => IDBKeyRange.bound([ns], [ns, [], []]);
    const tienda = async (modo = 'readonly') => (await base).transaction('docs', modo).objectStore('docs');
    const cuenta = async () => pedir((await tienda()).get(['_cuenta', '']));
    let cola = Promise.resolve(), reloj = 0;

    async function anotarCuenta(cambio) {
      const s = await tienda('readwrite'), fin = cierre(s.transaction), r = s.get(['_cuenta', '']);
      r.onsuccess = () => r.result && s.put({ ...r.result, ...cambio }, ['_cuenta', '']);
      await fin;
    }

    // Lo que falta subir. El uso de este dispositivo se arma por día desde su propio registro.
    async function pendientes(c) {
      const s = await tienda(), claves = await pedir(s.getAllKeys(rango('_sucio')));
      const out = [];
      let peso = 0, resto = false, uso = null;
      for (const [, ns, p] of claves) {
        if (peso > LOTE || out.length >= 200) { resto = true; break; }
        const t = await tienda(), [doc, m] = await Promise.all([pedir(t.get([ns, p])), pedir(t.get(['_sinc', ns, p]))]);
        let x = doc;
        if (ns === '_uso' && p.startsWith(c.disp + '/')) {
          uso ||= await pedir((await base).transaction('uso').objectStore('uso').getAll());
          const d = uso.filter(e => dia(e) === p.slice(c.disp.length + 1));
          x = { d, t: d.length };
        }
        const z = x ? await comprimir(x.d) : null;
        out.push({ ns, p, x, z, t: x?.t || 0, rev: m?.rev || 0 });
        peso += z?.length || 0;
      }
      return { lote: out, resto };
    }
    const dia = e => String(e.at || e.start || '').slice(0, 10) || 'sin-fecha';

    async function vuelta(c) {
      const { lote, resto } = await pendientes(c);
      const r = await real('/account/sinc', {
        method: 'POST', cache: 'no-store', keepalive: lote.reduce((n, x) => n + (x.z?.length || 0) + 400, 0) < 60000,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nac: c.nac, desde: c.desde, cambios: lote.map(({ ns, p, z, t, rev }) => ({ ns, p, z, t, rev })) }),
      });
      if (r.status === 401 || r.status === 409) await anotarCuenta({ caida: true });
      if (!r.ok) throw Object.assign(Error('cuenta ' + r.status), { status: r.status });
      const { hechos, docs, desde, mas, lleno } = await r.json();
      for (const x of docs) x.d = x.z == null ? undefined : await abrir(x.z);

      const s = await tienda('readwrite'), fin = cierre(s.transaction), llegaron = new Set();
      const enviado = new Map(lote.map(x => [clave(x.ns, x.p), x]));
      for (const [ns, p, rev] of hechos) {
        const e = enviado.get(clave(ns, p));
        s.put({ rev, base: SIN_BASE.has(ns) ? undefined : e.x?.d }, ['_sinc', ns, p]);
        // Lo que esta página conoce ya está en la cuenta, salvo que se haya juntado con algo que no leyó.
        if ((vistos.get(clave(ns, p))?.rev || 0) === e.rev) vistos.set(clave(ns, p), { rev, d: SIN_BASE.has(ns) ? undefined : e.x?.d });
        if (ns === '_uso') { s.delete(['_sucio', ns, p]); continue; }
        const a = s.get([ns, p]);
        // Si cambió mientras se subía, queda para la próxima.
        a.onsuccess = () => (a.result?.t || 0) === e.t && !!a.result === !!e.x && s.delete(['_sucio', ns, p]);
      }
      for (const { ns, p, rev, t, d } of docs) {
        if (ns === '_uso' && p.startsWith(c.disp + '/')) continue;
        const m = s.get(['_sinc', ns, p]), sucio = s.get(['_sucio', ns, p]), a = s.get([ns, p]);
        a.onsuccess = () => {
          if (m.result?.rev >= rev) return;
          s.put({ rev, base: SIN_BASE.has(ns) ? undefined : d }, ['_sinc', ns, p]);
          const aca = sucio.result ? a.result : undefined;
          if (d === undefined && aca) return; // lo borraste allá y lo cambiaste acá: queda
          if (d === undefined) s.delete([ns, p]);
          else {
            const ya = Date.now(), nueva = (aca?.t || 0) > t;
            const junto = structuredClone(!aca ? d : nueva ? juntar(ns, m.result?.base, aca.d, d) : juntar(ns, m.result?.base, d, aca.d));
            // Las páginas usan lo propio si es más nuevo que esto. La hora no puede quedar en el futuro por un reloj adelantado.
            if (objeto(junto) && 'updated' in junto) junto.updated = ya;
            if (ns === 'ajustes' && objeto(junto)) junto.t = ya;
            s.put({ d: junto, t: aca ? ya : Math.min(t, ya) }, [ns, p]);
            if (!aca || igual(junto, d)) s.delete(['_sucio', ns, p]);
          }
          llegaron.add(ns);
        };
      }
      const cc = s.get(['_cuenta', '']);
      cc.onsuccess = () => cc.result && s.put({ ...cc.result, desde, ...(llegaron.has('_partidas') && { partidas: '' }) }, ['_cuenta', '']);
      await fin;
      // Partidas de la cuenta que llegó: que se pidan sin esperar los 15 minutos.
      if (llegaron.has('cuentas')) localStorage.removeItem('cj-sync-at');
      if (lleno && !mas) throw Object.assign(Error('cuenta llena'), { status: 507 });
      return { sigue: mas || resto || docs.some(x => enviado.has(clave(x.ns, x.p))), llegaron };
    }

    // Arma los paquetes con las partidas de cuentas que no están conectadas y suma acá las que llegaron en ellos.
    // Nunca saca partidas de “inbox”. Devuelve si hay algo nuevo para subir y si llegó alguna.
    async function partidas() {
      const s = await tienda('readwrite'), fin = cierre(s.transaction), out = { subir: false, llego: false };
      const leer = ns => Promise.all([pedir(s.getAllKeys(rango(ns))), pedir(s.getAll(rango(ns)))]).then(([k, v]) => k.map((x, i) => [x[1], v[i]]));
      const [c, cantidad, doc] = await Promise.all([pedir(s.get(['_cuenta', ''])), pedir(s.count(rango('inbox'))), pedir(s.get(['cuentas', 'cuentas/main']))]);
      const d = alDia('cuentas', doc?.d) || {}, conectadas = new Set((d.lista || []).map(x => x.sitio + '/' + x.usuario.toLowerCase())),
        borradas = new Set(Object.keys(d.borradas || {}).filter(x => !conectadas.has(x)));
      const firma = n => JSON.stringify([[...conectadas].sort(), [...borradas].sort(), n]);
      if (!c || c.partidas === firma(cantidad)) return out; // nada cambió desde la última vez
      const [bajadas, guardados] = await Promise.all([leer('inbox'), leer('_partidas')]);
      const hay = new Set(bajadas.map(x => x[0])), paquetes = new Map(guardados.map(([p, x]) => [p, x.d])), tocados = new Set();
      const cuentaDe = p => p.split('/', 2).join('/');
      for (const [ruta, { d: g }] of bajadas) {
        const usuario = (g?.pgn?.match(g.me === 'w' ? /\[White "([^"]*)"\]/ : /\[Black "([^"]*)"\]/) || [])[1]?.toLowerCase();
        if (!usuario || !g.id || ruta !== 'games/' + g.id || !['Lichess', 'Chess.com'].includes(g.source) || !Number.isFinite(g.t)) continue;
        const de = g.source + '/' + usuario, p = de + '/' + new Date(g.t).toISOString().slice(0, 7);
        if (conectadas.has(de) || borradas.has(de) || paquetes.get(p)?.[g.id]) continue;
        paquetes.set(p, { ...paquetes.get(p), [g.id]: g });
        tocados.add(p);
      }
      const ya = Date.now();
      let n = cantidad;
      for (const [p, juegos] of paquetes) {
        if (borradas.has(cuentaDe(p))) { s.delete(['_partidas', p]); s.put(1, ['_sucio', '_partidas', p]); out.subir = true; continue; }
        if (tocados.has(p)) { s.put({ d: juegos, t: ya }, ['_partidas', p]); s.put(1, ['_sucio', '_partidas', p]); out.subir = true; }
        for (const g of Object.values(juegos)) if (!hay.has('games/' + g.id)) { s.put({ d: g, t: ya }, ['inbox', 'games/' + g.id]); n++; out.llego = true; }
      }
      s.put({ ...c, partidas: firma(n) }, ['_cuenta', '']);
      await fin;
      return out;
    }

    async function correr() {
      const todas = new Set();
      for (let i = 0; i < 300; i++) {
        const c = await cuenta();
        if (!c || c.caida) return { cuenta: false, llegaron: todas };
        const r = await vuelta(c);
        r.llegaron.forEach(x => todas.add(x));
        if (r.sigue) continue;
        const x = await partidas();
        if (x.llego) todas.add('inbox');
        if (!x.subir) break;
      }
      localStorage.setItem(HORA, Date.now());
      return { cuenta: true, llegaron: todas };
    }
    // Una pestaña a la vez.
    function sincronizar() {
      clearTimeout(reloj); reloj = 0;
      const x = cola.then(() => (navigator.locks ? navigator.locks.request('blundertopia-nube', correr) : correr()));
      cola = x.catch(() => {});
      return x;
    }
    const callado = () => sincronizar().catch(e => console.warn('Sin sincronizar', e));

    async function hayAlgo() {
      const c = await cuenta();
      return !!c && !c.caida && (await pedir((await tienda()).count(rango('_sucio')))) > 0;
    }
    // Al abrir la app después de un rato espera un momento a la nube, para no mostrar algo viejo.
    // Si no, abre con lo que hay y avisa si llegó algo (evento journeynube). Guardar sobre algo viejo no pisa nada: se junta (guardando).
    const lista = (async () => {
      const c = await cuenta().catch(() => null);
      if (!c || c.caida) return;
      const pasaron = Date.now() - (+localStorage.getItem(HORA) || 0);
      if (pasaron > CADA) {
        const x = callado().then(r => r?.llegaron.size && dispatchEvent(new Event('journeynube')));
        if (pasaron > RATO) await Promise.race([x, new Promise(r => setTimeout(r, ESPERA))]);
      }
      else if (await hayAlgo()) reloj ||= setTimeout(callado, 4000);
    })().catch(() => {});
    document.addEventListener('visibilitychange', async () => {
      if (document.hidden ? await hayAlgo() : (await cuenta()) && Date.now() - (+localStorage.getItem(HORA) || 0) > CADA) callado();
    });

    return {
      lista, sincronizar, cuenta,
      // navegador.js avisa lo que lee y lo que guarda.
      leido(ns, p, x, rev) { vistos.set(clave(ns, p), { rev: rev || 0, d: SIN_BASE.has(ns) ? undefined : x.d }); },
      // Dentro de la misma transacción que guarda. Si llegó algo de otro dispositivo después de que la página leyó, se junta.
      guardando(s, ns, p, x, actual, seguir) {
        if (!propia(ns)) return seguir(x);
        s.put(1, ['_sucio', ns, p]);
        const m = s.get(['_sinc', ns, p]);
        m.onsuccess = () => {
          const visto = vistos.get(clave(ns, p));
          if (x && actual && m.result && m.result.rev !== (visto?.rev || 0)) x = { ...x, d: juntar(ns, visto?.d, x.d, actual.d) };
          seguir(x);
        };
      },
      async uso(eventos) {
        const c = await cuenta();
        if (!c) return;
        const s = await tienda('readwrite'), fin = cierre(s.transaction);
        for (const d of new Set(eventos.map(dia))) s.put(1, ['_sucio', '_uso', c.disp + '/' + d]);
        await fin;
      },
      async cambio() {
        const c = await cuenta();
        if (c && !c.caida) reloj ||= setTimeout(callado, PAUSA);
      },
      // Este navegador pasa a ser de la cuenta: todo lo que ya tenía se sube y se junta con lo de ella.
      async unir({ uid, nac }) {
        const antes = await cuenta();
        if (antes && antes.uid !== uid) return false;
        if (antes?.nac === nac) { if (antes.caida) await anotarCuenta({ caida: false }); return true; }
        const disp = antes?.disp || crypto.randomUUID().slice(0, 8);
        const dias = new Set((await pedir((await base).transaction('uso').objectStore('uso').getAll())).map(dia));
        const s = await tienda('readwrite'), fin = cierre(s.transaction), k = s.getAllKeys();
        k.onsuccess = () => {
          for (const [ns, p] of k.result) if (propia(ns)) s.put(1, ['_sucio', ns, p]);
          for (const d of dias) s.put(1, ['_sucio', '_uso', disp + '/' + d]);
          s.delete(rango('_sinc'));
          s.put({ uid, nac, disp, desde: 0 }, ['_cuenta', '']);
        };
        await fin;
        return true;
      },
      // La cuenta ya no existe: lo de este navegador queda, sin cuenta.
      async soltar() {
        const s = await tienda('readwrite'), fin = cierre(s.transaction);
        s.delete(rango('_sinc')); s.delete(rango('_sucio')); s.delete(['_cuenta', '']);
        await fin;
      },
      // Al salir no queda nada tuyo en esta compu.
      async vaciar() {
        const tx = (await base).transaction(['docs', 'uso'], 'readwrite'), fin = cierre(tx);
        tx.objectStore('docs').clear(); tx.objectStore('uso').clear();
        await fin;
        const conteo = localStorage.getItem('cj-conteo'); // si no, este navegador se contaría de nuevo (navegador.js)
        localStorage.clear();
        if (conteo) localStorage.setItem('cj-conteo', conteo);
      },
    };
  }
  return { fusionar, juntar, igual, bytes, montar };
})();
if (typeof module !== 'undefined') module.exports = window.journeyNube;
