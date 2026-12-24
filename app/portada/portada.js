// La portada: lo que ve en internet quien todavía no tiene nada guardado. En la app local no aparece nunca.
// inicio.js espera a journeyPortada, que dice si se muestra. Con /#portada se puede volver a ver siempre.
window.journeyPortada = (() => {
  const host = document.getElementById('portada'),
    $ = s => host.querySelector(s),
    $$ = s => [...host.querySelectorAll(s)],
    quieto = matchMedia('(prefers-reduced-motion: reduce)').matches,
    celular = matchMedia('(max-width: 760px)'),
    CURVA = 'cubic-bezier(.22,.8,.24,1)';
  const leer = k => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
  const anotar = (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  };

  async function toca() {
    if (!window.ChessJourney.web) return false;
    if (location.hash === '#portada') return true;
    if (location.hash) return false;
    if (leer('cj-dentro')) return false;
    // Progreso de antes de que existiera la portada, o que llegó con tu cuenta.
    const i = await fetch('/api/info').then(r => r.json()).catch(() => ({ vacio: true }));
    if (i.vacio) return true;
    anotar('cj-dentro', 1);
    return false;
  }

  /* ---------- tableros ---------- */
  const xy = s => ['abcdefgh'.indexOf(s[0]), 8 - s[1]];
  const piezas = fen =>
    fen
      .split(' ')[0]
      .split('/')
      .flatMap((f, y) => {
        let x = 0;
        return [...f].flatMap(c => (+c ? ((x += +c), []) : [{ k: (c < 'a' ? 'w' : 'b') + c.toLowerCase(), s: 'abcdefgh'[x++] + (8 - y) }]));
      });
  const casilla = (s, clase) => {
    const e = document.createElement('i');
    e.className = clase;
    e.dataset.s = s;
    return e;
  };

  // El del problema: las piezas viajan de una posición a la otra.
  let tab,
    puestas = [],
    legales = null,
    elegida = '',
    girado = false,
    ultima = '',
    arrastre = null;
  const lugar = (e, s) => {
    const [x, y] = xy(s).map(n => (girado ? 7 - n : n));
    e.style.transform = `translate(${x * 100}%,${y * 100}%)`;
  };
  function poner(fen, ult) {
    const viejas = puestas,
      lejos = (a, b) => (xy(a)[0] - xy(b)[0]) ** 2 + (xy(a)[1] - xy(b)[1]) ** 2;
    puestas = [];
    const faltan = piezas(fen).filter(p => {
      const i = viejas.findIndex(o => o.k === p.k && o.s === p.s);
      if (i < 0) return true;
      puestas.push(viejas.splice(i, 1)[0]);
    });
    for (const p of faltan) {
      const cerca = viejas.filter(o => o.k === p.k).sort((a, b) => lejos(a.s, p.s) - lejos(b.s, p.s))[0];
      if (cerca) {
        viejas.splice(viejas.indexOf(cerca), 1);
        cerca.s = p.s;
        puestas.push(cerca);
        continue;
      }
      const e = casilla(p.s, 'fig burnett ' + p.k);
      tab.append(e);
      puestas.push({ ...p, e });
    }
    for (const p of puestas) lugar(p.e, p.s);
    for (const o of viejas) {
      o.e.style.opacity = 0;
      setTimeout(() => o.e.remove(), 320);
    }
    elegida = '';
    ultima = ult;
    marcar();
  }
  function marcar() {
    tab.querySelectorAll('.marca').forEach(e => e.remove());
    const m = (s, k) => {
      const e = casilla(s, 'marca ' + k);
      lugar(e, s);
      tab.prepend(e);
    };
    for (const s of [ultima.slice(0, 2), ultima.slice(2, 4)]) m(s, 'ult');
    if (!elegida) return;
    m(elegida, 'sel');
    for (const j of legales.filter(j => j.from === elegida)) m(j.to, j.captured ? 'cap' : 'ir');
  }
  const debajo = e => {
    const r = tab.getBoundingClientRect(),
      [x, y] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(n => Math.floor(n * 8)).map(n => (girado ? 7 - n : n));
    return x < 0 || y < 0 || x > 7 || y > 7 ? '' : 'abcdefgh'[x] + (8 - y);
  };
  function mover(a, b) {
    const j = legales?.find(j => j.from === a && j.to === b);
    if (j) intento(j);
    return !!j;
  }
  function escuchar() {
    tab.onpointerdown = e => {
      if (!legales) return;
      const s = debajo(e);
      if (elegida && s !== elegida && mover(elegida, s)) return;
      elegida = legales.some(j => j.from === s) ? s : '';
      marcar();
      if (!elegida) return;
      arrastre = puestas.find(p => p.s === s);
      tab.setPointerCapture(e.pointerId);
    };
    tab.onpointermove = e => {
      if (!arrastre) return;
      const r = tab.getBoundingClientRect(),
        w = r.width / 16;
      arrastre.e.classList.add('mano');
      arrastre.e.style.transform = `translate(${e.clientX - r.left - w}px,${e.clientY - r.top - w}px)`;
    };
    tab.onpointerup = tab.onpointercancel = e => {
      if (!arrastre) return;
      const p = arrastre,
        s = debajo(e);
      arrastre = null;
      p.e.classList.remove('mano');
      if (e.type === 'pointercancel' || !s || s === p.s || !mover(p.s, s)) lugar(p.e, p.s);
    };
  }

  /* ---------- el error famoso ---------- */
  let pz, // el de esta visita
    estado = ''; // '', 'no' o 'si'
  function sortear() {
    const u = leer('cj-famoso'),
      misma = sessionStorage.getItem('cj-mismo'); // al cambiar de idioma sigue el mismo
    sessionStorage.removeItem('cj-mismo');
    const otros = FAMOSOS.filter(p => p.k !== u);
    pz = (misma && FAMOSOS.find(p => p.k === u)) || otros[Math.floor(Math.random() * otros.length)];
    estado = '';
    anotar('cj-famoso', pz.k);
  }
  const titulo = () => (estado === 'si' ? 'Respuesta correcta' : pz.t);
  const consigna = () =>
    estado === 'si' ? `<b>${pz.san.replace(/[#+]/, '')}${pz.san.endsWith('#') ? ', mate' : ''}.</b> ${pz.s}` : estado === 'no' ? `Incorrecto. ${pz.p}` : pz.d;
  function mostrar(anima) {
    const h = $('h1');
    if (h.textContent !== titulo()) {
      h.textContent = titulo();
      if (anima && !quieto) h.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: CURVA });
    }
    $('.estado').innerHTML = consigna();
    $('[data-ver]').hidden = estado !== 'no';
    $('.invita').hidden = estado !== 'si';
  }
  function plantear() {
    girado = pz.fen.includes(' b ');
    legales = new Chess(pz.fen).moves({ verbose: true });
    poner(pz.fen, pz.ult);
  }
  function intento(j) {
    const c = new Chess(pz.fen),
      este = pz;
    c.move({ from: j.from, to: j.to, promotion: 'q' });
    estado = j.from + j.to === pz.sol ? 'si' : 'no';
    legales = null;
    poner(c.fen(), j.from + j.to);
    mostrar(true);
    if (estado === 'no') setTimeout(() => pz === este && estado === 'no' && plantear(), 650);
  }

  /* ---------- Maia: la misma cuenta que usa la app ---------- */
  let resultados = [1, 1, 0, 1, 1, 1, 0, 0, 1, 1];
  function maia() {
    const c = $('#pMaia'),
      w = c.clientWidth,
      h = c.clientHeight,
      N = [journeyLevel.START];
    resultados.forEach((x, i) => N.push(journeyLevel.next(N.at(-1), Math.round(N.at(-1) / 10) * 10, x, i)));
    const a = Math.min(...N) - 22,
      b = Math.max(...N, a + 140) + 22,
      X = i => 14 + (i / (N.length - 1)) * (w - 28),
      Y = v => h - 10 - ((v - a) / (b - a)) * (h - 20),
      color = i => `var(--${resultados[i - 1] === 0 ? 'per' : 'ac'})`;
    c.innerHTML = `<svg viewBox="0 0 ${w} ${h}">${N.slice(1).map((v, i) => `<path d="M${X(i)} ${Y(N[i])}L${X(i + 1)} ${Y(v)}" stroke="${color(i + 1)}" stroke-width="4" stroke-linecap="round"/>`).join('')}${N.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="${i === N.length - 1 ? 8 : 4}" fill="${color(i)}"/>`).join('')}</svg>`;
    $('#pNivel').textContent = Math.round(N.at(-1) / 10) * 10;
  }

  /* ---------- el análisis de una partida ---------- */
  const { GRAVES, PUNTOS, PASOS, barra, coma, mejora } = window.journeyEjemplo; // local/ejemplo.js
  let jugadas = null, // [fen, jugada] de cada posición
    convenia = '',
    ply = 68, // -1 es la jugada que convenía
    paso = 0;
  function preparar() {
    const c = new Chess();
    jugadas = [[c.fen(), '']];
    for (const s of KRAMNIK.san) {
      const m = c.move(s);
      jugadas.push([c.fen(), m.from + m.to]);
    }
    c.load(jugadas[67][0]);
    c.move('Kg8');
    convenia = c.fen();
  }
  const chances = c => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, c)))) - 1);
  function curva() {
    const c = $('.curva'),
      w = c.clientWidth,
      h = c.clientHeight,
      n = ply < 0 ? 68 : ply,
      X = i => (i / 69) * (w - 4) + 2,
      P = [...KRAMNIK.cp, 9999].map((q, i) => `${X(i).toFixed(1)} ${(h - 6 - (chances(q) / 100) * (h - 22)).toFixed(1)}`),
      d = 'M' + P.join('L'),
      nombre = ply < 0 ? '34… Kg8' : n ? Math.ceil(n / 2) + (n % 2 ? '. ' : '… ') + KRAMNIK.san[n - 1] + (n === 68 ? '??' : '') : 'Posición inicial';
    c.innerHTML = `<svg viewBox="0 0 ${w} ${h}"><path d="${d}L${w} ${h}L0 ${h}Z" fill="var(--cal)" opacity=".16"/><path d="${d}" fill="none" stroke="var(--cal)" stroke-width="2"/><path d="M${P.slice(67).join('L')}" fill="none" stroke="var(--mal)" stroke-width="3"/></svg><div style="left:${X(n)}px"><b style="${X(n) > w - 150 ? 'right' : 'left'}:10px">${nombre}</b></div>`;
    c.setAttribute('aria-valuenow', n);
    c.setAttribute('aria-valuetext', nombre);
  }
  function analisis() {
    const u = paso < 0 ? jugadas[ply][1] : PASOS[paso][3];
    $('#pTab').innerHTML =
      (u ? [u.slice(0, 2), u.slice(2, 4)] : []).map(s => `<i class="marca ${paso === 3 ? 'sel' : 'ult'}" style="left:${xy(s)[0] * 12.5}%;top:${xy(s)[1] * 12.5}%"></i>`).join('') +
      piezas(ply < 0 ? convenia : jugadas[ply][0]).map(p => `<i class="fig burnett ${p.k}" style="left:${xy(p.s)[0] * 12.5}%;top:${xy(p.s)[1] * 12.5}%"></i>`).join('');
    $('#pIdea').innerHTML = paso < 0 ? '' : PASOS[paso][1];
    $$('[data-paso]').forEach((b, i) => b.setAttribute('aria-pressed', i === paso));
    curva();
  }
  function irA(n) {
    n = Math.max(0, Math.min(69, n));
    if (n === ply) return;
    ply = n;
    paso = n === 68 ? 0 : n === 69 ? 1 : -1;
    analisis();
  }

  // Las direcciones están también en dev/sitio/buscadores.json.
  const GUIAS = [
    ['Cómo dejar de colgar piezas', '/guias/dejar-de-colgar-piezas/', '/en/guides/stop-hanging-pieces/'],
    ['Cómo analizar tus partidas de ajedrez', '/guias/analizar-tus-partidas/', '/en/guides/analyze-your-games/'],
    ['Cómo practicar contra un motor que juega como una persona', '/guias/practicar-contra-un-motor-humano/', '/en/guides/human-like-chess-engine/'],
    ['Puzzles con tus propias partidas', '/guias/puzzles-con-tus-partidas/', '/en/guides/puzzles-from-your-games/'],
    ['Cómo revisar tus partidas gratis', '/guias/revisar-partidas-gratis/', '/en/guides/free-chess-game-review/'],
    ['Menos errores en las primeras 20 jugadas', '/guias/menos-errores-en-la-apertura/', '/en/guides/fewer-opening-mistakes/'],
  ];
  const pagina = () => `<section class="hero"><div class="ptab" role="group" aria-label="Tablero"></div><div class="texto"><h1></h1><p class="estado" role="status"></p><p class="mut invita" hidden>Conectá tu cuenta de Lichess o Chess.com y cada día vas a tener puzzles personalizados según tus errores. <a class="lk" href="/connect/">Conectar cuenta</a></p><div class="accion"><a class="bt" href="/tools/warmup/?${new URLSearchParams({ time: '5 + 3', side: 'w', nueva: 1 })}">Jugar con Maia</a><span class="mut">Gratis. No requiere cuenta.</span></div><div class="fila otros"><button class="lk" data-otro>Ver otro error famoso</button><button class="lk" data-ver hidden>Ver la respuesta</button></div></div></section>
