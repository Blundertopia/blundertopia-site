// Encuentra los textos de una página o de un script. Cada parte es { a, b, es, tipo }: el tramo [a, b) del archivo y lo que dice.
// En una plantilla, lo que va entre ${ } queda como {0}, {1}... para que el inglés pueda cambiar el orden.
const acorn = require('./acorn.cjs');
const ATR = /(\b(?:title|aria-label|placeholder|alt|data-tip|label|content)=)(["'])([^]*?)\2/g;
const letras = s => /[a-záéíóúñüª]/i.test(s.replace(/\{\d+\}/g, '').replace(/&#?\w+;/g, ''));

// Parte un trozo de HTML en textos y atributos visibles; `base` es la posición donde empieza.
function html(src, base, sumar) {
  const re = /<!--[^]*?-->|<style\b[^]*?<\/style>|<script\b[^]*?<\/script>|<\/?[a-z][\w-]*(?:"[^"]*"|'[^']*'|[^<>"'])*>/gi;
  let i = 0, m;
  const texto = (a, b) => {
    const t = src.slice(a, b), l = t.length - t.trimStart().length, r = t.trimEnd().length;
    if (letras(t)) sumar(base + a + l, base + a + r, t.trim(), 'html');
  };
  while ((m = re.exec(src))) {
    texto(i, m.index);
    i = re.lastIndex;
    if (/^<(style|script|!)/i.test(m[0])) continue;
    if (/^<meta/i.test(m[0]) && !/description/.test(m[0])) continue;
    for (const x of m[0].matchAll(ATR)) if (letras(x[3])) { const a = m.index + x.index + x[1].length + 1; sumar(base + a, base + a + x[3].length, x[3], 'atr'); }
  }
  texto(i, src.length);
}

const NOARG = /^(querySelector(All)?|getElementById|closest|matches|addEventListener|removeEventListener|getAttribute|setProperty|removeAttribute|hasAttribute|toggleAttribute|createElement(NS)?|\$\$?|\$1|qs|qsa|byId|el|add|remove|toggle|contains|fetch|require|RegExp|getContext|importScripts|Worker|dispatchEvent|removeProperty|getPropertyValue|use|doc|collection|getItem|setItem|removeItem|postMessage|play|log|matchMedia)$/;
const NOATR = new Set(['class', 'id', 'type', 'href', 'src', 'style', 'role', 'd', 'fill', 'stroke', 'viewBox', 'name', 'value']);

function js(src, base, sumar, avisar) {
  let ast;
  const op = { ecmaVersion: 'latest', allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true };
  try { ast = acorn.parse(src, { ...op, sourceType: 'script' }); } catch { ast = acorn.parse(src, { ...op, sourceType: 'module' }); }
  const ver = (n, p, k, abuelo) => {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'Literal' && typeof n.value === 'string') {
      const clave = (p.type === 'Property' && k === 'key') || (p.type === 'MemberExpression' && k === 'property') || p.type === 'SwitchCase' || (p.type === 'BinaryExpression' && /^(==|===|!=|!==|in)$/.test(p.operator)) || p.type === 'ImportDeclaration';
      if (clave) {
        // Una comparación con un texto visible se traduce igual que el texto.
        if (/^(Binary|SwitchCase)/.test(p.type)) sumar(base + n.start + 1, base + n.end - 1, src.slice(n.start + 1, n.end - 1), 'clave', [], src[n.start]);
        return void avisar(n.value);
      }
      if (p.type === 'ExpressionStatement') return;
      if (p.type === 'CallExpression' && k === 'arguments') {
        const f = p.callee.type === 'MemberExpression' ? p.callee.property.name : p.callee.name;
        if (NOARG.test(f || '')) return;
        if (f === 'setAttribute' && p.arguments[0] === n) return;
        if (f === 'setAttribute' && NOATR.has(p.arguments[0].value)) return;
      }
      if (p.type === 'NewExpression' && /^(Worker|RegExp|URL|Event|CustomEvent)$/.test(p.callee.name)) return;
      if (!letras(n.value)) return;
      if (/<\/?[a-z][^]*>/i.test(n.value) || /^[^<]*="[^"]*$/.test(n.value)) {
        // HTML armado con comillas: se trabaja sobre el texto tal como está escrito.
        return html(src.slice(n.start + 1, n.end - 1), base + n.start + 1, (a, b, t, tipo) => sumar(a, b, t, tipo, [], src[n.start]));
      }
      return sumar(base + n.start + 1, base + n.end - 1, src.slice(n.start + 1, n.end - 1), 'js', [], src[n.start]);
    }
    if (n.type === 'TemplateLiteral') {
      if (p.type === 'CallExpression' && NOARG.test((p.callee.property || p.callee).name || '')) { n.expressions.forEach(e => ver(e, n, 'expressions')); return; }
      // Las expresiones se tapan con marcas del mismo largo, así las posiciones siguen valiendo.
      let s = src.slice(n.start + 1, n.end - 1);
      const ex = n.expressions.map((e, i) => [n.quasis[i].end - n.start - 1, n.quasis[i + 1].start - n.start - 1]);
      for (const [a, b] of ex) s = s.slice(0, a) + '\u0001' + '\u0002'.repeat(b - a - 1) + s.slice(b);
      const pone = (a, b, t, tipo) => {
        const o = a - base - n.start - 1, dentro = ex.filter(([x]) => x >= o && x < b - base - n.start - 1);
        let i = 0;
        const es = t.replace(/\u0001\u0002*/g, () => `{${i++}}`);
        if (letras(es)) sumar(a, b, es, tipo, dentro.map(([x, y]) => [base + n.start + 1 + x, base + n.start + 1 + y]), '`');
      };
      html(s, base + n.start + 1, pone);
      n.expressions.forEach(e => ver(e, n, 'expressions'));
      return;
    }
    for (const q in n) {
      if (q === 'type' || q === 'start' || q === 'end') continue;
      const v = n[q];
      if (Array.isArray(v)) v.forEach(x => ver(x, n, q));
      else if (v && typeof v === 'object' && v.type) ver(v, n, q);
    }
  };
  ver(ast, {}, '');
}

module.exports = function partes(nombre, src) {
  const L = [], claves = new Set();
  const sumar = (a, b, es, tipo, huecos = [], cierre = '') => L.push({ a, b, es, tipo, huecos, cierre });
  const avisar = s => claves.add(s);
  if (nombre.endsWith('.js')) js(src, 0, sumar, avisar);
  else {
    html(src, 0, sumar);
    for (const m of src.matchAll(/<script\b([^>]*)>([^]*?)<\/script>/gi)) if (m[2].trim() && !/type="(application|text)\/(?!javascript)/.test(m[1])) js(m[2], m.index + m[0].indexOf('>') + 1, sumar, avisar);
  }
  return { L, claves };
};
