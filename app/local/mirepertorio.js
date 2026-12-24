// Tu repertorio, sacado de tus propias partidas: en cada posición que se te repite, la jugada que ya hacés.
// Solo la cambia cuando esa jugada te cuesta. Se calcula cada vez, así que crece con tus partidas nuevas.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./repertorio.js'));
  else root.journeyMiRepertorio = factory(root.journeyRepertorio);
})(typeof self !== 'undefined' ? self : this, function (R) {
  const HONDO = 24, // medias jugadas que se miran de cada partida
    VECES = 4, // una posición entra si te pasó al menos estas veces
    RIVAL = 2, // y una respuesta rival, si te la jugaron al menos estas
    CARA = 5, // puntos de chances de ganar: desde acá conviene cambiarla...
    GRAVE = 10, // ...salvo que igual te vaya bien, y desde acá siempre
    BIEN = 60; // % de puntos que cuenta como que te va bien
  const media = m => (m.e ? m.c / m.e : null);

  // Cuenta qué pasó en cada posición. partidas: [{u: [uci], res: 0|1|2, costo: k => puntos o null, mejor: k => uci}]
  function contar(partidas) {
    const P = new Map();
    for (const g of partidas) {
      let b = R.START;
      for (let k = 0; k < Math.min(HONDO, g.u.length); k++) {
        const u = g.u[k], key = (k % 2) + b;
        let p = P.get(key);
        if (!p) P.set(key, (p = { n: 0, m: new Map(), mejor: {} }));
        p.n++;
        let m = p.m.get(u);
        if (!m) p.m.set(u, (m = { u, n: 0, pts: 0, c: 0, e: 0 }));
        m.n++;
        m.pts += g.res * 50;
        const c = g.costo(k), v = g.mejor(k);
        if (c != null) { m.c += c; m.e++; }
        if (v) p.mejor[v] = (p.mejor[v] || 0) + 1;
        b = R.step(b, u);
      }
    }
    return P;
  }

  // elige: {clave: uci} lo que decidiste a mano. fijas: {clave: uci} lo que ya practicaste, para que no cambie solo.
  // libro: el repertorio propuesto (journeyRepertorio.create), del que salen los cambios y sus continuaciones.
  // ramas: líneas que agregaste ([uci]), aunque nunca te hayan tocado.
  function armar({ partidas, lado, elige = {}, fijas = {}, libro, consejo = {}, ramas = [] }) {
    const P = contar(partidas), propia = new Map(), rivales = new Map();
    for (const l of libro ? libro.lines : [])
      if (l.lado === lado)
        l.u.forEach((u, i) => {
          if (i % 2 === lado) { if (!propia.has(l.keys[i])) propia.set(l.keys[i], u); }
          else (rivales.get(l.keys[i]) || rivales.set(l.keys[i], new Set()).get(l.keys[i])).add(u);
        });
    const nodos = new Map(), extra = new Map();
    for (const r of ramas) {
      let b = R.START;
      r.forEach((u, k) => {
        const key = (k % 2) + b;
        (extra.get(key) || extra.set(key, new Set()).get(key)).add(u);
        b = R.step(b, u);
      });
    }
    // prestado: la rama viene de un cambio, así que sigue con el repertorio propuesto aunque no tengas partidas.
    (function anda(key, k, camino, prestado) {
      const suma = extra.get(key);
      if (nodos.has(key) || (k >= HONDO && !suma)) return;
      const p = P.get(key), mia = k % 2 === lado, sirve = p && p.n >= VECES;
      if (!sirve && !suma && !(prestado && (mia ? propia.has(key) : rivales.has(key)))) return;
      const id = lado + key, L = p ? [...p.m.values()].map(m => ({ u: m.u, n: m.n, pts: Math.round(m.pts / m.n), c: media(m) })).sort((a, b) => b.n - a.n) : [];
      const x = { id, key, k, camino, n: p ? p.n : 0, mia, jugadas: L };
      nodos.set(key, x);
      const sigue = (u, pr) => anda(((k + 1) % 2) + R.step(key.slice(1), u), k + 1, camino.concat(u), pr);
      if (!mia) {
        x.resp = L.filter(m => m.n >= RIVAL).map(m => ({ u: m.u, n: m.n }));
        if (prestado) for (const u of rivales.get(key) || []) if (!x.resp.some(r => r.u === u)) x.resp.push({ u, n: 0 });
        for (const u of suma || []) if (!x.resp.some(r => r.u === u)) x.resp.push({ u, n: p?.m.get(u)?.n || 0 });
        for (const r of x.resp) sigue(r.u, prestado);
        return;
      }
      const de = L[0], motor = p && Object.entries(p.mejor).sort((a, b) => b[1] - a[1])[0]?.[0];
      x.motor = motor || null;
      let u = de?.u, por = 'tuya';
      if (!sirve) { u = propia.get(key) || [...(suma || [])][0] || motor || u; por = 'libro'; }
      else if (de.c >= GRAVE || (de.c >= CARA && de.pts < BIEN)) {
        const otra = L.find(m => m.n >= 2 && m.c != null && m.c < CARA - 2);
        u = consejo[id] || propia.get(key) || otra?.u || motor || u;
        if (u !== de.u) por = 'cambio';
      }
      x.sola = u; // lo que saldría sin tus decisiones
      if (fijas[id] && fijas[id] !== u) { u = fijas[id]; por = u === de?.u ? 'tuya' : por; }
      if (elige[id]) { u = elige[id]; por = 'elegida'; }
      const m = p?.m.get(u);
      Object.assign(x, { u, por, antes: de?.u, veces: m ? m.n : 0, parte: p ? (m ? m.n : 0) / p.n : 0, costo: m ? media(m) : null, costoAntes: de ? L[0].c : null });
      // Firme: en tus partidas ya la jugás casi siempre. No hace falta enseñártela.
      x.firme = x.n >= 5 && x.parte >= 0.8;
      sigue(u, prestado || por === 'cambio' || (por === 'elegida' && x.veces < VECES));
    })('0' + R.START, 0, [], false);
    // Cada línea es un camino hasta donde termina lo que sabemos.
    const lineas = [];
    (function hojas(key, camino, vistos) {
      const x = nodos.get(key), hijo = u => (1 - key[0]) + R.step(key.slice(1), u);
      if (!x || vistos.has(key)) return false;
      const sig = x.mia ? [x.u] : x.resp.map(r => r.u), v = new Set(vistos).add(key);
      let hubo = false;
      for (const u of sig) if (hojas(hijo(u), camino.concat(u), v)) hubo = true;
      if (hubo) return true;
      if (x.mia) { lineas.push({ lado, u: camino.concat(x.u), fin: key }); return true; }
      return false;
    })('0' + R.START, [], new Set());
    return { lado, nodos, lineas, P, partidas: partidas.length };
  }

  // Lo que conviene practicar antes: veces que te pasa por la parte en la que hacés otra cosa.
  const urgencia = x => x.n * (1 - x.parte);
  return { armar, urgencia, VECES, CARA };
});
