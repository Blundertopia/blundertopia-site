// Lo que corre en Cloudflare: elegir español o inglés, encontrar los archivos compartidos y, en /account/, las cuentas (cuentas.js).
// Solo pasan por acá las páginas y lo que lista run_worker_first en wrangler.jsonc; lo demás sale directo.
import { Cuenta, cuentas } from './cuentas.js';
import { conPagina, conVista, vistaImagen } from './vista.js';
import PAGINAS from './buscadores.json'; // la portada y las guías: una dirección por idioma
export { Cuenta };
const elegido = req => /(?:^|;\s*)cj-idioma=(es|en)\b/.exec(req.headers.get('Cookie') || '')?.[1];
function idioma(req) {
  const c = elegido(req);
  if (c) return c;
  const a = (req.headers.get('Accept-Language') || '').trim().toLowerCase();
  return a && !a.startsWith('es') ? 'en' : 'es';
}
// El país lo dice Cloudflare en cada pedido. No se guarda: solo decide si el pie (app/local/v2.js) ofrece donar en Cafecito.
const argentina = req => req.cf?.country === 'AR';
// Safari (y todo navegador de iPhone) guarda congelada la página de la que te vas, con lo que tenía a medio guardar en la base,
// y las siguientes quedan esperando. Con no-store no la guarda: la cierra. Los demás navegadores lo resuelven solos.
const esSafari = req => /AppleWebKit/.test(req.headers.get('User-Agent') || '') && !/Chrome\//.test(req.headers.get('User-Agent'));
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/account/')) return cuentas(req, env, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('No', { status: 405 });
    if (url.hostname.startsWith('www.')) return Response.redirect(url.href.replace('//www.', '//'), 301);
    // En una dirección que ya dice su idioma, manda la dirección. Si la persona eligió el otro con el botón, va a la otra.
    if (PAGINAS.some(p => p.es === url.pathname + '/' || p.en === url.pathname + '/')) return Response.redirect(url.origin + url.pathname + '/' + url.search, 301);
    // /de/<nombre> es la portada con otra dirección: así el conteo de visitas muestra cuántas llegaron por ese enlace.
    const de = /^\/de\/[a-z0-9-]{1,40}\/?$/.test(url.pathname);
    const pag = PAGINAS.find(p => (de ? p.es === '/' : p.es === url.pathname || p.en === url.pathname));
    const lengua = !pag || de || url.pathname === '/' ? idioma(req) : url.pathname === pag.en ? 'en' : 'es';
    if (pag && !de && url.pathname !== '/' && elegido(req) && elegido(req) !== lengua) return new Response(null, { status: 302, headers: { Location: pag[elegido(req)] + url.search, 'Cache-Control': 'no-store' } });
    // Un puzzle o una partida compartidos: /puzzle/<código> es siempre la misma página, y .png, su vista previa.
    const compartido = /^\/(puzzle|partida)\/[^/]+$/.exec(url.pathname)?.[1];
    if (compartido && url.pathname.endsWith('.png')) return vistaImagen(req, env, ctx, url);
    if (url.pathname === '/puzzle/') return Response.redirect(url.origin + '/tools/puzzles/', 302);
    if (url.pathname === '/partida/') return Response.redirect(url.origin + '/tools/warmup/', 302);
    const ruta = pag ? pag.archivo : compartido ? `/${compartido}/` : url.pathname.replace(/\/index\.html$/, '/');
    const pagina = ruta.endsWith('/'), safari = pagina && esSafari(req), headers = new Headers(req.headers);
    // Sin esto, «no cambió» le haría usar la copia que ya tenía.
    if (safari) for (const h of ['If-None-Match', 'If-Modified-Since']) headers.delete(h);
    const buscar = p => env.ASSETS.fetch(new Request(new URL(p, url.origin), { method: req.method, headers }));
    let r;
    if (lengua === 'en' && !ruta.startsWith('/_en/')) {
      r = await buscar('/_en' + ruta);
      // /tools/review pasa a /tools/review/, sin mostrar /_en.
      if (r.status >= 300 && r.status < 400 && r.status !== 304) return Response.redirect(new URL(new URL(r.headers.get('Location'), url).pathname.replace(/^\/_en/, '') + url.search, url), 307);
    }
    if (!r || r.status === 404) r = await buscar(ruta);
    for (let p = ruta.split('/').slice(1); r.status === 404 && p.length && p[0] !== 'shared'; p = p.slice(1)) r = await buscar('/shared/' + p.join('/'));
    if (r.status === 404) return new Response('404', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    // La misma dirección da una versión u otra: que el navegador pregunte siempre.
    r = new Response(r.body, r);
    r.headers.set('Vary', 'Cookie, Accept-Language');
    // Los buscadores muestran solo blundertopia.com, no la dirección provisoria.
    if (url.hostname.endsWith('.workers.dev')) r.headers.set('X-Robots-Tag', 'noindex');
    if (compartido || de) r.headers.set('X-Robots-Tag', 'noindex');
    if (safari) r.headers.set('Cache-Control', 'no-store');
    else if (pagina || /\.(json|gz)$/.test(ruta) || ruta === '/sound.js') r.headers.set('Cache-Control', 'private, no-cache');
    if (pagina && r.status === 200 && argentina(req)) r = new HTMLRewriter().on('html', { element: e => { e.setAttribute('data-pais', 'AR'); } }).transform(r);
    return compartido ? conVista(r, url) : pag && r.status === 200 ? conPagina(r, url, pag, lengua) : r;
  },
};
