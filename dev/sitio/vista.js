// Lo que muestra un chat al pegar el enlace de un puzzle o de una partida (/puzzle/<código>, /partida/<código>): título, texto e imagen.
import '../../app/local/enlace.js';
import VISTA from './vista.bin'; // vista.cjs
const { armar, leer, leerPartida } = globalThis.journeyEnlace;
const TEXTOS = {
  es: { w: 'Juegan blancas. Encontrá la jugada correcta', b: 'Juegan negras. Encontrá la jugada correcta', d: 'La posición es de una partida real en la que se cometió un error. Se resuelve en el navegador, sin cuenta.' },
  en: { w: 'White to move. Find the right move', b: 'Black to move. Find the right move', d: 'The position comes from a real game where a mistake was made. Solve it in your browser, no account needed.' },
};
const PARTIDA = {
  es: { r: ['Derrota', 'Tablas', 'Victoria'], t: ' contra Maia, nivel ', d: 'La partida completa, jugada por jugada. Se ve en el navegador, sin cuenta.' },
  en: { r: ['Loss', 'Draw', 'Win'], t: ' against Maia, level ', d: 'The full game, move by move. Watch it in your browser, no account needed.' },
};
const esPartida = url => url.pathname.startsWith('/partida/');

/* ---------- la imagen: un PNG de 1200 x 630 con paleta ---------- */
const W = 1200, H = 630, C = 72, M = 27, TW = 520, TH = 576, TX = M + 8 * C + 48;
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
function trozo(tipo, datos) {
  const t = new Uint8Array(12 + datos.length), v = new DataView(t.buffer);
  v.setUint32(0, datos.length);
  t.set([...tipo].map(c => c.charCodeAt(0)), 4);
  t.set(datos, 8);
  let c = -1;
  for (let i = 4; i < t.length - 4; i++) c = CRC[(c ^ t[i]) & 255] ^ (c >>> 8);
  v.setUint32(t.length - 4, ~c);
  return t;
}
// tablero: las filas como en un FEN. texto: cuál de los de vista.cjs.
async function imagen(tablero, negras, texto) {
  const V = new Uint8Array(VISTA), px = new Uint8Array((W + 1) * H); // cada fila empieza con su filtro, 0
  const pegar = (de, w, h, x, y) => { for (let i = 0; i < h; i++) px.set(V.subarray(de + i * w, de + (i + 1) * w), (y + i) * (W + 1) + 1 + x); };
  const casilla = n => 768 + n * C * C;
  const T = [...tablero.replace(/\//g, '').replace(/\d/g, n => '.'.repeat(n))];
  T.forEach((c, i) => {
    const x = i & 7, y = i >> 3, oscura = (x + y) & 1, k = 'PNBRQKpnbrqk'.indexOf(c);
    pegar(casilla(k < 0 ? 24 + oscura : k * 2 + oscura), C, C, M + (negras ? 7 - x : x) * C, M + (negras ? 7 - y : y) * C);
  });
  pegar(casilla(26) + texto * TW * TH, TW, TH, TX, M);
  const cab = new Uint8Array(13);
  new DataView(cab.buffer).setUint32(0, W);
  new DataView(cab.buffer).setUint32(4, H);
  cab.set([8, 3], 8); // 8 bits, con paleta
  const datos = new Uint8Array(await new Response(new Blob([px]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  return new Blob([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), trozo('IHDR', cab), trozo('PLTE', V.subarray(0, 768)), trozo('IDAT', datos), trozo('IEND', new Uint8Array())]);
}

// /puzzle/<código>.png y /partida/<código>.png. Se arma una vez y queda guardada en Cloudflare.
export async function vistaImagen(req, env, ctx, url) {
  const codigo = url.pathname.split('/')[2].slice(0, -4), partida = esPartida(url), p = partida ? leerPartida(codigo) : leer(codigo);
  if (!p) return new Response('404', { status: 404 });
  const clave = new Request(url.origin + url.pathname), hay = await caches.default.match(clave);
  if (hay) return hay;
  if (env.FRENO && !(await env.FRENO.limit({ key: 'vista:' + req.headers.get('CF-Connecting-IP') })).success) return new Response('429', { status: 429 });
  const r = new Response(await (partida ? imagen(p.tablero, p.yo === 'b', 4 + (p.idioma === 'en')) : imagen(p.fen.split(' ')[0], p.fen.includes(' b '), (p.idioma === 'en') * 2 + p.fen.includes(' b '))), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=604800', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' } });
  ctx.waitUntil(caches.default.put(clave, r.clone()));
  return r;
}
// Agrega a la página lo que leen WhatsApp, Discord y los demás.
const conDatos = (r, aca, titulo, texto, imagen) => {
  const M = [
    ['property', 'og:type', 'website'], ['property', 'og:site_name', 'Blundertopia'], ['property', 'og:url', aca],
    ['property', 'og:title', titulo], ['property', 'og:description', texto], ['name', 'description', texto],
    ['property', 'og:image', imagen], ['property', 'og:image:width', W], ['property', 'og:image:height', H], ['name', 'twitter:card', 'summary_large_image'],
  ];
  return new HTMLRewriter().on('title', { element: e => { e.before(M.map(([a, k, v]) => `<meta ${a}="${k}" content="${v}">`).join('\n') + '\n', { html: true }); } }).transform(r);
};
// El idioma es el de quien lo compartió: los chats no dicen el suyo.
export function conVista(r, url) {
  const codigo = url.pathname.split('/')[2], partida = esPartida(url), p = partida ? leerPartida(codigo) : leer(codigo);
  if (!p) return new Response(r.body, { status: 404, headers: r.headers });
  if (partida) {
    const t = PARTIDA[p.idioma];
    return conDatos(r, url.origin + url.pathname, t.r[p.resultado] + t.t + p.nivel, t.d, url.origin + url.pathname + '.png');
  }
  return conDatos(r, url.origin + url.pathname, TEXTOS[p.idioma][p.fen.split(' ')[1]], TEXTOS[p.idioma].d, url.origin + url.pathname + '.png');
}
// La portada y las guías (buscadores.json): además, lo que lee un buscador. Cada idioma tiene su dirección y dice cuál es la otra.
export function conPagina(r, url, pag, idioma) {
  const codigo = armar({ ...pag.puzzle, idioma }), enlace = (h, d) => `<link rel="${h ? 'alternate" hreflang="' + h : 'canonical'}" href="${url.origin}${d}">`;
  const enlaces = [enlace('', pag[idioma]), enlace('es', pag.es), enlace('en', pag.en), enlace('x-default', pag.archivo === '/' ? '/' : pag.en)].join('\n');
  return new HTMLRewriter().on('title', { element: e => { e.before(enlaces + '\n', { html: true }); e.setInnerContent(pag.titulo[idioma]); } })
    .transform(conDatos(r, url.origin + pag[idioma], pag.titulo[idioma], pag.texto[idioma], `${url.origin}/puzzle/${codigo}.png`));
}
