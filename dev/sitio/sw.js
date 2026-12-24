// La app instalada (celular o compu) sin conexión. La registra app/local/navegador.js solo si se abrió desde el ícono:
// para quien entra desde el navegador no cambia nada.
// - Con conexión todo se sigue pidiendo a internet, así que después de publicar se ve siempre lo último.
// - Se guarda una copia del sitio, que se usa si no hay conexión o tarda demasiado. Cada publicación cambia este archivo
//   (la lista de abajo la completa armar.cjs) y el navegador baja de nuevo solo lo que cambió.
// - Maia pesa mucho: se guarda la primera vez que se usa y no se vuelve a bajar mientras sea la misma.
// Las cuentas (/account/) y tus datos (IndexedDB) no pasan por acá.
const ARCHIVOS = {/*ARCHIVOS*/}; // dirección -> huella; las de lo pesado empiezan con «!»
const PAGINAS = {/*PAGINAS*/}; // /en/guides/... -> /_en/guias/...
const L = new URL(location).searchParams.get('l') === 'en' ? 'en' : 'es', ESPERA = 5000;
const huella = d => ARCHIVOS[d].replace('!', ''), pesado = d => ARCHIVOS[d][0] === '!', clave = d => '/guardado/' + huella(d);
const copias = caches.open('blundertopia');

// La misma búsqueda que trabajador.js: primero en el idioma, después el original y después app/shared.
function buscar(ruta) {
  if (PAGINAS[ruta]) return PAGINAS[ruta];
  ruta = ruta.replace(/^\/(puzzle|partida)\/[^/.]+$/, '/$1/');
  const p = ruta.split('/').slice(1);
  return [...(L === 'en' ? ['/_en' + ruta] : []), ruta, ...p.map((_, i) => '/shared/' + p.slice(i).join('/'))].find(d => Object.hasOwn(ARCHIVOS, d));
}
// Guarda solo si es la versión de esta lista: mientras se publica puede llegar todavía un archivo anterior.
async function guardar(d, r) {
  if (!r.ok) throw Error(d + ': ' + r.status);
  const b = await r.arrayBuffer();
  const bien = d.endsWith('/') ? new TextDecoder().decode(b).includes(`<!--${huella(d)}-->`)
    : [...new Uint8Array(await crypto.subtle.digest('SHA-1', b))].map(x => x.toString(16).padStart(2, '0')).join('').startsWith(huella(d));
  if (!bien) throw Error(d + ': no es la versión esperada');
  const h = new Headers(r.headers);
  h.delete('Content-Encoding'); // ya viene descomprimido
  h.delete('Vary');
  h.set('Content-Length', b.byteLength);
  await (await copias).put(clave(d), new Response(b, { headers: h }));
}
// Sin cookies y en español: las direcciones que cambian con el idioma dan la original, y /_en/ es siempre inglés.
// /puzzle/ y /partida/ solas llevan a otra página: las de lo compartido se piden con un código válido, que no se ve.
const VALIDOS = { '/puzzle/': '/puzzle/HQ-Z7yxUFCznmambZoZmdnZoIhAQAAAAQzXqBoIJ9wu82A', '/partida/': '/partida/CNgEve8kEBQA79eJuphmZmR2ZwIAAAAwIRUDCwoLBQ4ZI1CL' };
const pedir = d => fetch(VALIDOS[d] || d, { cache: 'no-cache', credentials: 'omit', headers: { 'Accept-Language': 'es' } });

// Si algo falla no se instala, queda la copia anterior y se sigue la próxima vez desde donde quedó.
addEventListener('install', e => e.waitUntil((async () => {
  const c = await copias, hay = new Set((await c.keys()).map(r => new URL(r.url).pathname));
  const faltan = Object.keys(ARCHIVOS).filter(d => !pesado(d) && !hay.has(clave(d)) && (L === 'en' ? !Object.hasOwn(ARCHIVOS, '/_en' + d) : !d.startsWith('/_en/')));
  // Las páginas van de a una por segundo: Cloudflare frena a quien pide más de 20 en 10 segundos, y también se frenaría lo que abras mientras tanto.
  const paginas = faltan.filter(d => d.endsWith('/')), resto = faltan.filter(d => !d.endsWith('/'));
  await Promise.all([...[0, 1, 2, 3].map(async () => {
    for (let d; (d = resto.shift());) await guardar(d, await pedir(d));
  }), (async () => {
    for (const d of paginas) {
      await guardar(d, await pedir(d));
      await new Promise(ok => setTimeout(ok, 1000));
    }
  })()]);
  await skipWaiting();
})()));
addEventListener('activate', e => e.waitUntil((async () => {
  await clients.claim();
  const c = await copias, valen = new Set(Object.keys(ARCHIVOS).map(clave));
  for (const r of await c.keys()) if (!valen.has(new URL(r.url).pathname)) await c.delete(r);
})()));

addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/account/')) return;
  const d = buscar(u.pathname);
  if (d) e.respondWith(responder(e, d, u.searchParams.get('v') || ''));
});
async function responder(e, d, v) {
  const copia = () => copias.then(c => c.match(clave(d)));
  // Lo pesado, y los js y css pedidos con la misma huella que la copia, no hace falta pedirlos.
  if (pesado(d) || v.startsWith(huella(d))) {
    const x = await copia();
    if (x) return x;
  }
  if (pesado(d)) {
    const r = await pedir(d);
    if (r.ok) e.waitUntil(guardar(d, r.clone()).catch(x => console.warn('Sin guardar', x)));
    return r;
  }
  const red = fetch(e.request);
  red.catch(() => {});
  let reloj;
  const tarda = new Promise(ok => (reloj = setTimeout(ok, ESPERA)));
  try {
    return (await Promise.race([red, tarda])) || (await copia()) || (await red);
  } catch (x) {
    const c = await copia();
    if (c) return c;
    throw x;
  } finally {
    clearTimeout(reloj);
  }
}
