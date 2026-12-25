// Arma sitio/, la carpeta que se publica en internet. La corre solo `wrangler deploy` (ver wrangler.jsonc).
//   node dev/sitio/armar.cjs
// - app/ va en la raíz y app-en/ en /_en/. dev/sitio/trabajador.js elige la página según el idioma.
// - Los js y css se achican (esbuild, que ya viene con wrangler) y los que van seguidos en una página se juntan en uno. app/ no cambia.
// - Cada página carga antes que nada local/navegador.js, que guarda todo en el navegador en vez del servidor local, y local/nube.js, que lo sincroniza si hay cuenta.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), esbuild = require('esbuild');
const raiz = path.resolve(__dirname, '../..'), app = path.join(raiz, 'app'), ingles = path.join(raiz, 'app-en'), sitio = path.join(raiz, 'sitio');
// En Cloudflare, si falla una prueba rápida no se publica: queda la versión anterior.
if (process.env.WORKERS_CI) require('node:child_process').execFileSync(process.execPath, [path.join(raiz, 'dev/pruebas/todo.cjs'), 'rapido'], { stdio: 'inherit' });
fs.rmSync(sitio, { recursive: true, force: true });
fs.cpSync(app, sitio, { recursive: true });
fs.cpSync(ingles, path.join(sitio, '_en'), { recursive: true });
const lista = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? lista(path.join(d, e.name)) : [path.join(d, e.name)]));
const huella = f => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex').slice(0, 10);

