// Una partida contra Maia compartida: /partida/<código>. El código trae las jugadas (local/enlace.js) y acá se recorren, sin cuenta.
const FIL = 'abcdefgh'; // lo usa secciones/tablero.js
(() => {
  const $ = id => document.getElementById(id);
  const P = window.journeyEnlace.leerPartida(location.pathname.split('/')[2], Chess);
  const T = new Tablero($('tablero'), () => {});
  if (!P) {
    T.ver({ fen: '8/8/8/8/8/8/8/8' });
    $('titulo').textContent = 'Enlace no válido';
    $('datos').textContent = 'El enlace está incompleto o fue modificado.';
    $('controles').hidden = $('compartir').hidden = true;
    return;
  }
  const c = new Chess(), pos = [{ fen: c.fen(), ult: '' }], J = P.jugadas.map(u => {
    const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    pos.push({ fen: c.fen(), ult: u });
    return m;
  });
  const n = Math.ceil(J.length / 2);
  $('titulo').textContent = ['Derrota', 'Tablas', 'Victoria'][P.resultado] + ' contra Maia';
  $('datos').textContent = 'Nivel ' + P.nivel + ' · ' + n + (n === 1 ? ' jugada' : ' jugadas') + ' · ' + (P.yo === 'w' ? 'con blancas' : 'con negras');
  $('jugadas').innerHTML = J.map((m, i) => (i % 2 ? '' : `<span>${i / 2 + 1}.</span>`) + `<button data-i="${i + 1}">${m.san}</button>`).join('');
  const botones = [...$('jugadas').querySelectorAll('button')];
  let en = J.length, reloj = 0;
  function ver(i, suena) {
    en = Math.max(0, Math.min(J.length, i));
    T.ver({ ...pos[en], gira: P.yo === 'b' });
    if (suena && en) window.ChessSound?.move(J[en - 1], P.yo);
    $('antes').disabled = !en;
    $('despues').disabled = en === J.length;
    botones.forEach((b, k) => (k === en - 1 ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    // Solo se corre la lista, no la página.
    const b = botones[en - 1], L = $('jugadas');
    L.scrollTop = b ? b.offsetTop - L.offsetTop - L.clientHeight / 2 : 0;
  }
  function parar() {
    clearInterval(reloj);
    reloj = 0;
    $('reproducir').textContent = 'Reproducir';
  }
  const ir = i => (parar(), ver(i, i > en));
  $('antes').onclick = () => ir(en - 1);
  $('despues').onclick = () => ir(en + 1);
  $('jugadas').onclick = e => e.target.dataset.i && ir(+e.target.dataset.i);
  $('reproducir').onclick = () => {
    if (reloj) return parar();
    if (en === J.length) ver(0);
    $('reproducir').textContent = 'Pausar';
    reloj = setInterval(() => {
      ver(en + 1, true);
      if (en === J.length) parar();
    }, 800);
  };
  addEventListener('keydown', e => {
    const i = { ArrowLeft: en - 1, ArrowRight: en + 1, Home: 0, End: J.length }[e.key];
    if (i === undefined || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
    e.preventDefault();
    ir(i);
  });
  ver(en);
  $('compartir').hidden = !window.journeyCompartir.activo;
  $('compartir').onclick = () => window.journeyCompartir.partida(P);
})();
