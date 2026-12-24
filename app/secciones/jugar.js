/* ---------- Jugar: elegís acá y la partida se abre en su herramienta ---------- */
const MODOS = [
  ['jugar', 'Partida', 'Partida estándar. Maia juega como una persona de tu nivel.'],
  ['m1', '20 sin errores', 'El objetivo es llegar a la jugada 20 sin errores.'],
  ['m2', 'Resistir', 'La partida comienza en una posición inferior.'],
];
const RELOJ = ['3 + 2', '5 + 3', '10 + 5', '15 + 10', '0'];
const opciones = () => ({ time: '5 + 3', side: 'w', ...journeyLevel.options.read() });
// En el celular no hay lugar para un tablero de adorno: nivel, reloj, color y el botón entran en una pantalla.
const CELULAR = matchMedia('(max-width: 760px)');
// La partida contra Maia que quedó sin terminar en este navegador (la guarda tools/warmup), o null.
function pendiente() {
  try {
    const g = JSON.parse(localStorage.getItem('cj-maia-partida'));
    if (!g || Date.now() - g.at > 24 * 3600e3) return null;
    const c = new Chess();
    if (!c.load_pgn(g.pgn)) return null;
    const queda = g[g.me];
    return `Jugada ${Math.floor(c.history().length / 2) + 1} · ${g.me === 'w' ? 'Blancas' : 'Negras'}${queda == null ? '' : ` · te quedan ${Math.floor(queda / 60)}:${String(Math.floor(queda % 60)).padStart(2, '0')}`}`;
  } catch {
    return null;
  }
}
const LADO = { w: 'Blancas', b: 'Negras', r: 'Al azar' };
const nuevaURL = o => '/tools/warmup/?' + new URLSearchParams({ time: o.time, side: o.side, nueva: 1 });
const eleccion = o => (o.time === '0' ? 'Sin reloj' : o.time) + ' · ' + LADO[o.side];
// Los botones para jugar, iguales en Inicio y en Jugar. Si hay una partida sin terminar, seguirla va primero.
function botonesJugar(o) {
  const p = pendiente();
  return p
    ? `<a class="bt doble" href="/tools/warmup/?seguir=1">Seguir la partida<small>${p}</small></a><a class="b2 doble" href="${nuevaURL(o)}">Nueva partida<small>${eleccion(o)}</small></a>`
    : `<a class="bt doble" href="${nuevaURL(o)}">Jugar ahora<small>${eleccion(o)}</small></a>`;
}
function jugarCel() {
  const o = opciones(),
    M = G.filter(g => g.pool === 'Maia'),
    U = M.slice(0, 5);
  app.innerHTML = `<div class="pag jcel">
 <div class="jtit"><h1>Jugar con <em>Maia</em></h1><img src="/local/maia.svg" alt=""></div>
 <button class="jniv" data-k="nivel"><span>Nivel</span><b id="nivel"></b><i>Cambiar</i></button>
 ${seg('tc', o.time, RELOJ.map(x => [x, x === '0' ? 'Sin reloj' : x]))}
 ${seg('col', o.side, Object.entries(LADO))}
 <div class="jbot">${botonesJugar(o)}</div>
 <section><h2>Desafíos</h2><div class="lst">${MODOS.slice(1).map(([k, n, q], i) => `<a class="r" href="${['/tools/clean20/', '/tools/defend/'][i]}">${ic(k)}<b>${n}</b><span class="mut">${q}</span></a>`).join('')}</div></section>
 ${U.length ? `<section><h2>Contra Maia</h2>${barraWDL(M, 'Todas tus partidas contra Maia')}<div class="lst">${U.map(g => filaP(g, 1)).join('')}</div></section>` : ''}
 <a class="lk" href="/tools/tilt-guard/">Pausa mental antes de jugar</a>
 <dialog id="dnivel" aria-labelledby="dnt"><form method="dialog"><h2 id="dnt">Nivel de Maia</h2>
  <label class="op"><input type="radio" name="niv" value="auto"><span><b>Automático</b><small>Empieza según el rating de tu cuenta conectada. Sube cuando ganás y baja cuando perdés.</small></span></label>
  <label class="op"><input type="radio" name="niv" value="fijo"><span><b>Elegir nivel</b><small>De 600 a 2230.</small></span><input type="number" id="nfijo" min="600" max="2230" step="10" inputmode="numeric" aria-label="Nivel"></label>
  <button class="bt">Listo</button></form></dialog></div>`;
  verNivel();
}
function verNivel() {
  journeyLevel
    .current()
    .catch(() => 1360)
    .then(n => {
      const x = opciones(),
        fijo = x.autoLevel === false && x.rating,
        e = $('#nivel');
      if (e) e.textContent = fijo ? `${x.rating} · fijo` : `${n} · automático`;
    });
}
ACC.nivel = () => {
  const d = $('#dnivel'),
    f = d.querySelector('form'),
    n = $('#nfijo'),
    o = opciones();
  f.niv.value = o.autoLevel === false && o.rating ? 'fijo' : 'auto';
  n.value = o.rating || parseInt($('#nivel').textContent) || 1360;
  n.onfocus = () => (f.niv.value = 'fijo');
  f.onsubmit = e => {
    e.preventDefault();
    const fijo = f.niv.value === 'fijo';
    n.required = fijo;
    if (fijo && !n.reportValidity()) return;
    journeyLevel.options.write(fijo ? { autoLevel: false, rating: String(+n.value) } : { autoLevel: true });
    d.close();
    verNivel();
  };
  f.noValidate = true;
  d.onclick = e => {
    if (e.target === d) d.close();
  };
  d.showModal();
};
CELULAR.addEventListener('change', () => typeof VISTA !== 'undefined' && VISTA === 'jugar' && jugarV());
function jugarV() {
  if (CELULAR.matches) return jugarCel();
  const o = opciones(),
    m = S.modo,
    M = G.filter(g => g.pool === 'Maia'),
    U = M.slice(0, 5),
    dir = ['/tools/warmup/?' + new URLSearchParams({ time: o.time, side: o.side }), '/tools/clean20/', '/tools/defend/'][m];
  app.innerHTML = `<div class="pag dos"><div class="tabw"><div id="tab"></div></div><div style="max-width:640px;display:grid;gap:26px">
 <div class="fila" style="justify-content:space-between;flex-wrap:nowrap"><div><h1>Jugar con <em>Maia</em></h1><p class="mut" id="nivel" style="margin-top:8px;min-height:24px"></p></div><img class="maiag" src="/local/maia.svg" alt=""></div>
 <div class="lst">${MODOS.map(([k, n, q], i) => `<button class="r" style="grid-template-columns:22px 170px minmax(0,1fr);min-height:64px" data-k="modo" data-v="${i}" aria-pressed="${i === m}">${ic(k)}<b style="font:500 21px News">${n}</b><span class="mut">${q}</span></button>`).join('')}</div>
 ${
   m
     ? ''
     : `<div class="fila" style="gap:26px">${seg(
         'tc',
         o.time,
         RELOJ.map(x => [x, x === '0' ? 'Sin reloj' : x]),
       )}${seg('col', o.side, [
         ['w', 'Blancas'],
         ['b', 'Negras'],
         ['r', 'Al azar'],
       ])}</div>`
 }
 <div class="fila"><a class="bt" href="${dir}" style="min-width:220px">Empezar</a><a class="lk" href="/tools/tilt-guard/">Pausa mental antes de jugar</a></div>
 ${m || !U.length ? '' : `<section><h2 style="margin:8px 0 12px">Contra Maia</h2>${barraWDL(M, 'Todas tus partidas contra Maia')}<div class="lst" style="margin-top:14px">${U.map(g => filaP(g, 1)).join('')}</div></section>`}</div></div>`;
  T = new Tablero($('#tab'), () => {});
  T.ver(muestra(m, o.side));
  journeyLevel
    .current()
    .then(n => {
      const x = opciones(),
        e = $('#nivel');
      if (e) e.textContent = x.autoLevel === false && x.rating ? `Maia ${x.rating}, el nivel que elegiste.` : `Maia ${n}: sube cuando ganás y baja cuando perdés.`;
    })
    .catch(() => {});
}
// Qué se ve en el tablero antes de empezar: la posición inicial, una línea tuya o una partida en la que estuviste mal.
function muestra(m, lado) {
  if (m === 1) {
    const l = REP().lines[0],
      z = sanes(INI, l.u.slice(0, 8)).at(-1);
    return { fen: z.fen, ult: z.u, gira: !!l.lado };
  }
  if (m === 2)
    for (const g of G)
      if (g.ev && g.res === 0)
        for (let k = 30; k < g.n - 8; k++) if (k % 2 === g.yo && C[6][g.a + k] > 8 && C[6][g.a + k] < 25) return { fen: fenEn(g, k), ult: jug(g, k - 1), gira: !!g.yo };
  return { fen: INI, gira: lado === 'b' };
}
ACC.modo = v => {
  S.modo = +v;
  guardar();
  jugarV();
};
ACC.tc = v => {
  journeyLevel.options.write({ time: v });
  jugarV();
};
ACC.col = v => {
  journeyLevel.options.write({ side: v });
  jugarV();
};
