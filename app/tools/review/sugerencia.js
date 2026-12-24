// Sugiere por qué se cometió un error, con la prueba que lo sostiene. Todo sale de la partida y de lo que escribió el jugador.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.reviewSuggest = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // Lo que escribió el jugador pesa más que cualquier indicio.
  const SAID = [
    ['rush', /apur|r[aá]pido|sin pensar|confund|impuls|solt[eé]|mouse|premove/],
    ['focus', /cansad|distra[ij]|podcast|audio|dormid/],
    ['tilt', /bronca|enojad|frustrad|tilt|calient/],
    ['threat', /no (la |lo )?vi\b|no me di cuenta|no pens[eé] en (el|su)/],
    ['clock', /sin tiempo|poco tiempo|reloj/],
    ['book', /apertura|teor[ií]a|no conoc/],
    ['calc', /calcul|pens[eé] que (gan|pod|era)|cre[ií] que (gan|pod|era)/]
  ];
  // Motivos del comparador de líneas (explain.js) y su equivalente acá.
  const FROM_LINE = { colgada: 'hung', cambio: 'calc', doble: 'threat', mate: 'threat', oportunidad: 'tactic', mate_perdido: 'tactic', amenaza: 'threat' };
  const ORDER = ['clock', 'threat', 'calc', 'hung', 'tactic', 'rush', 'book', 'relax', 'plan', 'tilt', 'focus'];
  const plain = s => String(s || '').toLowerCase();

  // clues: [{k, t}]; san: la jugada; motive: motivo de explain.js; lost: material que se pierde; reply: réplica rival en SAN.
  function rank({ clues = [], san = '', motive = null, think = '', lost = 0, reply = '', mateLost = false }) {
    const found = new Map(clues.map(c => [c.k, c.t]));
    const score = {};
    for (const k of ORDER) score[k] = found.has(k) ? 20 - ORDER.indexOf(k) : 0;
    // Una captura o un jaque que falla se calculó: el problema fue no ver la réplica.
    if (/[x+]/.test(san) && !mateLost && reply && (lost >= 1 || /[x+#]/.test(reply)) && !found.has('threat')) {
      score.calc = 30;
      found.set('calc', `${san} era una jugada forzada, pero no contaste con ${reply}.`);
    }
    if (mateLost) { score.tactic = 40; found.set('tactic', `Tenías mate en ${mateLost}.`); }
    const line = FROM_LINE[motive];
    if (line) score[line] += 17; // lo que ya se explica arriba tiene que coincidir con lo sugerido
    const said = SAID.find(([, words]) => words.test(plain(think)));
    if (said) { score[said[0]] = 100; found.set(said[0], 'Es lo que escribiste sobre la jugada.'); }
    const keys = ORDER.filter(k => score[k] > 0).sort((a, b) => score[b] - score[a]);
    if (!keys.length) { keys.push('plan'); found.set('plan', 'No hay una pérdida directa de material ni una amenaza sin ver.'); }
    return keys.map(k => ({ k, t: found.get(k) || '' }));
  }
  return { rank };
});
