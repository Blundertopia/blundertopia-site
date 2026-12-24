// Cuánto tarda Maia en mover. El modelo no predice tiempo: se usa su seguridad en la jugada, el reloj y la etapa.
window.journeyPace = (() => {
  // left e inc en milisegundos (left Infinity = sin reloj). top = probabilidad de la jugada favorita; null si no hay modelo.
  // pieces = damas, torres, alfiles y caballos que quedan entre los dos.
  function think({ plies, pieces, legal, left, inc = 0, top = null, p = .5, random = Math.random() }) {
    if (legal <= 2) return legal === 1 ? 250 : 350 + 250 * random; // casi no hay nada que elegir
    if (plies < 10) { // primeras cinco jugadas de cada lado: ágil pero no instantánea, y duda un poco más si no es obvia
      const doubt = top == null ? .5 : 1 - top;
      return Math.min(900 + 1100 * random + 1100 * doubt, Math.max(300, left * .02));
    }
    const timed = Number.isFinite(left), base = timed ? left / 32 + inc * .6 : 5000;
    const effort = top == null ? (p > .6 ? .45 : p > .35 ? .9 : 1.5) : .08 + 1.6 * Math.pow(1 - top, 1.3);
    let stage = 1, cap = 18000;
    if (pieces <= 6) { stage = .5; cap = 7000; }
    else if (plies < 16) { stage = .35; cap = 4500; }
    else if (plies < 24) { stage = .6; cap = 9000; }
    if (top >= .9) cap = 1800; // una sola jugada razonable
    if (timed) cap = Math.min(cap, left * .1);
    const floor = Math.max(300, Math.min(700, left * .02));
    return Math.max(floor, Math.min(cap, base * effort * stage * (.8 + .4 * random)));
  }
  return { think };
})();
