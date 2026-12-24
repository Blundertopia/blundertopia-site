// Errores que se repiten: a qué motivo pertenece cada error y cuándo toca volver a practicarlo.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.journeyErrores = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const DAY = 86400000, WAIT = [1, 3, 7, 16, 30], ACTIVE = 3, PER = 4, PASS = 3;
  const NAMES = {
    mate: 'You allow a mate', mate_perdido: 'You miss a mate', colgada: 'You leave a piece undefended', cambio: 'You miscalculate a trade',
    doble: 'You allow a double attack', oportunidad: 'You don\'t see a weak enemy piece', carrera: 'You lose a pawn race', amenaza: 'You don\'t see the opponent\'s threat', tablas: 'You turn a win into a draw'
  };
  const score = v => Math.abs(v) >= 9000 ? { mate: Math.sign(v) * Math.max(1, 10000 - Math.abs(v)) } : { cp: v };
  function uci(Chess, fen, text) {
    const c = new Chess(fen), out = [];
    for (const san of text.replace(/\d+\.(\.\.)?\s*/g, '').trim().split(/\s+/)) { const m = c.move(san, { sloppy: true }); if (!m) break; out.push(m.from + m.to + (m.promotion || '')); }
    return out;
  }
  // p: posición de Corregir jugadas o de un análisis local. Devuelve la explicación completa, o null si no hay un motivo claro.
  function read(p, Chess, explain) {
    try {
      const r = explain({ fen: p.fen, me: p.side[0], attempt: p.plu, reply: uci(Chess, p.fen, p.rf).slice(1), alt: uci(Chess, p.fen, p.bl), evBefore: score(p.eb), evAfter: score(p.ea) });
      return r.status === 'ok' && NAMES[r.motive] ? r : null;
    } catch { return null; }
  }
  const motive = (p, Chess, explain) => read(p, Chess, explain)?.motive || null;

  // ---------- calendario ----------
  // rep: {motivo: {stage, last, n, ok, done}}. stage = sesiones aprobadas seguidas. seen: {motivo: última vez que apareció en una partida}.
  // Si el error volvió a aparecer después de practicarlo, no espera más de tres días y no se da por superado.
  const again = (s, at) => !!s.last && (at || 0) > s.last;
  function due(s, at) {
    if (!s.last) return 0;
    if (s.done && !again(s, at)) return Infinity;
    const wait = WAIT[Math.max(0, Math.min(s.stage, WAIT.length) - 1)];
    return s.last + (again(s, at) ? Math.min(3, wait) : wait) * DAY;
  }
  // Mantiene tres motivos en práctica, empezando por los más frecuentes.
  function fill(rep, ranking) {
    let open = Object.values(rep).filter(s => !s.done).length;
    for (const m of ranking) { if (open >= ACTIVE) break; if (!rep[m]) { rep[m] = { stage: 0, last: 0, n: 0, ok: 0 }; open++; } }
    return rep;
  }
  const pending = (rep, seen, now) => Object.keys(rep).filter(m => due(rep[m], seen[m]) <= now).sort((a, b) => due(rep[a], seen[a]) - due(rep[b], seen[b]));
  function record(s, ok, n, now, at) {
    const pass = n > 0 && ok / n >= PASS / PER, last = s.stage === WAIT.length;
    s.done = pass && last && !again(s, at);
    s.stage = pass ? Math.min(WAIT.length, s.stage + 1) : Math.max(0, s.stage - 1);
    s.last = now; s.n += n; s.ok += ok;
    return pass;
  }
  return { NAMES, PER, PASS, STEPS: WAIT.length, uci, score, read, motive, due, again, fill, pending, record };
});
