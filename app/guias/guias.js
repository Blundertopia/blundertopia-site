// La posición con la que empieza cada guía. Es uno de los errores famosos de la portada (portada/famosos.js).
const FIL = 'abcdefgh'; // lo usa secciones/tablero.js
(() => {
  const $ = id => document.getElementById(id),
    P = FAMOSOS.find(p => p.k === $('ejercicio').dataset.k),
    gira = P.fen.includes(' b '),
    legales = new Chess(P.fen).moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')),
    T = new Tablero($('tablero'), intento);
  let turno = 0; // un intento nuevo cancela la vuelta atrás del anterior
  function decir(t, tono, detalle) {
    $('estado').textContent = t;
    $('estado').dataset.tono = tono;
    $('detalle').textContent = detalle;
  }
  const plantear = pista => T.ver({ fen: P.fen, gira, ult: P.ult, legales, pista });
  function intento(u) {
    const c = new Chess(P.fen),
      m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }),
      este = ++turno;
    window.ChessJourney.moved();
    T.ver({ fen: c.fen(), gira, ult: u });
    if (u === P.sol) {
      window.ChessSound?.play('correct');
      $('pista').hidden = $('solucion').hidden = true;
      return decir('Correcto · ' + P.san, 'bien', P.s);
    }
    window.ChessSound?.play('wrong');
    decir('Incorrecto · ' + m.san, 'mal', P.p);
    setTimeout(() => este === turno && plantear(), 900);
  }
  $('consigna').innerHTML = P.d;
  $('pista').onclick = () => {
    turno++;
    plantear(P.sol.slice(0, 2));
    decir('Pista', '', P.p);
  };
  $('solucion').onclick = () => {
    turno++;
    const c = new Chess(P.fen);
    c.move({ from: P.sol.slice(0, 2), to: P.sol.slice(2, 4), promotion: 'q' });
    T.ver({ fen: c.fen(), gira, ult: P.sol });
    $('pista').hidden = $('solucion').hidden = true;
    decir('Solución · ' + P.san, '', P.s);
  };
  plantear();
})();