<section class="banda pmaia"><div><h2>Maia se adapta a tu nivel</h2><p>Maia es un motor entrenado con partidas humanas, por lo que comete errores humanos. Su nivel sube cuando ganás y baja cuando perdés.</p><div class="fila"><button class="b2" data-res="1">Simular victoria</button><button class="b2" data-res="0">Simular derrota</button></div></div><div class="nivel"><p><span class="n num" id="pNivel" role="status"></span> <span class="mut">nivel de Maia, ejemplo</span></p><div id="pMaia"></div></div></section>
<section class="banda panal"><div id="pTab"></div><div><h2>Análisis de cada partida</h2><p>El análisis señala los momentos decisivos. Primero pide encontrar la mejor jugada y luego la explica.</p><div class="seg">${PASOS.map((x, i) => `<button data-paso="${i}">${x[0]}</button>`).join('')}</div><p id="pIdea" role="status"></p></div><div class="curva" tabindex="0" role="slider" aria-label="Recorrer la partida" aria-valuemin="0" aria-valuemax="69"></div><p class="mut ch">Chances de las blancas en Deep Fritz contra Kramnik. Arrastrá para recorrerla.</p></section>
<section class="banda pest"><div class="todo"><h2>Estadísticas detalladas</h2><p>Por jugada, apertura, reloj, hora del día y rival.</p></div><div><h3>Errores graves cada 100 jugadas</h3>${GRAVES.map(([n, v]) => barra(n, (v / 10.9) * 100, coma(v), v > 10 ? 'mal' : 'per')).join('')}<p class="mut ch">Por número de jugada</p></div><div><h3>Puntos por apertura</h3>${PUNTOS.map(([n, v]) => barra(n, v, `${v} %`, v >= 50 ? 'ac' : 'per', 'mitad')).join('')}<p class="mut ch">La línea marca el 50 %</p></div></section>
<section class="banda pseg"><div class="todo"><h2>Seguimiento del progreso</h2><p>De 3 errores graves por partida a 1,8.</p></div><div class="mejora"></div><div><h3>Repaso de errores</h3><ol>${[1, 2, 4, 14, 30].map(d => `<li style="--d:${d}"><b class="num">${d}</b> ${d === 1 ? 'día' : 'días'}</li>`).join('')}</ol><p class="mut">Cada acierto alarga el intervalo del repaso. Un fallo lo reinicia al día siguiente.</p></div><p class="mut ch todo">Ejemplo real: 635 partidas rápidas de Lichess, de 2021 a 2025.</p></section>
<section class="banda ptraer" hidden><h2>Importar partidas de Lichess y Chess.com</h2><div><p>Importá tus partidas para verlas en tus estadísticas. Es opcional.</p><a class="lk" href="/connect/">Conectar cuenta</a></div></section>
<section class="banda pguias"><h2>Guías</h2><div>${GUIAS.map(([n, es, en]) => `<a class="lk" href="${window.ChessJourney.idioma === 'en' ? en : es}">${n}</a>`).join('')}</div></section>`;

  function dibujar() {
    document.getElementById('home').hidden = true;
    host.innerHTML = pagina();
    host.hidden = false;
    tab = $('.ptab');
    escuchar();
    sortear();
    plantear();
    mostrar();
    preparar();
    const graficos = () => {
      maia();
      curva();
      mejora($('.mejora'));
    };
    analisis();
    graficos();
    let ancho = innerWidth;
    addEventListener('resize', () => innerWidth !== ancho && ((ancho = innerWidth), graficos()));
    host.onclick = e => {
      const b = e.target.closest('button'),
        d = b?.dataset;
      if (!d) return;
      if ('otro' in d) {
        sortear();
        plantear();
        mostrar(true);
        if (celular.matches) scrollTo({ top: 0, behavior: quieto ? 'auto' : 'smooth' });
      } else if ('ver' in d) mover(pz.sol.slice(0, 2), pz.sol.slice(2, 4)) || (plantear(), mover(pz.sol.slice(0, 2), pz.sol.slice(2, 4)));
      else if (d.res) {
        resultados = [...resultados, +d.res].slice(-14);
        maia();
      } else if (d.paso) {
        paso = +d.paso;
        ply = PASOS[paso][2];
        analisis();
      }
    };
    const c = $('.curva');
    let recorre = false;
    const hasta = e => irA(Math.round(((e.clientX - c.getBoundingClientRect().left) / c.clientWidth) * 69));
    c.onpointerdown = e => {
      recorre = true;
      hasta(e);
    };
    addEventListener('pointermove', e => recorre && hasta(e));
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => (recorre = false));
    c.onkeydown = e => {
      const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!s) return;
      e.preventDefault();
      irA((ply < 0 ? 68 : ply) + s);
    };
    // Con la cuenta ya conectada no se vuelve a ofrecer.
    journeyCuentas.leer().catch(() => []).then(c => ($('.ptraer').hidden = c.length > 0));
  }
  return toca().then(si => {
    document.documentElement.dataset.portada = si ? 'si' : 'no';
    dispatchEvent(new Event('journeyportada'));
    // Lo que usa (nivel, cuentas) se carga después que este archivo.
    if (location.hash === '#portada') scrollTo(0, 0); // que se vea también la barra
    if (si) document.readyState === 'loading' ? addEventListener('DOMContentLoaded', dibujar) : dibujar();
    return si;
  });
})();
