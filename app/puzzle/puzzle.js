// Un puzzle compartido: /puzzle/<código>. El código trae la posición (local/enlace.js) y acá se resuelve, sin cuenta.
const FIL = 'abcdefgh'; // lo usa secciones/tablero.js
(() => {
  const $ = id => document.getElementById(id);
  const mov = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
  const uci = m => m.from + m.to + (m.promotion || '');
  // El código puede venir de cualquiera: la posición y todas las jugadas tienen que ser legales.
  function validar(p) {
    if (!p) return null;
    const otro = p.fen.split(' '), turno = otro[1];
    otro[1] = turno === 'w' ? 'b' : 'w';
    otro[3] = '-';
    const c = new Chess(p.fen);
    if (c.fen().split(' ')[0] !== p.fen.split(' ')[0] || new Chess(otro.join(' ')).in_check()) return null;
    const legales = new Set(c.moves({ verbose: true }).map(uci));
    return [p.jugada, ...p.buenas].every(u => legales.has(u)) && !p.buenas.includes(p.jugada) ? p : null;
  }
  // Con la cuenta ya conectada no se vuelve a ofrecer.
  fetch('/api/db/cuentas', { cache: 'no-store' }).then(r => r.json()).then(d => {
    const c = d['cuentas/main']?.d || {};
    if (!(c.lista?.length || c.lichess || c.chesscom)) return;
    $('invita').hidden = $('conectar').hidden = true;
    $('entrenar').hidden = false;
  }).catch(() => {});
  const P = validar(window.journeyEnlace.leer(location.pathname.split('/')[2]));
  const T = new Tablero($('tablero'), intento);
  if (!P) {
    T.ver({ fen: '8/8/8/8/8/8/8/8' });
    $('turno').textContent = 'Enlace no válido';
    $('consigna').textContent = 'El enlace está incompleto o fue modificado.';
    $('acciones').hidden = true;
    $('final').hidden = false;
    $('compartir').hidden = true;
    return;
  }
  const yo = P.fen.split(' ')[1], base = new Chess(P.fen), san = u => new Chess(P.fen).move(mov(u)).san;
  const VERDE = 'var(--fle)', ROJO = 'var(--fmal)';
  let turno = 0; // cambia con cada intento: una respuesta vieja del motor no pisa la pantalla

  function decir(t, tono = '', detalle = '', regla = '') {
    $('estado').textContent = t;
    $('estado').dataset.tono = tono;
    $('detalle').textContent = detalle;
    $('regla').textContent = regla;
  }
  function plantear() {
    turno++;
    T.ver({ fen: P.fen, gira: yo === 'b', ult: P.ultima, legales: base.moves({ verbose: true }).map(uci) });
    $('reintentar').hidden = true;
    $('pista').hidden = $('solucion').hidden = false;
  }

  /* ---------- Stockfish: un análisis corto por vez, desde tu lado ---------- */
  const vistas = new Map();
  function analizar(fen) {
    if (!vistas.has(fen)) vistas.set(fen, new Promise(listo => {
      let w, mejor = null;
      const fin = v => { clearTimeout(reloj); w?.terminate(); listo(v); };
      const reloj = setTimeout(() => fin(mejor), 8000);
      const signo = fen.split(' ')[1] === yo ? 1 : -1;
      try {
        w = new Worker('/shared/sf.js');
        w.onerror = () => fin(null);
        w.onmessage = ({ data }) => {
          if (data === 'readyok') { w.postMessage('position fen ' + fen); w.postMessage('go depth 14 movetime 1400'); return; }
          const m = /^info depth \d+.*?score (cp|mate) (-?\d+) (?!upperbound|lowerbound).*?\bpv (.+)/.exec(data);
          if (m) mejor = { mate: m[1] === 'mate', v: m[2] * signo, pv: m[3].trim().split(/\s+/) };
          if (String(data).startsWith('bestmove')) fin(mejor);
        };
        w.postMessage('uci'); w.postMessage('setoption name Hash value 16'); w.postMessage('isready');
      } catch { fin(null); }
    }));
    return vistas.get(fen);
  }
  const tras = u => { const c = new Chess(P.fen); c.move(mov(u)); return c; };
  async function valor(u) {
    const c = tras(u);
    if (c.in_checkmate()) return { mate: true, v: 1, pv: [] };
    return c.game_over() ? { v: 0, pv: [] } : analizar(c.fen());
  }
  // Las mismas chances de ganar (0 a 100) que en Inicio: una jugada sirve si pierde menos de 4 puntos respecto de la mejor.
  const chances = x => 100 / (1 + Math.exp(-0.00368208 * (x.mate ? (21 - Math.min(10, Math.abs(x.v))) * 100 * Math.sign(x.v) : Math.max(-1000, Math.min(1000, x.v)))));
  const sirve = (x, mejor) => (mejor.mate && mejor.v > 0 && mejor.v <= 3 && !(x.mate && x.v > 0) ? false : chances(mejor) - chances(x) < 4);

  async function intento(u) {
    const c = tras(u), m = c.history({ verbose: true })[0], este = ++turno;
    window.ChessJourney.moved();
    window.ChessSound?.move(m, true);
    T.ver({ fen: c.fen(), gira: yo === 'b', ult: u });
    $('pista').hidden = $('solucion').hidden = true;
    if (P.buenas.some(b => b.slice(0, 4) === u.slice(0, 4)) || c.in_checkmate()) return terminar(u, 'Correcto · ' + m.san, 'bien');
    decir(m.san, '', 'Analizando…');
    const [x, mejor] = await Promise.all([valor(u), valor(P.buenas[0])]);
    if (este !== turno) return;
    if (x && mejor && u !== P.jugada && sirve(x, mejor)) return terminar(u, 'También sirve · ' + m.san, 'bien');
    window.ChessSound?.play('wrong');
    const r = x?.pv[0] && new Chess(c.fen()).move(mov(x.pv[0]));
    if (r) T.ver({ fen: c.fen(), gira: yo === 'b', ult: u, flechas: [[uci(r), ROJO]] });
    decir('Incorrecto · ' + m.san, 'mal', (u === P.jugada ? 'Es la jugada de la partida. ' : '') + (r ? 'El rival responde ' + r.san + '.' : ''));
    $('reintentar').hidden = $('solucion').hidden = false;
    $('reintentar').focus({ preventScroll: true });
  }
  // El final: las dos jugadas en el tablero y por qué la de la partida era un error.
  async function terminar(u, titulo, tono) {
    const este = ++turno, jugo = 'En la partida se jugó ' + san(P.jugada) + '. ';
    if (tono) window.ChessSound?.play('correct');
    T.ver({ fen: P.fen, gira: yo === 'b', ult: P.ultima, flechas: [[u, VERDE], [P.jugada, ROJO]] });
    decir(titulo, tono, jugo);
    $('acciones').hidden = true;
    $('final').hidden = false;
    const [x, mejor] = await Promise.all([valor(P.jugada), valor(P.buenas[0])]);
    if (este !== turno || !x || !mejor) return;
    const ev = x => (x.mate ? { mate: x.v } : { cp: x.v });
    try {
      const r = window.ChessExplain.explain({ fen: P.fen, me: yo, attempt: P.jugada, reply: x.pv, alt: [P.buenas[0], ...mejor.pv], evBefore: ev(mejor), evAfter: ev(x) });
      if (r.status === 'ok' && r.motive !== 'sin_evidencia') decir(titulo, tono, jugo + r.phrase, r.rule);
    } catch (e) { console.warn(e); }
  }

  $('turno').textContent = yo === 'w' ? 'Juegan blancas' : 'Juegan negras';
  $('consigna').textContent = P.grave ? 'En la partida se cometió un error grave en esta posición. Encontrá la jugada correcta.' : 'En la partida se cometió un error en esta posición. Encontrá la jugada correcta.';
  $('reintentar').onclick = () => { decir(''); plantear(); };
  $('pista').onclick = () => {
    const s = P.buenas[0].slice(0, 2);
    plantear();
    T.o.pista = s;
    T.marcar();
    decir('Pista', '', 'Mové la pieza de ' + s + '.');
  };
  $('solucion').onclick = () => terminar(P.buenas[0], 'Solución · ' + san(P.buenas[0]), '');
  $('compartir').hidden = !window.journeyCompartir.activo;
  $('compartir').onclick = () => window.journeyCompartir.abrir(P);
  plantear();
  // Para no hacer esperar al primer intento, el motor ya mira la solución.
  setTimeout(() => valor(P.buenas[0]), 600);
})();