// Sacar espacios, comentarios y nombres largos de adentro. Los nombres que comparten los scripts de una página quedan igual.
const achicar = (t, loader = 'js') => esbuild.transformSync(t, { loader, minify: true, charset: 'utf8', legalComments: 'none' }).code.trim();
const ajeno = f => /[\\/](shared[\\/](?!chess\.js$)|licencias[\\/])/.test(f) || /\.min\.js$/.test(f);
for (const f of lista(sitio)) if (/\.(js|css)$/.test(f) && !ajeno(f)) fs.writeFileSync(f, achicar(fs.readFileSync(f, 'utf8'), path.extname(f).slice(1)));
// Un css que trae a otros los lleva adentro: si no, el navegador recién los pide cuando termina de bajar el primero.
for (const f of lista(sitio).filter(f => f.endsWith('.css')))
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/@import\s*(?:url\()?["']?(\/[^"')?]+)[^;]*;/g, (_, u) => fs.readFileSync(path.join(sitio, u), 'utf8')));
const version = d => '?v=' + huella(path.join(sitio, d));
// Los que van seguidos en la página, en un solo archivo y en el mismo orden. Los que usan casi todas las páginas (COMUNES) van
// por separado, para que la siguiente página ya los tenga guardados.
const COMUNES = new Set(['shared/chess', 'local/shim', 'local/directory', 'local/v2', 'local/explain', 'local/dia', 'sound', 'board', 'local/ink', 'local/guia', 'local/wood', 'local/accuracy'].map(n => '/' + n + '.js'));
const juntos = new Map();
function juntar(html) {
  const uno = (tag, ext, partes) => {
    const id = partes.join('\n');
    if (!juntos.has(id)) {
      const d = `${partes.some(p => p.startsWith('/_en/')) ? '/_en' : ''}/juntos/${crypto.createHash('sha1').update(id).digest('hex').slice(0, 8)}.${ext}`, f = path.join(sitio, d);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      const t = partes.map(p => fs.readFileSync(path.join(sitio, p), 'utf8'));
      if (ext === 'js' && t.some(x => /^["']use strict/.test(x))) throw Error('«use strict» suelto: valdría para todos los que van juntos: ' + id);
      fs.writeFileSync(f, ext === 'js' ? achicar(t.join('\n;')) : t.join('\n'));
      juntos.set(id, d);
    }
    return tag(juntos.get(id) + version(juntos.get(id)));
  };
  const serie = (html, re, ext, tag) => html.replace(new RegExp(`(?:${re}\\s*){2,}`, 'g'), m => {
    const grupos = [];
    for (const [, d] of m.matchAll(new RegExp(re, 'g'))) {
      const solo = COMUNES.has(d.replace(/^\/_en/, ''));
      if (solo || !grupos.length || grupos.at(-1).solo) grupos.push({ solo, partes: [] });
      grupos.at(-1).partes.push(d);
    }
    return grupos.map(g => (g.partes.length > 1 ? uno(tag, ext, g.partes) : tag(g.partes[0] + version(g.partes[0])))).join('');
  });
  html = serie(html, '<script src="([^"?]+)\\?v=[^"]*"></script>', 'js', d => `<script src="${d}"></script>`);
  return serie(html, '<link rel="stylesheet" href="([^"?]+)\\?v=[^"]*">', 'css', d => `<link rel="stylesheet" href="${d}">`);
}

// v1.1.N, con N = cuántos commits hay hasta este: sube solo con cada publicación. Si el historial vino recortado, se completa.
// A la cuenta se le suman los 101 commits del repositorio anterior, para que el número siga subiendo.
// Si no se puede contar, no se muestra ninguna: mejor eso que un número equivocado.
const VERSION = (() => {
  const git = (...a) => require('node:child_process').execFileSync('git', ['-c', 'safe.directory=*', ...a], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    if (git('rev-parse', '--is-shallow-repository') === 'true') git('fetch', '--unshallow', 'origin', git('rev-parse', 'HEAD'));
    return 'v1.1.' + (101 + +git('rev-list', '--count', 'HEAD'));
  } catch {
    console.log('Sin número de versión: no se pudo leer el historial');
    return '';
  }
})();
const COLOR = '#141815'; // el fondo de la app
const buscadores = require('./buscadores.json');

// Los archivos grandes compartidos están una sola vez en app/shared (igual que en dev/servidor/main.go).
function compartido(rel) {
  const p = rel.split('/');
  for (let i = 0; i < p.length; i++) if (fs.existsSync(path.join(app, 'shared', ...p.slice(i)))) return '/shared/' + p.slice(i).join('/');
  return null;
}
// Qué puede correr y a dónde puede conectarse cada página. Los scripts escritos en la página van por su huella:
// si un archivo importado o el nombre de un rival trae código escondido, el navegador no lo corre.
// static.cloudflareinsights.com es el contador de visitas: Cloudflare agrega su script a cada página al servirla.
function conPolitica(html) {
  const huellas = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(m => !/\bsrc=/.test(m[1]) && m[2].trim())
    .map(m => `'sha256-${crypto.createHash('sha256').update(m[2].replace(/\r\n?/g, '\n')).digest('base64')}'`);
  const p = `default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://static.cloudflareinsights.com ${huellas.join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://lichess.org https://api.chess.com; object-src 'none'; base-uri 'none'; form-action 'self'`;
  // Va antes que cualquier script. Las páginas sin <head> escrito lo llevan después de <html> o del doctype.
  const donde = [/<head\b[^>]*>/i, /<html\b[^>]*>/i, /^\s*<!doctype[^>]*>/i].find(r => r.test(html));
  if (!donde) throw Error('Página sin <head>, <html> ni doctype: no puede llevar la política de seguridad');
  return html.replace(donde, m => m + `<meta http-equiv="Content-Security-Policy" content="${p}">`);
}
for (const f of lista(sitio).filter(f => f.endsWith('.html'))) {
  const en = f.startsWith(path.join(sitio, '_en') + path.sep), dir = path.posix.dirname(path.relative(en ? path.join(sitio, '_en') : sitio, f).split(path.sep).join('/'));
  let html = fs.readFileSync(f, 'utf8').replace(/((?:<script\b[^>]*\bsrc|<link\b[^>]*\bhref)=["'])([^"'?:]+\.(?:js|css))(?:\?v=[^"']*)?(["'])/g, (_, a, url, z) => {
    const rel = url.startsWith('/') ? url.slice(1) : path.posix.normalize(path.posix.join(dir, url));
    // En inglés, el archivo traducido va con su propia dirección: así no pasa por el trabajador.
    if (en && fs.existsSync(path.join(ingles, rel))) return a + '/_en/' + rel + version('/_en/' + rel) + z;
    if (fs.existsSync(path.join(app, rel))) return a + '/' + rel + version('/' + rel) + z;
    const c = compartido(rel);
    if (!c) return _; // un ejemplo dentro de un comentario; dev/pruebas/syntax.test.cjs revisa que no falte nada
    return a + c + version(c) + z;
  });
  if (en) html = html.replace(/href="(\/guias\/[^"]*\/)"/g, (_, d) => `href="${buscadores.find(p => p.es === d).en}"`);
  const antes = html, web = ['nube.js', 'navegador.js'].map(n => {
    const d = (en && fs.existsSync(path.join(ingles, 'local', n)) ? '/_en' : '') + '/local/' + n;
    return `<script src="${d}${version(d)}"></script>`;
  }).join('');
  html = html.replace(/<script\b[^>]*\bsrc="[^"]*\/local\/shim\.js/, m => web + m);
  if (html === antes && /\/local\//.test(html) && !/classic\.html$/.test(f)) console.log('Sin base de datos: ' + path.relative(sitio, f));
  html = juntar(html).replace(/(<script(?![^>]*\b(?:src|type)=)[^>]*>)([\s\S]*?)(<\/script>)/g, (_, a, t, z) => a + achicar(t) + z);
  // Para agregarla a la pantalla de inicio.
  html = html.replace(/<title>/i, m => `<link rel="manifest" href="${en ? '/_en' : ''}/manifest.webmanifest"><link rel="apple-touch-icon" href="/local/iconos/apple.png"><meta name="theme-color" content="${COLOR}">` + m);
  fs.writeFileSync(f, conPolitica(html));
}
// La app instalable: nombre e ícono en el celular (manifest) y uso sin conexión (sw.js).
for (const [d, lang, description] of [['', 'es', buscadores[0].texto.es], ['_en', 'en', buscadores[0].texto.en]])
  fs.writeFileSync(path.join(sitio, d, 'manifest.webmanifest'), JSON.stringify({
    id: '/', start_url: '/', scope: '/', name: 'Blundertopia', short_name: 'Blundertopia', lang, description, display: 'standalone', background_color: COLOR, theme_color: COLOR, categories: ['games', 'education'],
    icons: [['192', '192x192', 'any'], ['512', '512x512', 'any'], ['maskable', '512x512', 'maskable']].map(([n, sizes, purpose]) => ({ src: `/local/iconos/${n}.png`, sizes, type: 'image/png', purpose })),
  }));
{
  const PESADO = 5e6, archivos = {};
  for (const f of lista(sitio).sort()) {
    const d = '/' + path.relative(sitio, f).split(path.sep).join('/').replace(/(^|\/)index\.html$/, '$1'), h = huella(f);
    archivos[d] = (fs.statSync(f).size > PESADO ? '!' : '') + h;
    // La página lleva su huella: así sw.js sabe si recibió la última.
    // También lleva la versión que muestra el pie (app/local/v2.js). Va después de la huella: publicar no obliga a bajar de nuevo lo que no cambió.
    if (d.endsWith('/')) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/<html\b/i, m => m + (VERSION && ` data-version="${VERSION}"`)) + `<!--${h}-->`);
  }
  const paginas = Object.fromEntries(buscadores.map(p => [p.en, '/_en' + p.archivo]));
  fs.writeFileSync(path.join(sitio, 'sw.js'), fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8').replace('{/*ARCHIVOS*/}', () => JSON.stringify(archivos)).replace('{/*PAGINAS*/}', () => JSON.stringify(paginas)));
}
// Cloudflare no acepta archivos de más de 25 MB.
for (const f of lista(sitio)) if (fs.statSync(f).size > 25 * 1024 * 1024) throw Error('Pesa más de 25 MB: ' + path.relative(sitio, f));
fs.copyFileSync(path.join(__dirname, '_headers'), path.join(sitio, '_headers'));
// Lo que leen los buscadores: la portada y las guías, en los dos idiomas.
const ORIGEN = 'https://blundertopia.com';
fs.writeFileSync(path.join(sitio, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${ORIGEN}/sitemap.xml\n`);
fs.writeFileSync(path.join(sitio, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${buscadores.flatMap(p => [p.es, p.en].map(d =>
  `<url><loc>${ORIGEN}${d}</loc>${['es', 'en'].map(k => `<xhtml:link rel="alternate" hreflang="${k}" href="${ORIGEN}${p[k]}"/>`).join('')}</url>`)).join('\n')}\n</urlset>\n`);
// Qué commit está publicado: blundertopia.com/version.json. Lo mira dev/pruebas/en-vivo.cjs después de publicar.
fs.writeFileSync(path.join(sitio, 'version.json'), JSON.stringify({ commit: process.env.WORKERS_CI_COMMIT_SHA || 'local', version: VERSION }));
console.log('Listo: sitio/ (' + lista(sitio).length + ' archivos)');
