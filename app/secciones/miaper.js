/* ---------- Tu repertorio: sale de tus partidas (local/mirepertorio.js) ---------- */
const MR = [null, null];
let NOTA = null;
const online = () => G.filter(g => g.pool !== 'PGN' && g.pool !== 'Maia').slice(0, 1000);
function MI(l = O.lado) {
  if (MR[l]) return MR[l];
  if (!NOTA) {
    NOTA = new Map();
    for (const x of REP().lines) for (const i in x.k) NOTA.set(x.lado + x.keys[i] + x.u[i], x.k[i]);
    journeyNotas.notas(Chess, journeyRepertorio).forEach((t, k) => NOTA.set(k, t));
  }
  const fijas = {};
  for (const id in MIO.pos) fijas[id] = MIO.pos[id].u;
  return (MR[l] = journeyMiRepertorio.armar({
    lado: l,
    libro: REP(),
    consejo: journeyNotas.consejo(Chess, journeyRepertorio),
    elige: MIO.elige,
    fijas,
    ramas: MIO.ramas.filter(r => r.l === l).map(r => r.u.split(' ')),
    partidas: online()
      .filter(g => g.yo === l)
      .map(g => ({
        u: Array.from({ length: Math.min(g.n, 24) }, (_, k) => jug(g, k)),
        res: g.res,
        costo: k => (g.ev ? drop(g, k) : null),
        mejor: k => (g.ev ? uci(PV[0][g.q + k]) : ''),
      })),
  }));
}
const miCambia = f => {
  cambiar('aperturas', MIO, f);
  MR[0] = MR[1] = null;
};
// Un camino de jugadas: sus posiciones, sus claves y el nombre de la apertura en cada paso.
const CAM = new Map();
function senda(us) {
  const id = us.join(' ');
  if (CAM.has(id)) return CAM.get(id);
  const s = sanes(INI, us),
    fens = [INI, ...s.map(m => m.fen)],
    keys = ['0' + journeyRepertorio.START];
  us.forEach((u, i) => keys.push(((i + 1) % 2) + journeyRepertorio.step(keys[i].slice(1), u)));
  let n = '';
  const nom = fens.map((_, i) => {
    const a = i && journeyOpenings.find(fens.slice(0, i + 1));
    return a && a.ply === i ? (n = a.name) : n;
  });
  const r = { s, fens, keys, nom };
  if (CAM.size > 3000) CAM.clear();
  CAM.set(id, r);
  return r;
}
const mias = r => [...r.nodos.values()].filter(x => x.mia),
  // El repaso de una posición vale mientras tu jugada siga siendo la misma.
  carta = x => (MIO.pos[x.id]?.u === x.u ? MIO.pos[x.id] : null),
  vence = x => carta(x) && carta(x).due <= Date.now(),
  duda = x => !carta(x) && !x.firme,
  // Primero lo que conviene cambiar; después, donde más seguido hacés otra cosa.
  porUrgencia = (a, b) => (b.por === 'cambio') - (a.por === 'cambio') || journeyMiRepertorio.urgencia(b) - journeyMiRepertorio.urgencia(a) || b.n - a.n || a.k - b.k,
  tuNota = x => NOTA.get(x.id + x.u) || '',
  sanMi = (x, u) => sanes(senda(x.camino).fens.at(-1), [u])[0]?.san || '',
  lineaH = (s, on, k) =>
    s
      .map((m, i) => `<${k ? `button data-k="${k}" data-v="${i + 1}"` : 'span style="padding:3px 7px"'} class="${i % 2 === O.lado ? 'mia' : k ? '' : 'mut'} ${on === i + 1 ? 'on' : ''}">${i % 2 ? '' : i / 2 + 1 + '. '}${X(m.san)}</${k ? 'button' : 'span'}>`)
      .join('');
function miV() {
  if (O.tab === 'practicar') return O.m && O.m.lado === O.lado ? miQ() : miCola();
  if (O.tab === 'evaluar') return miE();
  if (!B)
    libro()
      .then(() => VISTA === 'aperturas' && O.tab === 'aprender' && repBase() !== 'prop' && miA())
      .catch(console.error);
  miA();
}

