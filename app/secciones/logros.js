/* ---------- Logros y papelones: salen de las partidas del ritmo elegido y cada uno abre su partida ---------- */
const mejorDe = (l, f) => l.reduce((b, g) => (!b || f(g) > f(b) ? g : b), null),
  quien = g => `${X(g.opp)}, ${fecha(g.t)}`,
  conPct = v => v + '<small> %</small>',
  // Las casuales no cuentan para el rival más alto o más bajo. El nivel de Maia sí. En Lichess, 1500 justo es una cuenta recién creada.
  conNivel = g => g.o && (g.pool === 'Maia' || (g.rated && !(g.o === 1500 && g.pool.startsWith('Lichess')))),
  enOrden = L => [...L].sort((a, b) => a.t - b.t);
// La serie más larga de partidas seguidas que cumplen algo: cuántas y la última.
function racha(L, ok) {
  let n = 0,
    b = 0,
    g1 = null;
  for (const g of enOrden(L)) {
    n = ok(g) ? n + 1 : 0;
    if (n > b) [b, g1] = [n, g];
  }
  return [b, g1];
}
// El día (desde las 5) con más partidas de un resultado y ninguna del otro.
function diaDe(L, si, no) {
  const D = new Map();
  for (const g of L) {
    const k = journeyDay.key(g.t),
      d = D.get(k) || D.set(k, { n: 0, no: 0, g }).get(k);
    if (g.res === si) d.n++, d.g.res !== si && (d.g = g);
    if (g.res === no) d.no++;
  }
  return mejorDe([...D.values()].filter(d => !d.no), d => d.n);
}
// Tus jugadas de una partida analizada, con su costo y su tiempo.
const tuyas = function* (g) {
  for (let k = g.yo; k < g.n; k += 2) yield k;
};
function calcLogros(L) {
  const o = [],
    a = (v, h, p, g, k) => o.push({ v, h, p, g, k }),
    W = L.filter(g => g.res === 2),
    ev = W.filter(g => g.ev),
    mt = W.filter(g => g.fin === 0);
  const v = mejorDe(ev.filter(g => !g.fin || g.fin === 1), g => -g.lado[g.yo].mi);
  if (v && v.lado[v.yo].mi < 15) a(conPct(v.lado[v.yo].mi), 'La remontada', `Llegaste a tener ${v.lado[v.yo].mi} % de chances y ganaste. ${quien(v)}`, v);
  const al = mejorDe(W.filter(conNivel), g => g.o);
  if (al) a(al.o, 'El rival más alto que venciste', quien(al), al);
  const f = mejorDe(W.filter(g => g.r && g.rated && conNivel(g)), g => g.o - g.r);
  if (f && f.o > f.r) a('+' + (f.o - f.r), 'La sorpresa más grande', `Victoria contra un ${f.o} con ${f.r}. ${quien(f)}`, f);
  // Las primeras 20 de cada cuenta no valen: el rating todavía se está acomodando.
  const van = {},
    rt = mejorDe(enOrden(L).filter(g => g.r && g.rated && (van[g.cta] = (van[g.cta] || 0) + 1) > 20), g => g.r);
  if (rt) a(rt.r, 'Tu rating más alto', `Al empezar esa partida. ${quien(rt)}`, rt);
  const p = mejorDe(ev.filter(g => g.n >= 50), g => g.acc[g.yo]);
  if (p) a(conPct(p.acc[p.yo]), 'Tu victoria más precisa', `En ${Math.ceil(p.n / 2)} jugadas. ${quien(p)}`, p);
  const li = mejorDe(ev.filter(g => !(g.lado[g.yo].gr + g.lado[g.yo].er + g.lado[g.yo].im)), g => g.n);
  if (li && li.n >= 40) a(Math.ceil(li.n / 2), 'La victoria más larga sin imprecisiones', `Jugadas sin una sola imprecisión. ${quien(li)}`, li);
  const [b, bg] = racha(L, g => g.res === 2);
  if (b > 2) a(b, 'Racha de victorias', `Hasta el ${fecha(bg.t)}`, bg);
  const [nb, ng] = racha(L, g => g.res > 0);
  if (nb > Math.max(3, b)) a(nb, 'Racha sin perder', `Victorias y tablas, hasta el ${fecha(ng.t)}`, ng);
  const di = diaDe(L, 2, 0);
  if (di?.n > 2) a(di.n + '-0', 'Mejor día', `Más victorias en un día sin perder ninguna. ${fecha(di.g.t)}`, di.g);
  const q = mejorDe(mt, g => -g.n);
  if (q) a(Math.ceil(q.n / 2), 'Tu mate más rápido', `Jugadas hasta el mate. ${quien(q)}`, q);
  // Material antes de tu última jugada, visto desde tu lado.
  const mm = mejorDe(mt.filter(g => (g.n - 1) % 2 === g.yo), g => -C[5][g.a + g.n - 1]),
    dm = mm && 20 - C[5][mm.a + mm.n - 1];
  if (dm >= 3) a('−' + dm, 'Mate con menos piezas', `Diste mate con ${dm} puntos menos de material. ${quien(mm)}`, mm);
  const rj = mejorDe(W.filter(g => (g.fin === 0 || g.fin === 1) && g.n > 40 && C[3][g.a + g.n - 1 - ((g.n - 1 - g.yo) % 2)] < 255), g => -C[3][g.a + g.n - 1 - ((g.n - 1 - g.yo) % 2)]),
    qr = rj && C[3][rj.a + rj.n - 1 - ((rj.n - 1 - rj.yo) % 2)];
  if (rj && qr <= 5) a(conPct(qr || '<1'), 'Victoria con menos tiempo', `Reloj restante al ganar. ${quien(rj)}`, rj);
  const ve = venganza(L);
  if (ve) a(ve[1], 'Revancha', `Derrotas seguidas contra ${X(ve[0].opp)} antes de ganarle, el ${fecha(ve[0].t)}`, ve[0]);
  const raro = (bit, v, h, p, l = W) => { const g = l.find(g => g.sp & bit); if (g) a(v, h, (p ? p + ' ' : '') + quien(g), g); };
  raro(32, '♞', 'Mate ahogado', 'El rey rival no tenía casillas de escape.');
  raro(16, '0-0', 'Mate enrocando', '');
  raro(8, '♛', 'Mate coronando', 'La última jugada fue una coronación.');
  raro(4, '♘', 'Subpromoción', 'Coronación con una pieza distinta de la dama.', L);
  const pm = mt.find(g => g.mp === 1);
  if (pm) a('♟', 'Mate con un peón', quien(pm), pm);
  const rm = mt.find(g => g.mp === 6 && !(g.sp & 16));
  if (rm) a('♚', 'Mate moviendo el rey', `Un jaque a la descubierta. ${quien(rm)}`, rm);
  const lg = mejorDe(W, g => g.n);
  if (lg) a(Math.ceil(lg.n / 2), 'Tu victoria más larga', `Jugadas. ${quien(lg)}`, lg);
  return o;
}
// El rival que más veces seguidas te había ganado cuando por fin le ganaste.
function venganza(L) {
  const D = new Map();
  let b = null;
  for (const g of enOrden(L)) {
    if (g.pool === 'Maia' || g.opp === 'Anónimo') continue;
    const n = D.get(g.opp) || 0;
    if (g.res === 2 && n > (b ? b[1] : 1)) b = [g, n];
    D.set(g.opp, g.res === 0 ? n + 1 : g.res === 2 ? 0 : n);
  }
  return b;
}
function calcPapelones(L) {
  const o = [],
    a = (v, h, p, g, k) => o.push({ v, h, p, g, k }),
    D = L.filter(g => g.res === 0),
    ev = D.filter(g => g.ev);
  const e = mejorDe(ev, g => g.lado[g.yo].ma);
  if (e && e.lado[e.yo].ma > 85) a(conPct(e.lado[e.yo].ma), 'Mayor ventaja perdida', `Llegaste a tener ${e.lado[e.yo].ma} % de chances y perdiste. ${quien(e)}`, e);
  // La jugada que más chances costó de todas.
  let ca = null,
    pe = null;
  for (const g of L) {
    if (!g.ev) continue;
    for (const k of tuyas(g)) {
      const d = drop(g, k),
        s = C[2][g.a + k];
      if (!ca || d > ca[1]) ca = [g, d, k];
      if (d >= 15 && s < 250 && (!pe || s > pe[1])) pe = [g, s, k];
    }
  }
  if (ca) a('−' + ca[1], 'El error más costoso', `Puntos de chances perdidos con ${sanEn(ca[0], ca[2])}. ${quien(ca[0])}`, ca[0], ca[2]);
  if (pe?.[1] >= 30) a(reloj(pe[1]), 'Error con más reflexión', `Tiempo pensado antes de ${sanEn(pe[0], pe[2])}, un error grave. ${quien(pe[0])}`, pe[0], pe[2]);
  const ba = mejorDe(D.filter(conNivel), g => -g.o);
  if (ba) a(ba.o, 'El rival más bajo que te ganó', quien(ba), ba);
  const [r, rg] = racha(L, g => g.res === 0);
  if (r > 2) a(r, 'Racha de derrotas', `Hasta el ${fecha(rg.t)}`, rg);
  const di = diaDe(L, 0, 2);
  if (di?.n > 2) a('0-' + di.n, 'Peor día', `Más derrotas en un día sin ganar ninguna. ${fecha(di.g.t)}`, di.g);
  const q = mejorDe(D.filter(g => g.fin === 0), g => -g.n);
  if (q) a(Math.ceil(q.n / 2), 'El mate más rápido recibido', `Jugadas. ${quien(q)}`, q);
  const ti = mejorDe(ev.filter(g => g.fin === 2), g => alFinal(g));
  if (ti && alFinal(ti) >= 70) a(conPct(alFinal(ti)), 'Derrota por tiempo con ventaja', `Tus chances cuando se acabó el tiempo. ${quien(ti)}`, ti);
  const ah = mejorDe(L.filter(g => g.res === 1 && g.fin === 3 && g.ev && (g.n - 1) % 2 === g.yo && C[6][g.a + g.n - 1] >= 70 && !new Chess(fenEn(g, g.n)).moves().length), g => C[6][g.a + g.n - 1]);
  if (ah) a(conPct(C[6][ah.a + ah.n - 1]), 'Ahogado con ventaja', `Tus chances antes de dejarlo sin jugadas y hacer tablas. ${quien(ah)}`, ah, ah.n - 1);
  const pr = mejorDe(ev.filter(g => g.n >= 30), g => -g.acc[g.yo]);
  if (pr) a(conPct(pr.acc[pr.yo]), 'Tu derrota menos precisa', `En ${Math.ceil(pr.n / 2)} jugadas. ${quien(pr)}`, pr);
  return o;
}
const reloj = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`,
  // Chances tuyas en la última posición, de 0 a 100.
  alFinal = g => { const w = Math.round(gan(cp(g, g.n))); return g.yo ? 100 - w : w; },
  sanEn = (g, k) => { const m = jugar(new Chess(fenEn(g, k)), jug(g, k)); return `${(k >> 1) + 1}${k % 2 ? '…' : '.'} ${X(m?.san || '')}`; };
const logroH = x =>
  `<div class="logro"><span class="n">${x.v}</span><div><h3>${x.h}</h3><p class="mut">${x.p}</p>${x.g ? `<a class="lk" href="${partidaURL(x.g, x.k)}">Ver la partida</a>` : ''}</div></div>`;
// Metas con escalones. Cada una es [nombre, qué partidas cuentan, escalones]; mal = las que no querés sumar.
const METAS = [
    ['Partidas jugadas', () => 1, [50, 100, 250, 500, 1000, 1500, 2000, 3000]],
    ['Victorias', g => g.res === 2, [25, 50, 100, 250, 500, 750, 1000, 1500]],
    ['Mates dados', g => g.res === 2 && g.fin === 0, [10, 25, 50, 100, 200, 300, 400, 500, 750]],
    ['Victorias contra rivales 100 puntos arriba', g => g.res === 2 && g.r && g.o - g.r >= 100, [1, 5, 10, 25, 50, 100, 200]],
    ['Partidas perdidas que ganaste', g => g.res === 2 && g.ev && g.lado[g.yo].mi < 20, [1, 10, 25, 50, 100, 200, 300]],
    ['Victorias sin errores graves', g => g.res === 2 && g.ev && !g.gr, [10, 25, 50, 100, 200, 400, 600]],
    ['Partidas sin errores hasta la 20', g => g.ev && g.n >= 40 && !g.lado[g.yo].lim, [1, 10, 25, 50, 100, 200, 300]],
    ['Partidas con 95 % de precisión o más', g => g.ev && g.n >= 40 && g.acc[g.yo] >= 95, [1, 5, 10, 25, 50, 100]],
    ['Partidas en las que coronaste', g => (g.sp & 6) > 0, [5, 10, 25, 50, 100, 200, 300]],
  ],
  METAS_MAL = [
    ['Mates no vistos', g => (g.reasons || []).filter(r => r[1] === 2).length, [10, 25, 50, 100, 200, 400]],
    ['Piezas perdidas sin compensación', g => (g.reasons || []).filter(r => r[1] === 3).length, [50, 100, 250, 500, 750, 1000]],
    ['Partidas ganadas que perdiste', g => g.res === 0 && g.ev && g.lado[g.yo].ma > 80, [10, 25, 50, 100, 200, 300]],
    ['Derrotas por tiempo', g => g.res === 0 && g.fin === 2, [5, 10, 25, 50, 100, 200]],
  ];
// Cuánto llevás y en qué partida pasaste cada escalón. f devuelve sí o no, o cuántas veces pasó en esa partida.
function meta(L, [n, f, E]) {
  let v = 0;
  const pasos = [];
  for (const g of L) {
    v += Number(f(g));
    while (pasos.length < E.length && v >= E[pasos.length]) pasos.push([E[pasos.length], g]);
  }
  return { n, v, pasos, sig: E[pasos.length] };
}
const metaH = (L, mal) => m => {
  const x = mal ? 'mal' : 'ac';
  return `<div class="cons" ${tip(m.n, ['Llevás', m.v, x], m.sig && ['Próximo objetivo', m.sig], ...m.pasos.slice(-4).map(([e, g]) => ['Llegaste a ' + e, fecha(g.t)]))}><div class="fila" style="justify-content:space-between"><span>${m.n}</span><b class="num">${m.v}${m.sig ? `<span class="mut" style="font-weight:400"> de ${m.sig}</span>` : ''}</b></div><div class="prog${mal ? ' mal' : ''}"><i style="width:${m.sig ? Math.min(100, (m.v / m.sig) * 100) : 100}%"></i></div><div class="esc">${m.pasos.map(([e]) => `<i>${e}</i>`).join('')}</div></div>`;
};
function logros(L, el) {
  const W = L.filter(g => g.res === 2),
    T1 = enOrden(L),
    P = calcPapelones(L),
    pz = ['Peón', 'Caballo', 'Alfil', 'Torre', 'Dama', 'Rey'].map((n, i) => [n, W.filter(g => g.mp === i + 1).length]).filter(x => x[1]),
    m = Math.max(1, ...pz.map(x => x[1])),
    tot = pz.reduce((s, x) => s + x[1], 0);
  el.innerHTML = `<div class="g12"><section class="c7"><h2>Récords</h2><div class="marcas">${calcLogros(L).map(logroH).join('')}</div>${P.length ? `<h2 style="margin-top:44px">Papelones</h2><p class="mut">Registro de los errores más frecuentes.</p><div class="marcas papel">${P.map(logroH).join('')}</div>` : ''}</section>
 <section class="c5"><h2>Próximos objetivos</h2>${METAS.map(x => meta(T1, x)).filter(x => x.v).map(metaH(L)).join('')}<h2 style="margin:34px 0 4px">Para mejorar</h2>${METAS_MAL.map(x => meta(T1, x)).filter(x => x.v).map(metaH(L, 1)).join('')}
 ${pz.length ? `<h2 style="margin:34px 0 12px">Mates por pieza</h2>${pz.map(([n, v]) => `<div class="bar" style="grid-template-columns:80px minmax(0,1fr) 40px;min-height:36px" ${tip(n, ['Mates', v, 'ac'], ['De tus mates', Math.round((v / tot) * 100) + ' %'])}><span>${n}</span><span class="p"><i style="width:${(v / m) * 100}%"></i></span><b>${v}</b></div>`).join('')}` : ''}</section></div>`;
}
