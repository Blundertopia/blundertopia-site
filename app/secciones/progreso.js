/* ---------- Tu progreso en Aperturas ---------- */
// Los repasos son los de siempre: mismo documento y mismo calendario que tools/openings. Los exámenes y las jugadas
// que elegiste conservar van en el suyo. Se lee otra vez antes de cada cambio, por si hay otra ventana abierta.
const REPASO = { srs: {}, log: [] },
  MIO = { mias: {}, ex: [], exf: '', base: '', elige: {}, ramas: [], pos: {}, rec: {} };
const DOC = 'progress/main';
async function leerDoc(ns, d) {
  const r = await fetch('/api/db/' + ns, { cache: 'no-store' });
  if (!r.ok) throw Error('No se pudo leer ' + ns);
  Object.assign(d, (await r.json())[DOC]?.d);
}
async function escribirDoc(ns, d) {
  const r = await fetch(`/api/db/${ns}?p=${encodeURIComponent(DOC)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ d, t: Date.now() }) });
  if (!r.ok) throw Error('No se pudo guardar ' + ns);
}
// El repertorio que se muestra: el elegido o, si no elegiste, el de tus partidas cuando alcanzan para armarlo.
const repBase = () => MIO.base || (G.filter(g => g.pool !== 'PGN' && g.pool !== 'Maia').length >= 10 ? 'mio' : 'prop');
const abrirProgreso = () => Promise.all([leerDoc('openings', REPASO), leerDoc('aperturas', MIO)]);
let COLA = Promise.resolve();
function cambiar(ns, d, f) {
  f();
  COLA = COLA.then(async () => {
    try {
      await leerDoc(ns, d);
      f();
      if (ns === 'openings') d.updated = Date.now();
      await escribirDoc(ns, d);
      $('#nosave')?.remove();
    } catch (e) {
      console.error(e);
      if (!$('#nosave')) document.body.insertAdjacentHTML('beforeend', '<p id="nosave" role="alert">No se pudo guardar. Recargá la página e intentá nuevamente.</p>');
    }
  });
}
const DIA = 864e5,
  srs = l => REPASO.srs[l.id],
  toca = l => srs(l) && srs(l).due <= Date.now(),
  // Una línea queda aprendida cuando pasan tres semanas hasta el próximo repaso.
  estado = l => (!srs(l) ? '' : toca(l) ? 'Para repasar' : srs(l).iv >= 21 ? 'Aprendida' : 'En repaso'),
  cuando = t => {
    const d = t - Date.now(),
      n = Math.round(d / DIA);
    return d < 36e5 ? `en ${Math.max(1, Math.round(d / 6e4))} min` : d < 20 * 36e5 ? `en ${Math.round(d / 36e5)} h` : `en ${plural(n, 'día', 'días')}`;
  };
// Cuándo vuelve: sin errores se aleja, con un error queda cerca y con más vuelve en diez minutos.
function espaciar(s, e, t) {
  if (e === 0) {
    s.reps++;
    s.iv = s.reps === 1 ? 1 : s.reps === 2 ? 3 : Math.round(s.iv * s.ef);
    s.ef = Math.min(3, s.ef + 0.1);
    s.due = t + s.iv * DIA;
  } else if (e === 1) {
    s.iv = Math.max(1, Math.round(s.iv * 1.2));
    s.ef = Math.max(1.3, s.ef - 0.15);
    s.due = t + s.iv * DIA;
  } else {
    s.lapses++;
    s.reps = 0;
    s.iv = 0;
    s.ef = Math.max(1.3, s.ef - 0.2);
    s.due = t + 6e5;
  }
}
function calificar(id, e) {
  const t = Date.now(),
    antes = REPASO.srs[id] && JSON.parse(JSON.stringify(REPASO.srs[id])),
    s = antes || { ef: 2.5, iv: 0, reps: 0, lapses: 0, first: journeyDay.key(), hist: [] };
  espaciar(s, e, t);
  s.last = t;
  s.hist = (s.hist || []).concat({ t, e }).slice(-20);
  cambiar('openings', REPASO, () => {
    REPASO.srs[id] = s;
    if (REPASO.log.at(-1)?.t !== t) REPASO.log = REPASO.log.concat({ t, id, e }).slice(-1500);
  });
  return s;
}
// lado: 0 si quien practica lleva las blancas, 1 si lleva las negras. El jaque suena distinto si lo da o si lo recibe.
const sonar = (m, lado) => window.ChessSound?.move(m, 'wb'[lado]),
  suena = k => window.ChessSound?.play(k),
  movi = () => window.ChessJourney?.moved();
