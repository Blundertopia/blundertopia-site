// El paso de una sección a otra. El tablero es uno solo a la vista: va de donde estaba a su lugar nuevo y las piezas viajan a la otra posición.
// Lo que se mueve es una copia. El tablero de verdad queda debajo, ya listo, y aparece cuando la copia llega.
// Inicio, Secciones y Perfil son páginas separadas: al salir se anota cómo estaba el tablero (sessionStorage) y la página nueva lo dibuja igual mientras abre.
// Cada página avisa que ya dibujó con journeyViaje.llegar().
window.journeyViaje = (() => {
  const CLAVE = 'cj-viaje',
    VENCE = 4000, // si la página tarda más, entra sin viaje
    DURA = 520,
    CURVA = 'cubic-bezier(.22,.8,.24,1)',
    ORDEN = ['inicio', 'jugar', 'partidas', 'aperturas', 'entrenar', 'estadisticas', 'perfil'];
  const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sec = seccion(),
    salida = null, // { t, sec, foto }: de dónde venís
    copia = null, // { el, pz: [{ t, x, y, el }] }
    fin = null, // termina el viaje en curso
    reloj = 0;

  function seccion() {
    const h = location.hash.slice(1);
    if (location.pathname.startsWith('/profile')) return 'perfil';
    if (!location.pathname.startsWith('/secciones')) return 'inicio';
    return /^est/.test(h) ? 'estadisticas' : /^ap/.test(h) ? 'aperturas' : ORDEN.includes(h) ? h : 'partidas';
  }
  // Si la sección a la que llegás tiene tablero. En el celular, Jugar no tiene.
  const conTablero = () => ['inicio', 'aperturas'].includes(sec) || location.hash === '#est-errores' || (sec === 'jugar' && !matchMedia('(max-width: 760px)').matches);
  const tablero = () =>
    [...document.querySelectorAll('#board,.tab')].find(e => {
      const r = e.getBoundingClientRect();
      return r.width && r.bottom > 0 && r.top < innerHeight;
    });
  // Dónde está el tablero en la ventana y qué hay en cada casilla (x, y desde arriba a la izquierda).
  function mirar(el) {
    const r = el.getBoundingClientRect(),
      w = r.width / 8;
    return {
      x: r.left,
      y: r.top,
      w: r.width,
      pz: [...el.querySelectorAll('.burnett')].map(e => {
        const p = e.getBoundingClientRect();
        return { t: e.className.match(/\b[wb][prnbqk]\b/)?.[0], x: (p.left - r.left) / w, y: (p.top - r.top) / w };
      }).filter(p => p.t),
    };
  }
  const lugar = p => `translate(${p.x * 100}%,${p.y * 100}%)`;
  function pieza(p) {
    const e = document.createElement('i');
    e.className = 'burnett ' + p.t;
    e.style.cssText = `position:absolute;left:0;top:0;width:12.5%;height:12.5%;background-size:100%;transform:${lugar(p)}`;
    copia.el.append(e);
    return { ...p, el: e };
  }
  function ubicar(f) {
    Object.assign(copia.el.style, { left: f.x + scrollX + 'px', top: f.y + scrollY + 'px', width: f.w + 'px', height: f.w + 'px' });
  }
  function copiar(f) {
    const el = document.createElement('div');
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:absolute;z-index:50;pointer-events:none;transform-origin:0 0;background:repeating-conic-gradient(var(--oscura) 0 25%,var(--clara) 0 50%) 0 0/25% 25%';
    copia = { el, pz: [] };
    ubicar(f);
    copia.pz = f.pz.map(pieza);
    document.body.append(el);
  }
  function quitar(ms = 0) {
    clearTimeout(reloj);
    if (!copia) return;
    const { el } = copia;
    copia = null;
    if (ms) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).onfinish = () => el.remove();
    else el.remove();
  }

  function salir() {
    const f = copia ? mirar(copia.el) : tablero() && mirar(tablero());
    fin?.();
    quitar();
    salida = { t: Date.now(), sec, foto: f || null };
  }

  function llegar() {
    const s = salida;
    salida = null;
    if (!s || Date.now() - s.t > VENCE || quieto()) return quitar();
    const el = tablero(),
      dir = Math.sign(ORDEN.indexOf(sec) - ORDEN.indexOf(s.sec));
    const destino = el && mirar(el);
    entrar(s.foto ? el : null, dir);
    if (el && s.foto) viajar(s.foto, destino, el);
    else quitar(140);
  }

  // Lo que no es el tablero entra desde el lado hacia el que vas. Entre pestañas de una misma sección, solo aparece.
  function entrar(tab, dir) {
    const ver = e => e.offsetParent,
      partes = e => (e === tab ? [] : tab && e.contains(tab) ? [...e.children].flatMap(partes) : [e]),
      todo = dir ? [...document.querySelectorAll('.pag')].find(ver) : document.querySelector('#ap,#est');
    if (!todo) return;
    for (const e of [...todo.children].flatMap(partes)) if (ver(e)) e.animate([{ opacity: 0, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: dir ? 360 : 220, easing: CURVA });
  }

  function viajar(de, a, el) {
    clearTimeout(reloj);
    if (!copia) copiar(de);
    const c = copia,
      op = { duration: DURA, easing: CURVA, fill: 'forwards' },
      // Sin “piezas que se deslizan” se mueve el tablero entero, con la posición nueva ya puesta.
      desliza = document.documentElement.dataset.desliza !== 'no',
      libres = desliza ? c.pz : (c.pz.forEach(p => p.el.remove()), []);
    ubicar(a);
    c.el.animate([{ transform: `translate(${de.x - a.x}px,${de.y - a.y}px) scale(${de.w / a.w})` }, { transform: 'none' }], op);
    // Primero las que no se mueven; después, cada una va desde la más cercana de su tipo.
    const lejos = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2,
      pares = a.pz.flatMap(q => libres.filter(p => p.t === q.t).map(p => [lejos(p, q), p, q])).sort((x, y) => x[0] - y[0]),
      usadas = new Set();
    for (const [, p, q] of pares) {
      if (usadas.has(p) || usadas.has(q)) continue;
      usadas.add(p).add(q);
      p.el.animate([{ transform: lugar(p) }, { transform: lugar(q) }], op);
    }
    for (const p of libres) if (!usadas.has(p)) p.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    for (const q of a.pz) if (!usadas.has(q)) {
      const n = pieza(q);
      if (desliza) n.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 160, fill: 'both' });
    }
    el.style.opacity = 0;
    fin = () => {
      fin = null;
      clearTimeout(reloj);
      el.style.opacity = '';
      if (copia === c) quitar(120);
    };
    reloj = setTimeout(() => fin?.(), DURA);
  }

  // Tocar algo o cambiar el tamaño de la ventana corta el viaje: el tablero ya está en su lugar.
  addEventListener('pointerdown', () => fin?.(), true);
  addEventListener('keydown', () => fin?.(), true);
  addEventListener('resize', () => fin?.());
  // Va antes que los scripts de la página, así mira el tablero antes de que cambie.
  addEventListener('hashchange', () => {
    salir();
    sec = seccion();
  });
  addEventListener('pagehide', () => {
    salir();
    try { sessionStorage.setItem(CLAVE, JSON.stringify(salida)); } catch {}
    salida = null;
  });
  // Quien llega a la portada no viene de una sección.
  addEventListener('journeyportada', () => document.documentElement.dataset.portada === 'si' && quitar());

  try {
    const s = JSON.parse(sessionStorage.getItem(CLAVE));
    sessionStorage.removeItem(CLAVE);
    const recarga = performance.getEntriesByType('navigation')[0]?.type === 'reload';
    if (s && !recarga && Date.now() - s.t < VENCE && !quieto()) {
      salida = s;
      if (s.foto && conTablero()) {
        copiar(s.foto);
        reloj = setTimeout(() => quitar(140), VENCE);
      }
    }
  } catch {}
  return { llegar };
})();