/* Aprender: el tablero recorre tu repertorio y toda la base de aperturas. Podés mover vos o tocar una jugada. */
function jugadasDe(key, us) {
  const p = MI().P.get(key),
    i = B?.K.get(key),
    E = i == null ? [] : B.E[i],
    x = MI().nodos.get(key),
    m = new Map();
  for (const a of p ? p.m.values() : []) m.set(a.u, { u: a.u, n: a.n, p: Math.round(a.pts / a.n), c: a.e ? a.c / a.e : null, w: 0 });
  for (const a of E) Object.assign(m.get(a.u) || m.set(a.u, { u: a.u, n: 0, p: null, c: null }).get(a.u), { w: a.w, teo: 1 });
  if (x?.mia && !m.has(x.u)) m.set(x.u, { u: x.u, n: 0, p: null, c: null, w: 0 });
  const fen = senda(us).fens.at(-1),
    antes = senda(us).nom.at(-1);
  return [...m.values()]
    .map(o => ({ ...o, san: sanes(fen, [o.u])[0]?.san, nom: (q => (q === antes ? '' : q))(senda([...us, o.u]).nom.at(-1)) }))
    .filter(o => o.san)
    .sort((a, b) => (b.u === x?.u) - (a.u === x?.u) || b.n - a.n || b.w - a.w);
}
function miA() {
  const us = O.c.slice(0, O.k),
    c = senda(O.c),
    key = c.keys[O.k],
    r = MI(),
    x = r.nodos.get(key),
    tuya = O.k % 2 === O.lado,
    L = jugadasDe(key, us),
    nom = c.nom[O.k],
    // Cuánto del camino está en tu repertorio.
    sale = c.keys.slice(0, O.k).findIndex((k, i) => { const y = r.nodos.get(k); return !y || (y.mia ? y.u !== O.c[i] : !y.resp.some(q => q.u === O.c[i])); }),
    rama = MIO.ramas.find(q => q.l === O.lado && (q.u + ' ').startsWith(us.join(' ') + ' ') && O.k),
    corto = O.todas ? L : L.slice(0, 6);
  O.fen = c.fens[O.k];
  T.ver({
    fen: O.fen,
    gira: !!O.lado,
    ult: us.at(-1) || '',
    legales: legales(new Chess(O.fen)),
    flechas: tuya && x ? [[x.u, 'var(--ape)']] : L.slice(0, 3).map(o => [o.u, 'var(--riv)']),
  });
  $('#apb').innerHTML =
    `<span>${O.k ? nj(O.k - 1, X(c.s[O.k - 1].san)) : 'Mové las piezas para explorar'}</span><div><button class="ib" data-k="apk" data-v="ini" aria-label="Al principio">⏮</button><button class="ib" data-k="apk" data-v="-1" aria-label="Jugada anterior">←</button><button class="ib" data-k="apk" data-v="1" aria-label="Jugada siguiente">→</button><button class="ib" data-k="apk" data-v="fin" aria-label="Al final">⏭</button></div>`;
  const y = $('.aplista')?.scrollTop || 0;
  let que;
  if (sale >= 0 && sale === O.k - 1 && tuya) que = '<p>No hay respuesta asignada a esta jugada del rival. Jugá la tuya para agregarla al repertorio.</p>';
  else if (sale >= 0) {
    const cambia = O.c.slice(0, O.k).map((u, i) => [r.nodos.get(c.keys[i]), u, i]).filter(([n, u, i]) => i % 2 === O.lado && n && n.u !== u);
    que = `<p>Esta línea no está en tu repertorio.${cambia.length ? ` Agregarla cambia tu ${cambia.map(([n, , i]) => `<b>${nj(i, X(sanMi(n, n.u)))}</b> por <b>${X(c.s[i].san)}</b>`).join(' y tu ')}.` : ''}</p><button class="b2" data-k="misuma" style="margin-top:12px">Agregarla a tu repertorio</button>`;
  } else if (!tuya) que = `<p class="mut">${x ? 'Le toca al rival. Estas son sus respuestas más comunes contra vos.' : 'Fin de tu repertorio. Se puede continuar con la teoría.'}</p>`;
  else if (x) {
    const d = x.n ? `Jugada ${x.veces} de las ${plural(x.n, 'vez', 'veces')} en esta posición.` : 'Posición teórica, sin partidas propias.';
    que = `<h3>Tu jugada es <span style="color:var(--ape)">${X(sanMi(x, x.u))}</span></h3><p style="margin-top:6px">${X(tuNota(x))}</p><p class="mut ch" style="margin-top:6px">${d}${x.por === 'cambio' ? ` Solés jugar ${X(sanMi(x, x.antes))}, que cuesta ${num(x.costoAntes, 1)} puntos de chances.` : ''}</p>`;
  } else que = '<p class="mut">Sin jugada asignada: la posición aparece poco en tus partidas.</p>';
  $('#ap').innerHTML =
    `<input type="search" id="mibus" placeholder="Buscar una apertura" aria-label="Buscar una apertura" autocomplete="off" style="width:100%;max-width:420px"><div class="lst" id="mires"></div>
 <h2 style="margin:20px 0 8px;color:${nom ? 'var(--ape)' : 'inherit'}">${nom ? X(nom) : 'Posición inicial'}</h2><div class="lin" id="aplin" style="min-height:34px">${lineaH(c.s, O.k, 'miir')}</div>
 <div style="min-height:104px;margin-top:14px">${que}</div>
 <div class="fila">${x?.mia && sale < 0 ? '<button class="bt" data-k="midesde">Practicar desde acá</button>' : ''}${x?.por === 'elegida' && sale < 0 && !rama ? '<button class="b2" data-k="miusa" data-v="">Volver a la sugerida</button>' : ''}${rama ? '<button class="b2" data-k="misaca">Quitar la línea que agregaste</button>' : ''}</div>
 ${
   L.length
     ? `<table class="mit" style="margin-top:16px"><thead><tr><th>${tuya ? 'Jugada' : 'Rival'}</th><th style="text-align:left">Lleva a</th><th>Veces</th><th>Tus puntos</th>${tuya ? '<th>Te cuesta</th><th></th>' : ''}</tr></thead><tbody>${corto
         .map(
           o =>
             `<tr data-a data-k="mimueve" data-v="${o.u}" tabindex="0" class="${tuya && o.u === x?.u ? 'on' : ''}" ${tip(o.san, o.nom || 'Sigue en la misma apertura', B && (o.teo ? 'Está en la base de aperturas.' : 'No está en la base de aperturas.'), o.n && ['Partidas', o.n])}><td style="text-align:left"><b>${X(o.san)}</b></td><td style="text-align:left" class="${o.nom ? '' : 'mut'}">${o.nom ? X(o.nom) : o.teo ? 'Teoría' : B ? 'No está en la base' : ''}</td><td>${o.n || '—'}</td><td class="${o.n < 20 ? 'mut' : ''}">${o.p == null ? '—' : o.p + ' %'}</td>${tuya ? `<td class="${o.c >= 5 ? 'mal' : 'mut'}">${o.c == null ? '—' : o.c < 2 ? 'nada' : num(o.c, 1)}</td><td>${x && sale < 0 && o.u !== x.u ? `<button class="lk ch" data-k="miusa" data-v="${o.u}">Usar esta</button>` : ''}</td>` : ''}</tr>`,
         )
         .join('')}</tbody></table>${L.length > corto.length ? `<button class="lk" data-k="mitodas" style="margin-top:6px">Ver las ${L.length} jugadas</button>` : ''}`
     : '<p class="mut" style="margin-top:14px">Fin de la base de aperturas.</p>'
 }
 <h2 style="margin:30px 0 4px">Todo tu repertorio</h2><div class="aplista lst" tabindex="0">${miLista()}</div>`;
  $('.aplista').scrollTop = y;
}
// Tus líneas, por apertura. Cada una abre en la primera jugada que todavía no te sale siempre.
function miLista() {
  const r = MI(),
    F = new Map(),
    ya = new Set();
  r.lineas.forEach((l, i) => {
    // Dos órdenes de jugadas que terminan en la misma posición son la misma línea.
    if (ya.has(l.fin)) return;
    ya.add(l.fin);
    const c = senda(l.u),
      N = c.keys.slice(0, -1).map(k => r.nodos.get(k)).filter(x => x?.mia),
      n = c.nom.at(-1) || 'Otras',
      f = n.split(':')[0],
      x = { i, c, n, ve: r.nodos.get(l.fin).n, due: N.filter(vence).length, du: N.filter(duda).length };
    (F.get(f) || F.set(f, []).get(f)).push(x);
  });
  return [...F]
    .map(([f, L]) => [f, L.sort((a, b) => b.ve - a.ve), L.reduce((s, x) => s + x.ve, 0)])
    .sort((a, b) => b[2] - a[2])
    .map(
      ([f, L]) =>
        `<h3>${X(f)}</h3>${L.map(x => {
          const fin = x.c.s.slice(-3),
            d = x.c.s.length - fin.length;
          return `<button class="r" style="grid-template-columns:minmax(0,1fr) minmax(0,190px) 130px;min-height:44px" data-k="milinea" data-v="${x.i}" ${tip(x.n, x.c.s.map((m, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + m.san).join(' '))}><span class="eli">${X(x.n.slice(f.length + 2) || f)}</span><span class="eli mut num">${fin.map((m, i) => ((d + i) % 2 && i ? '' : nj(d + i, '')) + X(m.san)).join(' ')}</span><span class="ch ${x.due ? '' : x.du ? 'mut' : 'bien'}" style="text-align:right">${x.due ? x.due + ' para repasar' : x.du ? x.du + ' en consolidación' : 'Aprendida'}</span></button>`;
        }).join('')}`,
    )
    .join('');
}
function miPaso(v) {
  O.k = v === 'ini' ? 0 : v === 'fin' ? O.c.length : Math.max(0, Math.min(O.c.length, O.k + +v));
  O.todas = 0;
  miA();
}
function miVa(u) {
  if (O.c[O.k] !== u) O.c = [...O.c.slice(0, O.k), u];
  sonar(jugar(new Chess(O.fen), u), O.lado);
  O.k++;
  O.todas = 0;
  miA();
}
ACC.miir = v => {
  O.k = +v;
  miA();
};
ACC.mimueve = miVa;
ACC.mitodas = () => {
  O.todas = 1;
  miA();
};
ACC.milinea = v => {
  const r = MI(),
    l = r.lineas[v],
    k = senda(l.u).keys.findIndex(k => { const x = r.nodos.get(k); return x?.mia && (vence(x) || duda(x)); });
  O.c = l.u;
  O.k = k < 0 ? l.u.length : k;
  miA();
  scrollTo({ top: 0, behavior: 'smooth' });
};
// Elegir otra jugada en una posición de tu repertorio, o volver a la que sale sola.
ACC.miusa = v => {
  const id = O.lado + senda(O.c).keys[O.k];
  miCambia(() => {
    if (v) MIO.elige[id] = v;
    else delete MIO.elige[id];
    delete MIO.pos[id];
  });
  miA();
};
ACC.misuma = () => {
  const us = O.c.slice(0, O.k);
  if (us.length % 2 !== 1 - O.lado) us.pop(); // termina en una jugada tuya
  if (us.length <= O.lado) return;
  const c = senda(us),
    e = us.flatMap((u, i) => (i % 2 === O.lado ? [[O.lado + c.keys[i], MIO.elige[O.lado + c.keys[i]] || '', u]] : [])),
    r = { l: O.lado, u: us.join(' '), e: e.filter(([id, , u]) => MI().nodos.get(id.slice(1))?.u !== u).map(q => q.slice(0, 2)) };
  miCambia(() => {
    if (!MIO.ramas.some(q => q.l === r.l && q.u === r.u)) MIO.ramas = MIO.ramas.concat(r);
    for (const [id, , u] of e) if (r.e.some(q => q[0] === id)) MIO.elige[id] = u;
  });
  O.k = us.length;
  miA();
};
ACC.misaca = () => {
  const us = O.c.slice(0, O.k).join(' ') + ' ',
    L = MIO.ramas.filter(q => q.l === O.lado && (q.u + ' ').startsWith(us)),
    // Una jugada elegida se queda si otra línea agregada también la usa.
    resto = MIO.ramas.filter(q => !L.includes(q)).flatMap(q => q.e.map(a => a[0]));
  miCambia(() => {
    MIO.ramas = MIO.ramas.filter(q => !L.some(a => a.l === q.l && a.u === q.u));
    for (const [id, antes] of L.flatMap(q => q.e)) {
      if (resto.includes(id)) continue;
      if (antes) MIO.elige[id] = antes;
      else delete MIO.elige[id];
    }
  });
  miA();
};
// Buscar por nombre en la base. Lleva a la posición donde la apertura recibe ese nombre.
const llano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
document.addEventListener('input', async e => {
  if (e.target.id !== 'mibus') return;
  await libro();
  const q = llano(e.target.value.trim()).split(/\s+/).filter(Boolean),
    m = new Map();
  if (q.length && q.join('').length > 1)
    for (const [i, n] of B.nom) if (!m.has(n) && B.K.size && q.every(p => llano(n).includes(p))) m.set(n, i);
  const L = [...m].sort((a, b) => a[0].length - b[0].length).slice(0, 8);
  const el = $('#mires');
  if (el)
    el.innerHTML = L.length
      ? L.map(([n, i]) => `<button class="r" style="grid-template-columns:1fr;min-height:40px" data-k="miabre" data-v="${i}">${X(n)}</button>`).join('')
      : q.join('').length > 1
        ? '<p class="mut" style="padding:10px 0">Ninguna apertura tiene ese nombre.</p>'
        : '';
});
ACC.miabre = v => {
  const o = [];
  for (let i = +v; B.Pa[i]; i = B.Pa[i][0]) o.unshift(B.Pa[i][1]);
  O.c = o;
  O.k = o.length;
  O.todas = 0;
  miA();
};
ACC.midesde = () => {
  const x = MI().nodos.get(senda(O.c).keys[O.k]);
  O.m = { lado: O.lado, L: [x], una: 1, camino: O.c.slice(0, O.k) };
  miAbre();
  ir('ap-practicar');
};

/* Practicar: de a una posición. Encontrás tu jugada, el rival contesta como te contestan y seguís hasta el final de la línea. */
const listaMi = m => {
  const L = mias(MI());
  return m === 'repasar' ? L.filter(vence).sort((a, b) => carta(a).due - carta(b).due) : m === 'dudas' ? L.filter(duda).sort(porUrgencia) : [MI().nodos.get('0' + journeyRepertorio.START)].filter(Boolean);
};
function miCola() {
  if (!O.mmodo) O.mmodo = listaMi('repasar').length ? 'repasar' : 'dudas';
  O.m = { lado: O.lado, L: listaMi(O.mmodo) };
  if (O.m.L.length) miAbre();
  miQ();
}
function miAbre() {
  const Q = O.m,
    x = Q.L[0];
  clearTimeout(apT);
  Object.assign(Q, { us: [...(Q.camino || x.camino)], mal: 0, ay: 0, bien: 0, tot: 0, fin: 0, fen: null, u: '', pista: 0, msg: '', nota: '' });
  if (!x.mia) miRival();
}
const miNodo = () => MI().nodos.get(senda(O.m.us).keys.at(-1));
function miQ() {
  const Q = O.m;
  if (O.tab !== 'practicar') return;
  const R1 = listaMi('repasar').length,
    D = listaMi('dudas').length,
    cab = `<div style="margin-bottom:30px">${seg('mimodo', Q.una ? '' : O.mmodo, [
      ['repasar', `Para repasar (${R1})`],
      ['dudas', `Por reforzar (${D})`],
      ['todo', 'Desde la primera jugada'],
    ])}</div>`;
  $('#apb').innerHTML = '';
  if (!Q.L.length) {
    T.ver({ fen: INI, gira: !!O.lado });
    return ($('#ap').innerHTML = `${cab}<h2>${O.mmodo === 'repasar' ? 'Sin repasos pendientes' : 'No quedan posiciones por reforzar'}</h2><p class="mut" style="margin-top:10px">Seleccioná el otro color u otra lista.</p>`);
  }
  const c = senda(Q.us),
    x = miNodo(),
    mia = !Q.fin && x?.mia,
    fen = c.fens.at(-1);
  T.ver({ fen: Q.fen || fen, gira: !!O.lado, ult: Q.u || Q.us.at(-1) || '', legales: mia && !Q.fen ? legales(new Chess(fen)) : null, pista: Q.pista && mia ? x.u.slice(0, 2) : null });
  $('#ap').innerHTML =
    `${cab}<p style="color:var(--ape);font-weight:500">${X(c.nom.at(-1) || 'Posición inicial')}</p><h1 style="margin:6px 0 12px">${Q.fin ? (Q.mal || Q.ay ? 'Línea terminada' : 'Línea sin errores') : mia ? '¿Cuál es tu jugada?' : 'Juega el rival'}</h1>
 <div class="lin" style="min-height:62px;align-content:start">${lineaH(c.s)}</div>
 <div style="min-height:112px;margin-top:10px">${Q.msg}${Q.nota ? `<p>${X(Q.nota)}</p>` : ''}${Q.fin ? `<p class="mut" style="margin-top:8px">Acertaste ${Q.bien} de ${Q.tot} a la primera y sin ayuda.</p>` : !Q.msg && !Q.nota ? '<p class="mut">Mové tu pieza en el tablero.</p>' : ''}</div>
 <div class="fila">${
   Q.fin
     ? `${Q.una ? '' : '<button class="bt" data-k="misig">Siguiente</button>'}<button class="b2" data-k="mirep">Repetir</button><button class="lk" data-k="miver">Verla en Aprender</button>`
     : `<button class="b2" data-k="mipista">Pista</button><button class="b2" data-k="midice">Ver la jugada</button><button class="lk" data-k="miver">Verla en Aprender</button>${Q.una ? '' : '<button class="lk" data-k="misig">Siguiente línea</button>'}`
 }</div>`;
}
function miAnota(x, e) {
  const Q = O.m,
    s = carta(x);
  Q.tot++;
  if (!e) Q.bien++;
  // Si ya la jugás siempre, o no le tocaba, acertarla no cambia nada.
  if (!e && (s ? !vence(x) : x.firme)) return;
  const t = Date.now(),
    n = s ? JSON.parse(JSON.stringify(s)) : { u: x.u, ef: 2.5, iv: 0, reps: 0, lapses: 0, first: t };
  espaciar(n, e, t);
  n.last = t;
  cambiar('aperturas', MIO, () => (MIO.pos[x.id] = n));
}
function miJuega(u) {
  const Q = O.m,
    x = miNodo();
  if (Q.fin || !x?.mia) return;
  clearTimeout(apT);
  movi();
  const c = new Chess(senda(Q.us).fens.at(-1)),
    m = jugar(c, u);
  sonar(m, O.lado);
  if (u === x.u) return miBien(x, Q.err ? 2 : Q.pista ? 1 : 0);
  const j = x.jugadas.find(a => a.u === u),
    i = B?.K.get(x.key),
    teo = i != null && B.E[i].some(a => a.u === u),
    // Una jugada tuya que no cuesta nada no es un error: solo se pide la otra.
    vale = j && j.n >= 2 && j.c != null && j.c < 2,
    san = `<b>${X(m.san)}</b>`;
  if (!vale) {
    Q.err = 1;
    Q.mal++;
    setTimeout(suena, 130, 'wrong');
  }
  Q.fen = c.fen();
  Q.u = u;
  Q.nota = '';
  Q.msg = vale
    ? `<p>${san} también es buena. Buscá la otra, la que más jugás.</p>`
    : j && j.c >= 5
      ? `<p class="mal">${san} es la que solés jugar, y te cuesta ${num(j.c, 1)} puntos de chances de ganar.</p><p class="mut">Hay una mejor.</p>`
      : `<p class="mal">${san} ${teo ? 'es teoría, pero no es la de tu repertorio.' : 'no es la de tu repertorio.'}</p><p class="mut">Intentá otra.</p>`;
  if (j && j.c >= 5 && u !== x.antes) Q.msg = `<p class="mal">${san} cuesta ${num(j.c, 1)} puntos de chances de ganar.</p><p class="mut">Hay una mejor.</p>`;
  if (vale && x.por !== 'tuya') Q.msg = `<p>${san} también es buena. Buscá la de tu repertorio.</p>`;
  miQ();
  apT = setTimeout(() => {
    if (O.m !== Q || !Q.fen) return;
    Q.fen = null;
    Q.u = '';
    if (VISTA === 'aperturas') miQ();
  }, 900);
}
function miBien(x, e) {
  const Q = O.m;
  miAnota(x, e);
  if (e === 1) Q.ay++;
  Object.assign(Q, { us: [...Q.us, x.u], fen: null, u: '', pista: 0, err: 0, msg: e ? '' : '<p class="bien"><b>Bien.</b></p>', nota: tuNota(x) });
  miRival();
  miQ();
}
function miRival() {
  const Q = O.m,
    x = miNodo(),
    r = MI(),
    c = senda(Q.us),
    k = c.keys.at(-1),
    hijo = u => r.nodos.get(1 - k[0] + journeyRepertorio.step(k.slice(1), u)),
    L = (x?.resp || []).map(a => ({ ...a, x: hijo(a.u) })).filter(a => a.x?.mia);
  if (!L.length) {
    Q.fin = 1;
    setTimeout(suena, 250, Q.mal || Q.ay ? 'end' : 'correct');
    return;
  }
  // Contesta como tus rivales, con más peso para lo que te falta.
  const w = a => (a.n + 1) * (vence(a.x) || duda(a.x) ? 3 : 1);
  let q = Math.random() * L.reduce((s, a) => s + w(a), 0),
    a = L[0];
  for (a of L) if ((q -= w(a)) <= 0) break;
  apT = setTimeout(
    () => {
      if (O.m !== Q) return;
      sonar(jugar(new Chess(c.fens.at(-1)), a.u), O.lado);
      Q.us = [...Q.us, a.u];
      if (VISTA === 'aperturas') miQ();
    },
    Q.nota ? 900 : 500,
  );
}
ACC.mimodo = v => {
  O.mmodo = v;
  miCola();
};
ACC.misig = () => {
  clearTimeout(apT);
  const x = O.m.L[0];
  O.m = { lado: O.lado, L: listaMi(O.mmodo) };
  // La que acabás de pasar queda para el final.
  if (O.m.L.length > 1 && O.m.L[0].id === x.id) O.m.L.push(O.m.L.shift());
  if (O.m.L.length) miAbre();
  miQ();
};
ACC.mirep = () => {
  miAbre();
  miQ();
};
ACC.mipista = () => {
  const x = miNodo();
  if (O.m.fin || !x?.mia) return;
  clearTimeout(apT);
  Object.assign(O.m, { pista: 1, fen: null, u: '' });
  miQ();
};
ACC.midice = () => {
  const x = miNodo();
  if (O.m.fin || !x?.mia) return;
  clearTimeout(apT);
  O.m.fen = null;
  O.m.err = 0;
  sonar(jugar(new Chess(senda(O.m.us).fens.at(-1)), x.u), O.lado);
  O.m.ay++;
  miBien(x, 2);
};
ACC.miver = () => {
  clearTimeout(apT);
  O.c = O.m.us;
  O.k = O.c.length - (O.m.fin ? 1 : 0);
  ir('ap-aprender');
};

/* En tus partidas: qué conviene cambiar y dónde no jugás siempre lo mismo. */
function miE() {
  const r = MI(),
    N = mias(r).filter(x => x.n >= journeyMiRepertorio.VECES),
    cam = N.filter(x => x.costoAntes != null && x.jugadas[0].u !== x.u && x.sola !== x.jugadas[0].u).sort((a, b) => b.jugadas[0].n * b.costoAntes - a.jugadas[0].n * a.costoAntes),
    dud = N.filter(x => !cam.includes(x) && x.n >= 8 && x.parte < 0.8).sort(porUrgencia).slice(0, 8),
    x = [...cam, ...dud].find(n => n.id === O.mnodo) || cam[0] || dud[0],
    // Lo que practicaste, en las partidas que jugaste después.
    fila = n => {
      const j = n.jugadas[0], c = senda(n.camino);
      return `<tr data-a data-k="minodo" data-v="${n.id}" tabindex="0" class="${n === x ? 'on' : ''}" ${tip(c.nom.at(-1) || 'Primera jugada', c.s.map((m, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + m.san).join(' '), ...n.jugadas.slice(0, 4).map(a => [sanMi(n, a.u), `${a.n} · ${a.pts} %`]))}><td style="text-align:left">${X(c.nom.at(-1) || 'Primera jugada')}</td><td style="text-align:left"><b>${nj(n.k, X(sanMi(n, j.u)))}</b></td><td style="text-align:left;color:var(--ape)">${X(sanMi(n, n.u === j.u ? n.jugadas[1].u : n.u))}</td><td>${j.n} de ${n.n}</td><td class="${j.n < 20 ? 'mut' : ''}">${j.pts} %</td><td class="${j.c >= 5 ? 'mal' : 'mut'}">${j.c == null ? '—' : j.c < 2 ? 'nada' : num(j.c, 1)}</td></tr>`;
    },
    tabla = (L, b) => `<table><thead><tr><th style="text-align:left">Apertura</th><th style="text-align:left">Jugás</th><th style="text-align:left">${b}</th><th>Veces</th><th>Puntos</th><th>Te cuesta</th></tr></thead><tbody>${L.map(fila).join('')}</tbody></table>`,
    d = despues(r);
  if (!N.length) {
    T.ver({ fen: INI, gira: !!O.lado });
    return ($('#ap').innerHTML = '<p>No hay partidas online con este color.</p>');
  }
  if (x) O.mnodo = x.id;
  const j = x?.jugadas[0],
    otra = x && (x.u === j.u ? x.jugadas[1]?.u : x.u);
  T.ver({ fen: x ? senda(x.camino).fens.at(-1) : INI, gira: !!O.lado, ult: x?.camino.at(-1) || '', flechas: x ? [[j.u, cam.includes(x) ? RO : 'var(--riv)'], [otra, 'var(--ape)']] : [] });
  $('#apb').innerHTML = x
    ? `<span class="fila" style="gap:18px;color:var(--ink)"><span class="cl"><i style="background:var(--${cam.includes(x) ? 'fmal' : 'riv'})"></i>Jugás ${X(sanMi(x, j.u))}</span><span class="cl"><i style="background:var(--ape)"></i>${cam.includes(x) ? 'Conviene' : 'También'} ${X(sanMi(x, otra))}</span></span>`
    : '';
  $('#ap').innerHTML =
    `<p style="font:500 23px/1.25 News;margin-bottom:6px">${cam.length ? `De ${N.length} posiciones frecuentes, tu jugada habitual es buena en ${N.length - cam.length}. En ${cam.length} conviene cambiarla.` : `En las ${N.length} posiciones frecuentes, tu jugada habitual es buena.`}</p><p class="mut ch" style="margin-bottom:20px">Sale de tus últimas ${miles(online().length)} partidas online. «Te cuesta» son puntos de chances de ganar, según Stockfish.</p>
 ${cam.length ? `<h2 style="margin-bottom:6px">Para cambiar</h2>${tabla(cam, 'Conviene')}` : ''}
 ${x ? `<div style="margin:18px 0 6px"><p>${X(cam.includes(x) || x.u !== j.u ? tuNota(x) : 'Ambas son buenas. Conservar una permite conocerla mejor.')}</p><div class="fila" style="margin-top:12px"><button class="bt" data-k="mival">Practicarla</button><button class="b2" data-k="miex">Verla en Aprender</button></div></div>` : ''}
 ${dud.length ? `<h2 style="margin:26px 0 6px">Jugadas alternadas</h2>${tabla(dud, 'También')}` : ''}
 ${d.length ? `<h2 style="margin:26px 0 6px">Resultados de la práctica en partidas nuevas</h2><table><thead><tr><th style="text-align:left">Apertura</th><th style="text-align:left">Tu jugada</th><th>La jugaste</th></tr></thead><tbody>${d.map(([n, a, b]) => `<tr><td style="text-align:left">${X(senda(n.camino).nom.at(-1))}</td><td style="text-align:left"><b>${nj(n.k, X(sanMi(n, n.u)))}</b></td><td class="${a === b ? 'bien' : a ? '' : 'mal'}">${a} de ${b}</td></tr>`).join('')}</tbody></table>` : ''}
 ${x ? `<h3 style="margin:26px 0 8px">Últimas partidas con ${X(sanMi(x, j.u))}</h3><div class="lst">${partidasCon(x, j.u).slice(0, 4).map(([g, k]) => filaP(g, 1, k)).join('')}</div>` : ''}`;
}
// Dónde pasó cada partida por una posición: [partida, media jugada].
function pasos(ids, L) {
  const o = [];
  for (const g of L) {
    let b = journeyRepertorio.START;
    for (let k = 0; k < Math.min(g.n, 24); k++) {
      if (k % 2 === g.yo && ids.has((k % 2) + b)) o.push([g, k, (k % 2) + b]);
      b = journeyRepertorio.step(b, jug(g, k));
    }
  }
  return o;
}
const partidasCon = (x, u) => pasos(new Set([x.key]), online().filter(g => g.yo === O.lado)).filter(([g, k]) => jug(g, k) === u);
function despues(r) {
  const N = new Map(mias(r).filter(carta).map(x => [x.key, x])),
    m = new Map();
  if (!N.size) return [];
  const desde = Math.min(...[...N.values()].map(x => carta(x).first));
  for (const [g, k, key] of pasos(new Set(N.keys()), online().filter(g => g.yo === O.lado && g.t > desde))) {
    const x = N.get(key);
    if (g.t <= carta(x).first) continue;
    const a = m.get(x) || m.set(x, [x, 0, 0]).get(x);
    a[2]++;
    if (jug(g, k) === x.u) a[1]++;
  }
  return [...m.values()].sort((a, b) => a[1] / a[2] - b[1] / b[2] || b[2] - a[2]).slice(0, 10);
}
const nodoId = () => mias(MI()).find(x => x.id === O.mnodo);
ACC.minodo = v => {
  O.mnodo = v;
  miE();
};
ACC.mival = () => {
  const x = nodoId();
  O.m = { lado: O.lado, L: [x], una: 1 };
  miAbre();
  ir('ap-practicar');
};
ACC.miex = () => {
  const x = nodoId();
  O.c = [...x.camino, x.u];
  O.k = x.k;
  ir('ap-aprender');
};

/* Reconocer: una posición que te tocó y cuatro nombres. */
// Las aperturas que jugaste dos veces o más: [nombre, partidas]. Sin ninguna, el ejercicio no se ofrece.
function recNombres() {
  const c = new Map();
  for (const g of online()) if (g.ap.includes(':')) c.set(g.ap, (c.get(g.ap) || 0) + 1);
  return [...c].filter(([, n]) => n >= 2);
}
function recNueva() {
  const L = online(),
    N = recNombres(),
    peso = ([n, v]) => {
      const [b, t] = MIO.rec[n] || [0, 0];
      return Math.sqrt(v) * (t ? 0.3 + 3 * (1 - b / t) : 1.5) * (n === O.rec?.n ? 0 : 1);
    };
  let q = Math.random() * N.reduce((s, a) => s + peso(a), 0),
    n = N[0]?.[0];
  for (const a of N) {
    n = a[0];
    if ((q -= peso(a)) <= 0) break;
  }
  const S1 = L.filter(g => g.ap === n),
    g = S1[Math.floor(Math.random() * S1.length)],
    us = Array.from({ length: Math.min(g.n, 40) }, (_, k) => jug(g, k)),
    cm = senda(us),
    k = cm.nom.findIndex(a => a === n),
    pasa = new Set(cm.nom), // los nombres por los que pasó también serían ciertos
    f = n.split(':')[0],
    mezcla = l => l.map(a => [Math.random(), a]).sort((a, b) => a[0] - b[0]).map(a => a[1]),
    otras = N.map(a => a[0]).filter(a => !pasa.has(a)),
    // Una de la misma familia, si hay, y el resto de otras.
    igual = mezcla(otras.filter(a => a.split(':')[0] === f)).slice(0, 1),
    op = [...igual, ...mezcla(otras.filter(a => a.split(':')[0] !== f))].slice(0, 3);
  O.rec = { n, us: us.slice(0, k), op: mezcla([n, ...op]), dio: '', bien: O.rec?.bien || 0, tot: O.rec?.tot || 0, gira: g.yo };
}
function recV() {
  const r = O.rec,
    c = senda(r.us),
    [b, t] = MIO.rec[r.n] || [0, 0];
  T.ver({ fen: c.fens.at(-1), gira: !!r.gira, ult: r.us.at(-1) || '' });
  $('#apb').innerHTML = '';
  $('#ap').innerHTML =
    `<p class="mut">Reconocer aperturas${r.tot ? ` · ${r.bien} de ${r.tot}` : ''}</p><h1 style="margin:6px 0 12px">¿Qué apertura es?</h1><div class="lin" style="min-height:62px;align-content:start">${c.s.map((m, i) => `<span style="padding:3px 7px">${i % 2 ? '' : i / 2 + 1 + '. '}${X(m.san)}</span>`).join('')}</div>
 <div class="lst" style="margin-top:14px;max-width:560px">${r.op.map((n, i) => `<button class="r" style="grid-template-columns:1fr auto" data-k="recdice" data-v="${i}" ${r.dio ? 'disabled' : ''}><b class="${r.dio && n === r.n ? 'bien' : r.dio === n ? 'mal' : ''}">${X(n)}</b><span class="ch ${n === r.n ? 'bien' : 'mal'}">${r.dio && n === r.n ? 'Correcto' : r.dio === n ? 'Incorrecto' : ''}</span></button>`).join('')}</div>
 <div style="min-height:58px;margin-top:14px">${r.dio ? `<p class="mut">La reconociste ${b} de ${plural(t, 'vez', 'veces')}.</p>` : ''}</div><div class="fila">${r.dio ? '<button class="bt" data-k="recya">Siguiente</button><button class="b2" data-k="recver">Verla en Aprender</button>' : ''}<button class="lk" data-k="recfin">Volver a los exámenes</button></div>`;
}
ACC.recya = () => {
  recNueva();
  recV();
};
ACC.recdice = v => {
  const r = O.rec;
  if (r.dio) return;
  r.dio = r.op[v];
  const ok = r.dio === r.n,
    [b, t] = MIO.rec[r.n] || [0, 0];
  r.tot++;
  if (ok) r.bien++;
  suena(ok ? 'correct' : 'wrong');
  cambiar('aperturas', MIO, () => (MIO.rec[r.n] = [b + ok, t + 1]));
  recV();
};
ACC.recver = () => {
  const r = O.rec;
  O.lado = r.gira;
  O.c = r.us;
  O.k = r.us.length;
  O.rec = null;
  if (repBase() === 'prop') cambiar('aperturas', MIO, () => (MIO.base = 'mio'));
  ir('ap-aprender');
};
ACC.recfin = () => {
  O.rec = null;
  apX();
};
