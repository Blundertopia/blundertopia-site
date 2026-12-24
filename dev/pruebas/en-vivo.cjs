// Revisa el sitio publicado, sin tocar datos de nadie: solo lee.
//   node dev/pruebas/en-vivo.cjs
//   COMMIT=<sha>      antes espera a que ese commit sea el publicado (hasta 15 minutos)
//   SITIO=http://...  otro sitio, por ejemplo una vista previa
// Mira que abran las páginas en los dos idiomas, que exista cada js y css que piden, y que respondan las cuentas.
const fs = require('node:fs'), path = require('node:path');
const SITIO = (process.env.SITIO || 'https://blundertopia.com').replace(/\/$/, ''), { COMMIT } = process.env;
// 429 es el freno de Cloudflare a muchos pedidos juntos, no un error: por eso van de a uno, con una pausa.
const espera = ms => new Promise(r => setTimeout(r, ms));
const pedir = (ruta, idioma = 'es') => fetch(new URL(ruta, SITIO), { headers: { 'Accept-Language': idioma }, signal: AbortSignal.timeout(20000) });
// Un corte de un segundo en la red no es un error del sitio: se prueba tres veces.
async function firme(ruta, idioma) {
  await espera(150);
  for (let i = 1; ; i++) {
    try {
      const r = await pedir(ruta, idioma);
      if ((r.status < 500 && r.status !== 429) || i === 3) return r;
    } catch (e) { if (i === 3) throw e; }
    await espera(i * 10000);
  }
}
const publicado = () => pedir('/version.json').then(r => (r.ok ? r.json() : {})).then(v => v.commit, () => undefined);

(async () => {
  if (COMMIT) {
    const fin = Date.now() + 15 * 60e3;
    let v;
    while ((v = await publicado()) !== COMMIT) {
      if (Date.now() > fin) throw Error(`Sigue publicado ${v || 'otro commit'} y no ${COMMIT}. Mirar si falló la publicación en Cloudflare.`);
      await espera(10000);
    }
    console.log('Publicado: ' + COMMIT);
  }
  const mal = [], archivos = new Set();
  const herramientas = fs.readdirSync(path.join(__dirname, '../../app/tools')).filter(t => fs.existsSync(path.join(__dirname, '../../app/tools', t, 'index.html')));
  const paginas = ['/', '/connect/', '/profile/', '/creditos/', '/privacy/', '/terms/', '/secciones/', ...herramientas.map(t => `/tools/${t}/`)];
  for (const idioma of ['es', 'en']) for (const p of paginas) {
    const r = await firme(p, idioma), html = await r.text();
    if (r.status !== 200) { mal.push(`${p} (${idioma}): ${r.status}`); continue; }
    if (/<html/.test(html) && !new RegExp(`<html[^>]*lang="?${idioma}`).test(html)) mal.push(`${p} (${idioma}): está en otro idioma`);
    if (!html.includes('Content-Security-Policy')) mal.push(`${p} (${idioma}): sin política de seguridad`);
    for (const m of html.replace(/<!--[\s\S]*?-->|(<script\b[^>]*>)[\s\S]*?(?=<\/script>)/g, '$1').matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)) {
      const u = new URL(m[1], new URL(p, SITIO));
      if (u.origin === new URL(SITIO).origin) archivos.add(u.pathname + u.search);
    }
  }
  // Las direcciones que leen los buscadores dicen su idioma sin que nadie lo pida.
  const mapa = await (await firme('/sitemap.xml')).text();
  for (const p of require('../sitio/buscadores.json')) for (const idioma of ['es', 'en']) {
    const r = await firme(p[idioma], idioma === 'es' || p.es === '/' ? 'es' : 'en'), html = await r.text();
    if (r.status !== 200 || !new RegExp(`<html[^>]*lang="${idioma}"`).test(html)) mal.push(`${p[idioma]}: ${r.status}, o en otro idioma`);
    if (!html.includes(`rel="canonical" href="${new URL(p[idioma], SITIO)}"`)) mal.push(`${p[idioma]}: sin dirección canónica`);
    if (!mapa.includes(`<loc>https://blundertopia.com${p[idioma]}</loc>`)) mal.push(`${p[idioma]}: falta en sitemap.xml`);
  }
  if (!archivos.size) mal.push('Las páginas no piden ningún archivo');
  for (const a of archivos) {
    const r = await firme(a);
    await r.arrayBuffer();
    if (r.status !== 200) mal.push(`${a}: ${r.status}`);
  }
  const cuenta = await firme('/account/yo');
  if (cuenta.status !== 200 || typeof (await cuenta.json().catch(() => ({}))).activo !== 'boolean') mal.push(`/account/yo: ${cuenta.status}`);
  console.log(mal.length ? mal.join('\n') + `\nFallaron ${mal.length}` : `OK: ${paginas.length} páginas en dos idiomas, ${archivos.size} archivos y las cuentas`);
  process.exitCode = mal.length ? 1 : 0;
})().catch(e => { console.log(e.message); process.exitCode = 1; });
