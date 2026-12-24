// Dibuja las partes de la imagen que muestra un enlace compartido (piezas y textos) y las guarda en vista.bin.
// Se corre solo si cambia el diseño o el texto: node dev/sitio/vista.cjs (necesita Playwright con Chromium).
// vista.js las junta en Cloudflare: son índices de una paleta, así armar la imagen es copiar bytes.
//   768 bytes: la paleta · 24 casillas de 72 x 72 (12 piezas, en clara y en oscura) · 2 casillas vacías · 6 textos de TW x TH (es blancas, es negras, en blancas, en negras, partida es, partida en)
const fs = require('node:fs'), path = require('node:path');
const app = path.resolve(__dirname, '../../app'), C = 72, TW = 520, TH = 576;
const b64 = f => fs.readFileSync(path.join(app, f)).toString('base64');
const piezas = Object.fromEntries([...fs.readFileSync(path.join(app, 'local/pieces.css'), 'utf8').matchAll(/\.burnett\.([wb][pnbrqk])\{background-image:url\('([^']+)'\)/g)].map(m => [m[1], m[2]]));
const TEXTOS = [
  ['Juegan blancas', 'Encontrá la jugada correcta', 'Error de una partida real'],
  ['Juegan negras', 'Encontrá la jugada correcta', 'Error de una partida real'],
  ['White to move', 'Find the right move', 'A mistake from a real game'],
  ['Black to move', 'Find the right move', 'A mistake from a real game'],
  ['Partida con Maia', 'Mirala jugada por jugada', 'Maia juega como una persona'],
  ['Game with Maia', 'Watch it move by move', 'Maia plays like a human'],
];
(async () => {
  const nav = await require('playwright').chromium.launch(), p = await nav.newPage();
  const partes = await p.evaluate(async ({ piezas, TEXTOS, C, TW, TH, dm, news }) => {
    for (const [n, f] of [['DM', dm], ['News', news]]) document.fonts.add(await new FontFace(n, `url(data:font/woff2;base64,${f})`, { weight: '100 1000' }).load());
    const dibujar = (w, h, f) => { const c = new OffscreenCanvas(w, h).getContext('2d'); f(c); return [...new Uint32Array(c.getImageData(0, 0, w, h).data.buffer)].map(x => x & 0xffffff); };
    const out = [], fondos = ['#d8d2bc', '#72907f'];
    const cargar = async s => { const i = new Image(); i.src = s; await i.decode(); return i; };
    for (const k of 'wp wn wb wr wq wk bp bn bb br bq bk'.split(' ')) {
      const i = await cargar(piezas[k]);
      for (const f of fondos) out.push(dibujar(C, C, c => { c.fillStyle = f; c.fillRect(0, 0, C, C); c.drawImage(i, 0, 0, C, C); }));
    }
    for (const f of fondos) out.push(dibujar(C, C, c => { c.fillStyle = f; c.fillRect(0, 0, C, C); }));
    for (const [turno, consigna, origen] of TEXTOS) out.push(dibujar(TW, TH, c => {
      c.fillStyle = '#141815'; c.fillRect(0, 0, TW, TH);
      c.translate(0, 8); c.save(); c.scale(1.75, 1.75);
      c.strokeStyle = '#e6be72'; c.lineWidth = 1.45; c.lineJoin = c.lineCap = 'round';
      c.stroke(new Path2D('M8.2 16c0-2.8 4.4-3.2 4.8-6l-4.4 2.4-3.2-2 5.2-5.6.4-2.4 2.4 2.4c4.4.4 6 5.2 4.8 11.2ZM10.8 7.6h.1M6.6 18.8h10.8M4.6 21.6h14.8')); c.restore();
      c.font = '500 40px News'; c.fillStyle = '#e6dfd0'; c.fillText('Blundertopia', 54, 38);
      c.font = '500 76px News'; c.fillText(turno, 0, 268, TW);
      c.font = '500 36px DM'; c.fillStyle = '#e6be72'; c.fillText(consigna, 0, 330, TW);
      c.font = '400 28px DM'; c.fillStyle = '#aaaa9e'; c.fillText(origen, 0, 510, TW); c.fillText('blundertopia.com', 0, 550, TW);
    }));
    return out;
  }, { piezas, TEXTOS, C, TW, TH, dm: b64('fonts/dm-sans-latin-wght-normal.woff2'), news: b64('fonts/newsreader-latin-wght-normal.woff2') });
  await nav.close();
  // Los 256 colores más usados; los demás van al más parecido. El 0 es el fondo.
  const cuenta = new Map();
  for (const x of partes.flat()) cuenta.set(x, (cuenta.get(x) || 0) + 1);
  const rgb = x => [x & 255, (x >> 8) & 255, x >> 16], fondo = 0x151814;
  const pal = [fondo, ...[...cuenta].filter(x => x[0] !== fondo).sort((a, b) => b[1] - a[1]).slice(0, 255).map(x => x[0])], P = pal.map(rgb), indice = new Map();
  const cual = x => {
    if (!indice.has(x)) { const c = rgb(x), d = P.map(q => q.reduce((s, v, i) => s + (v - c[i]) ** 2, 0)); indice.set(x, d.indexOf(Math.min(...d))); }
    return indice.get(x);
  };
  const paleta = Buffer.alloc(768);
  P.forEach((c, i) => paleta.set(c, i * 3));
  fs.writeFileSync(path.join(__dirname, 'vista.bin'), Buffer.concat([paleta, ...partes.map(x => Buffer.from(x.map(cual)))]));
  console.log('vista.bin: ' + cuenta.size + ' colores en ' + pal.length);
})();
