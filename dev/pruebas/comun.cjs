// Lo que comparten las pruebas en el navegador (sitio.cjs y flujos.cjs): el servidor, y qué se revisa en una pantalla.
const { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const PUERTO = 8791;
// Con SITIO=http://... usa uno ya abierto. Si no, abre el sitio igual que en Cloudflare y lo cierra al terminar.
// No se pueden abrir dos a la vez: cada uno rearma la carpeta sitio/.
async function conServidor(hacer) {
  if (process.env.SITIO) return hacer(process.env.SITIO);
  const S = 'http://localhost:' + PUERTO, datos = fs.mkdtempSync(path.join(os.tmpdir(), 'sitio-'));
  // Uno que quedó abierto contestaría en lugar del nuevo, justo mientras se rearma la carpeta.
  if (await fetch(S).catch(() => null)) throw Error(`Ya hay un servidor en ${S}: cerrarlo, o usarlo con SITIO=${S}`);
  const w = spawn('npx', ['wrangler', 'dev', '--port', String(PUERTO), '--local-protocol', 'http', '--persist-to', datos], { cwd: path.resolve(__dirname, '../..'), detached: true, stdio: 'ignore' });
  try {
    for (let i = 0; !(await fetch(S).then(r => r.ok).catch(() => false)); i++) {
      if (i > 90) throw Error('wrangler no arrancó');
      await new Promise(r => setTimeout(r, 1000));
    }
    return await hacer(S);
  } finally {
    try { process.kill(-w.pid); } catch {}
    for (let i = 0; i < 50 && (await fetch(S).catch(() => null)); i++) await new Promise(r => setTimeout(r, 100));
    fs.rmSync(datos, { recursive: true, force: true });
  }
}
const OTRO = {
  // Palabras que delatan un texto sin traducir. Los nombres propios y las aperturas no cuentan.
  en: /[¿¡ñ]|\b(que|del|los|las|una|partidas?|jugadas?|jugada|para|con|sin|tus?|más|error(es)? graves?|blancas|negras|siguiente|volver|cargando|ganad[ao]s?|perdid[ao]s?|tablas|apertura|medio juego|desde|cuando|puede|todavía|lunes|martes|enero|hoy|ayer)\b/i,
  es: /\b(the|your|you|with|games?|moves?|loading|openings?|white|black|next|back|settings|play|blunders?|mistakes?|please|today|yesterday)\b/i,
};
// Corre en la página. Mira también dentro de los shadow DOM (la barra de arriba y la guía).
function mirar() {
  const nodos = [], textos = [];
  const visible = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  (function bajar(raiz) {
    for (const e of raiz.querySelectorAll('*')) {
      if (/^(SCRIPT|STYLE|OPTION|NOSCRIPT)$/.test(e.tagName)) continue;
      if (e.shadowRoot) bajar(e.shadowRoot);
      if (!visible(e)) continue;
      nodos.push(e);
      const t = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data.trim()).filter(Boolean).join(' ');
      if (t) textos.push([t, e]);
      for (const a of ['aria-label', 'title', 'placeholder', 'alt']) if (e.getAttribute(a)) textos.push([e.getAttribute(a), e]);
      if (e.tagName === 'SELECT') for (const o of e.options) textos.push([o.text, e]);
    }
  })(document);
  const W = document.documentElement.clientWidth, recorta = e => { for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX) && p !== document.body && p !== document.documentElement) return true; return false; };
  const de = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/)[0] : '');
  return {
    ancho: document.documentElement.scrollWidth - W,
    salidos: nodos.filter(e => { const r = e.getBoundingClientRect(); return r.width > 2 && (r.right > W + 2 || r.left < -2) && !recorta(e) && getComputedStyle(e).position !== 'fixed'; }).slice(0, 3).map(de),
    textos: textos.map(([t, e]) => [t, de(e), !!e.closest('[lang]:not(html),.marca,pre,textarea')]),
    sinNombre: nodos.filter(e => /^(BUTTON|A)$/.test(e.tagName) && !e.closest('[aria-hidden=true]') && !e.textContent.trim() && !e.getAttribute('aria-label') && !e.title && !e.querySelector('img[alt]:not([alt=""]),svg[aria-label]')).map(de),
    imagenes: [...document.images].filter(i => i.complete && !i.naturalWidth && i.getAttribute('src')).map(i => i.getAttribute('src')),
    enlaces: nodos.filter(e => e.tagName === 'A' && e.href).map(e => e.href),
    cuerpo: (document.body.innerText || '').trim().length,
  };
}

// Textos rotos o en el otro idioma que se ven ahora mismo.
const textosMal = (x, idioma) =>
  x.textos.flatMap(([t, e, propio]) => [
    ...(/\b(undefined|NaN|Infinity)\b|\[object |\{\d\}|\bnull\b/.test(t) ? [`TEXTO ROTO «${t.slice(0, 80)}» en ${e}`] : []),
    ...(!propio && OTRO[idioma].test(t.replace(/chess-openings|Mar del Plata/, '')) ? [`IDIOMA «${t.slice(0, 80)}» en ${e}`] : []),
  ]);
// NAVEGADOR=firefox o webkit (Safari): solo donde Playwright los tiene instalados, como en GitHub. Firefox no imita celulares.
const NAVEGADOR = process.env.NAVEGADOR || 'chromium';
const abrirNav = () => require('playwright')[NAVEGADOR].launch();
// Los sorteos de la página (color, puzzle, posición) salen siempre iguales para el mismo recorrido: una falla se puede repetir.
// AZAR=otra cosa cambia todos los sorteos. La cuenta de páginas abiertas evita que se repitan los identificadores.
const sembrar = (contexto, nombre) =>
  contexto.addInitScript(texto => {
    let vez = 0;
    try { vez = +sessionStorage.getItem('prueba-vez') || 0; sessionStorage.setItem('prueba-vez', vez + 1); } catch {}
    let s = 2166136261;
    for (const c of texto + '/' + vez) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
    Math.random = () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, nombre + (process.env.AZAR || ''));
// El Firefox de las pruebas a veces muere (violación de memoria del navegador) al salir de una página con el motor andando.
// Solo en ese caso, y una vez por página o recorrido, se empieza de nuevo. Queda anotado: si pasa dos veces seguidas, es una falla.
const seCerro = e => NAVEGADOR === 'firefox' && /^page\.goto: Page crashed/.test(e.message);
const avisarCierre = donde => console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : '! '}Firefox se cerró solo al cambiar de página: ${donde}. Se repite una vez.`);

module.exports = { seCerro, avisarCierre, NAVEGADOR, sembrar, abrirNav, conServidor, OTRO, mirar, textosMal };
