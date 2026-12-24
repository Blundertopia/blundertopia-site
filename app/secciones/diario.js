/* ---------- Actividad ---------- */
// Jugadas tuyas por día, de todos los ritmos. Los ejercicios salen de lo que guardó la app.
const clave = d => d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(),
  DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
// Por día: p, tus jugadas en partidas; e, en ejercicios; gs, las partidas. Las de la app salen del contador de cada visita.
let ACTI = null,
  ACTI_G = null;
function porDia() {
  if (ACTI && ACTI_G === G) return ACTI;
  ACTI = new Map();
  ACTI_G = G;
  const dia = k => ACTI.get(k) || ACTI.set(k, { p: 0, e: 0, gs: [] }).get(k),
    maia = new Map();
  for (const g of G) {
    if (g.pool === 'PGN') continue;
    const k = clave(LOC(g.t)),
      n = g.yo ? g.n >> 1 : (g.n + 1) >> 1,
      d = dia(k);
    d.p += n;
    d.gs.push(g);
    if (g.pool === 'Maia') maia.set(k, (maia.get(k) || 0) + n);
  }
  for (const [f, x] of DIAS_MOV) {
    const k = +f.replace(/-/g, '');
    if (x.app > (maia.get(k) || 0)) dia(k).e += x.app - (maia.get(k) || 0);
  }
  return ACTI;
}
const nombreDia = d => `${DIAS[d.getDay()][0].toUpperCase() + DIAS[d.getDay()].slice(1)} ${d.getDate()} ${MES[d.getMonth()]} ${d.getFullYear()}`;
const tipDia = (d, x) =>
  x
    ? tip(
        nombreDia(d),
        [plural(x.p + x.e, 'jugada', 'jugadas'), ''],
        x.gs.length && ['En partidas', miles(x.p)],
        x.e && ['En ejercicios', miles(x.e)],
        x.gs.length && [plural(x.gs.length, 'partida', 'partidas'), ''],
        ...[
          ['Ganadas', 2, 'gan'],
          ['Tablas', 1, 'emp'],
          ['Perdidas', 0, 'per'],
        ].map(([n, r, c]) => {
          const q = x.gs.filter(g => g.res === r).length;
          return q && [n, q, c];
        }),
      )
    : tip(nombreDia(d), 'Sin jugadas');
// Días seguidos con jugadas, hasta hoy o hasta ayer si hoy todavía no hay. El día empieza a las 5, como en el gráfico.
function diasSeguidos() {
  const m = porDia(),
    h = LOC(Date.now()),
    hay = i => {
      const x = m.get(clave(new Date(h.getFullYear(), h.getMonth(), h.getDate() - i)));
      return !!x && x.p + x.e > 0;
    },
    hoy = hay(0);
  let n = 0;
  while (hay(n + !hoy)) n++;
  return { n, hoy };
}
// Inicio: las últimas dos semanas.
function semana() {
  const m = porDia(),
    h = LOC(Date.now()),
    L = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() - 13 + i);
      return [d, m.get(clave(d))];
    }),
    tot = x => (x ? x.p + x.e : 0),
    mx = Math.max(40, ...L.map(([, x]) => tot(x)));
  return `<div class="sem">${L.map(
    ([d, x], i) =>
      `<span class="${i === 13 ? 'hoy' : ''}" ${tipDia(d, x)}><span>${tot(x) || ''}</span><em><i style="height:${(tot(x) / mx) * 100}%"></i></em><span>${i === 13 ? 'hoy' : d.getDate()}</span></span>`,
  ).join('')}</div>`;
}
// Día a día: varios gráficos con los mismos días en el eje. Solo entran los días con partidas del ritmo elegido.
function diario() {
  const L = G.filter(g => g.pool !== 'PGN' && (!S.dpool || g.pool === S.dpool) && (S.color === '' || g.yo === +S.color)).sort((a, b) => a.t - b.t),
    m = new Map();
  L.forEach((g, i) => {
    const k = clave(LOC(g.t)),
      d = m.get(k) || { k, d: LOC(g.t), gs: [] };
    d.gs.push(g);
    d.fin = i;
    m.set(k, d);
  });
  return { L, D: [...m.values()] };
}
const media = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
function pintaDia() {
  const { L, D: T1 } = diario(),
    N = +S.dn,
    ini = Math.max(0, T1.length - N * (S.dd + 1)),
    V = T1.slice(ini, ini + N),
    el = $('#dd');
  if (!el) return;
  if (!V.length) return (el.innerHTML = '<p>No hay partidas con esos filtros.</p>');
  V.forEach(d => {
    const e = d.gs.filter(g => g.ev),
      rt = d.gs.filter(g => g.r && g.rated);
    d.w = [2, 1, 0].map(q => d.gs.filter(g => g.res === q).length);
    d.pt = puntosDe(d.gs);
    d.pr = e.map(g => g.acc[g.yo]);
    d.mp = media(d.pr);
    d.gr = media(e.map(g => g.gr));
    d.rt = rt.length && S.dpool && S.dpool !== 'Maia' ? rt.at(-1).r : null;
    d.mov = d.fin >= 19 ? puntosDe(L.slice(d.fin - 19, d.fin + 1)) : null;
    d.tip = [
      nombreDia(d.d),
      `Partidas\t${d.gs.length}`,
      `Ganadas\t${d.w[0]}\tgan`,
      `Tablas\t${d.w[1]}\temp`,
      `Perdidas\t${d.w[2]}\tper`,
      `Puntos\t${d.pt} %`,
      d.mp != null && `Precisión\t${num(d.mp)} %${d.pr.length > 1 ? ` (de ${Math.min(...d.pr)} a ${Math.max(...d.pr)})` : ''}\tcal`,
      d.gr != null && `Graves por partida\t${num(d.gr, 1)}\tmal`,
      d.mov != null && `Últimas 20 partidas\t${d.mov} % de los puntos\tac`,
      d.rt && `Rating al cerrar\t${d.rt}\tac`,
    ]
      .filter(Boolean)
      .join('\n');
  });
  const g = V.flatMap(d => d.gs),
    W0 = g.filter(x => x.res === 2).length,
    E0 = g.filter(x => x.res === 1).length,
    bien = V.filter(d => d.w[0] > d.w[2]).length,
    mal = V.filter(d => d.w[0] < d.w[2]).length,
    rat = V.some(d => d.rt);
  el.innerHTML = `<div class="fila" style="justify-content:space-between;margin-bottom:22px"><p style="font:500 25px/1.25 News">${bien} días en positivo, ${mal} en negativo y ${V.length - bien - mal} ${V.length - bien - mal === 1 ? 'parejo' : 'parejos'}</p><div class="fila" style="gap:4px"><button class="ib" data-k="dmas" data-v="1" ${ini ? '' : 'disabled'}>← Anteriores</button><button class="ib" data-k="dmas" data-v="-1" ${S.dd ? '' : 'disabled'}>Siguientes →</button></div></div>
 ${[
   [
     'res',
     'Resultados',
     `<span class="cl"><i style="background:var(--gan)"></i>Ganadas ${W0}</span><span class="cl"><i style="background:var(--emp)"></i>Tablas ${E0}</span><span class="cl"><i style="background:var(--per)"></i>Perdidas ${g.length - W0 - E0}</span>`,
     190,
   ],
   ['pre', 'Precisión', '<span>Cada punto es una partida y la línea une el promedio del día</span>', 150],
   ['gra', 'Errores graves por partida', '<span>Promedio del día</span>', 120],
   ['pro', 'Puntos en tus últimas 20 partidas', '<span>Muestra la tendencia mejor que un solo día</span>', 130],
   ...(rat ? [['rti', 'Rating al cerrar el día', `<span>${X(S.dpool)}</span>`, 130]] : []),
 ]
   .map(
     ([k, t, s, h]) =>
       `<section class="dgr"><div class="fila" style="gap:8px 22px"><h3>${t}</h3><span class="mut ch fila" style="gap:6px 18px">${s}</span>${
         k === 'res'
           ? `<span style="margin-left:auto">${seg('prop', S.prop, [
               [0, 'Cantidad'],
               [1, 'Proporción'],
             ])}</span>`
           : ''
       }</div><svg class="cg" id="g-${k}" width="100%" height="${h}"></svg></section>`,
   )
   .join('')}
 <div id="deldia"></div>`;
  const W = $('#g-res').clientWidth,
    X0 = 44,
    bw = (W - X0) / V.length,
    cx = i => X0 + (i + 0.5) * bw,
    ab = Math.min(24, bw - 2);
  const eje = (h, lo, hi, ps, f) => {
    const y = v => h - 24 - ((v - lo) / (hi - lo)) * (h - 34);
    let t = '';
    for (const q of ps)
      t += `<path d="M${X0} ${y(q)}H${W}" stroke="var(--${f && lo + hi === 100 && q === 50 ? 'mut' : 'ln'})"/><text x="0" y="${y(q) + 4}">${f ? f(q) : q}</text>`;
    let ux = -99,
      an = V[0].d.getFullYear();
    V.forEach((d, i) => {
      const a = d.d.getFullYear();
      if (cx(i) - ux > 58 && cx(i) < W - 14) {
        ux = cx(i);
        t += `<text x="${cx(i)}" y="${h - 4}" text-anchor="middle">${d.d.getDate()} ${MES[d.d.getMonth()]}</text>`;
      }
      if (a !== an) {
        t += `<path d="M${X0 + i * bw} 0V${h - 20}" stroke="var(--mut)"/>` + (h > 180 ? `<text x="${X0 + i * bw + 6}" y="11">${a}</text>` : '');
        an = a;
      }
    });
    return [y, t];
  };
  const zonas = h =>
    V.map(
      (d, i) =>
        `<rect class="zo" x="${X0 + i * bw}" y="0" width="${bw}" height="${h - 20}" data-k="dia" data-v="${d.k}" data-tip="${X(d.tip)}" ${S.dia === d.k ? 'data-on' : ''}/>`,
    ).join('');
  const paso = (m, n = 4) => {
    const p = [1, 2, 5, 10, 20, 50].find(p => m / p <= n) || 100;
    return Array.from({ length: Math.floor(m / p) + 1 }, (_, i) => i * p);
  };
  const linea1 = (f, y, co = 'ac') => {
    let d = '',
      p = 0,
      o = '';
    V.forEach((v, i) => {
      const q = f(v);
      if (q == null) {
        p = 0;
        return;
      }
      d += (p ? 'L' : 'M') + cx(i).toFixed(1) + ' ' + y(q).toFixed(1);
      p = 1;
      if (V.length < 40) o += `<circle cx="${cx(i)}" cy="${y(q)}" r="4" fill="var(--${co})" stroke="var(--bg)" stroke-width="2"/>`;
    });
    return `<path d="${d}" fill="none" stroke="var(--${co})" stroke-width="2" stroke-linejoin="round"/>${o}`;
  };
  {
    const h = 190,
      mx = S.prop ? 100 : Math.max(4, ...V.map(d => d.gs.length)),
      [y, t] = eje(h, 0, mx, S.prop ? [0, 50, 100] : paso(mx), S.prop ? v => v + ' %' : null);
    $('#g-res').innerHTML =
      t +
      V.map((d, i) => {
        let b = 0;
        return [
          [0, 'gan'],
          [1, 'emp'],
          [2, 'per'],
        ]
          .map(([j, c]) => {
            const n = S.prop ? (d.w[j] / d.gs.length) * 100 : d.w[j];
            if (!n) return '';
            const y1 = y(b + n),
              y0 = y(b);
            b += n;
            return `<rect x="${cx(i) - ab / 2}" y="${y1 + 1}" width="${ab}" height="${Math.max(1, y0 - y1 - 2)}" fill="var(--${c})"/>`;
          })
          .join('');
      }).join('') +
      zonas(h);
  }
  {
    const h = 150,
      a = V.flatMap(d => d.pr),
      lo = Math.max(0, Math.floor((Math.min(90, ...a) - 1) / 10) * 10),
      [y, t] = eje(h, lo, 100, [lo, (lo + 100) / 2, 100], v => num(v) + ' %');
    $('#g-pre').innerHTML =
      t +
      V.map((d, i) => d.pr.map(p => `<circle cx="${cx(i)}" cy="${y(p)}" r="3" fill="var(--riv)" opacity=".75"/>`).join('')).join('') +
      linea1(d => d.mp, y, 'cal') +
      zonas(h);
  }
  {
    const h = 120,
      mx = Math.max(2, ...V.map(d => d.gr || 0)),
      [y, t] = eje(h, 0, mx, paso(mx, 3));
    $('#g-gra').innerHTML =
      t + V.map((d, i) => (d.gr ? `<rect x="${cx(i) - ab / 2}" y="${y(d.gr)}" width="${ab}" height="${y(0) - y(d.gr)}" fill="var(--mal)"/>` : '')).join('') + zonas(h);
  }
  {
    const h = 130,
      [y, t] = eje(h, 20, 80, [20, 50, 80], v => v + ' %');
    $('#g-pro').innerHTML = t + linea1(d => (d.mov == null ? null : Math.max(20, Math.min(80, d.mov))), y) + zonas(h);
  }
  if (rat) {
    const h = 130,
      a = V.map(d => d.rt).filter(Boolean),
      lo = Math.floor((Math.min(...a) - 5) / 50) * 50,
      hi = Math.ceil((Math.max(...a) + 5) / 50) * 50,
      [y, t] = eje(h, lo, hi, [lo, (lo + hi) / 2, hi]);
    $('#g-rti').innerHTML = t + linea1(d => d.rt, y) + zonas(h);
  }
  diaElegido();
}
function diaElegido() {
  const s = S.dia && porDia().get(S.dia),
    e = $('#deldia');
  if (!e) return;
  if (!s) return (e.innerHTML = '');
  const y = S.dia,
    d = new Date((y / 1e4) | 0, (((y / 100) | 0) % 100) - 1, y % 100);
  e.innerHTML = `<div class="fila" style="justify-content:space-between;margin:26px 0 12px"><h2>${d.getDate()} ${MES[d.getMonth()]} ${d.getFullYear()}, ${s.p + s.e} jugadas</h2><button class="lk" data-k="dia" data-v="${y}">Cerrar</button></div><div class="lst">${s.gs.map(g => filaP(g)).join('') || '<p class="mut">Ese día solo hubo ejercicios.</p>'}</div>`;
}
// Qué pasa dentro de un mismo día: la partida número tanto, y la que sigue a una victoria o a una derrota.
function dentro() {
  const { D: T1 } = diario(),
    A1 = [[], [], [], [], []],
    B = [[], []],
    E1 = ['1.ª', '2.ª', '3.ª', '4.ª a 6.ª', '7.ª o más'];
  for (const d of T1)
    d.gs.forEach((g, i) => {
      A1[i < 3 ? i : i < 6 ? 3 : 4].push(g);
      if (i) {
        const r = d.gs[i - 1].res;
        if (r !== 1) B[r ? 0 : 1].push(g);
      }
    });
  const de = desv([...A1, ...B].filter(l => l.length >= 30).map(puntosDe)),
    f = (n, l) =>
      l.length
        ? `<div class="bar ${l.length < 30 ? 'poco' : ''}" style="grid-template-columns:180px minmax(0,1fr) 60px 110px;min-height:42px" ${tipWDL(n, l)}><span>${n}</span>${medio(puntosDe(l), de)}<b>${puntosDe(l)} %</b><span class="mut">${l.length} partidas</span></div>`
        : '';
  return `<section class="c6"><h2>Puntos según la partida del día</h2>${E1.map((n, i) => f(n, A1[i])).join('')}</section><section class="c6"><h2>La partida siguiente, el mismo día</h2>${f('Después de ganar', B[0])}${f('Después de perder', B[1])}<p class="mut ch" style="margin-top:12px">La línea del medio es el 50 % de los puntos.</p></section>`;
}
ACC.dpool = v => {
  S.dpool = v;
  S.dd = 0;
  S.dia = null;
  estadisticas();
};
ACC.prop = v => {
  S.prop = +v;
  pintaDia();
};
ACC.dn = v => {
  S.dn = +v;
  S.dd = 0;
  estadisticas();
};
ACC.dmas = v => {
  S.dd = Math.max(0, S.dd + +v);
  pintaDia();
};
function actividad(_, el) {
  if (!porDia().size) return (el.innerHTML = '<p>No hay jugadas registradas. Este gráfico muestra la cantidad por día.</p>');
  const m = porDia(),
    K = [...m.keys()].sort((a, b) => a - b),
    tot = d => d.p + d.e,
    A1 = [...new Set(K.map(k => (k / 1e4) | 0))].sort((a, b) => b - a),
    mx = Math.max(...[...m.values()].map(tot)),
    mej = K.reduce((a, k) => (tot(m.get(k)) > tot(m.get(a)) ? k : a)),
    fk = k => new Date((k / 1e4) | 0, (((k / 100) | 0) % 100) - 1, k % 100);
  let r = 0,
    rm = 0,
    ru = 0,
    an = null;
  for (const k of K) {
    const d = fk(k);
    r = an && Math.round((d - an) / 864e5) === 1 ? r + 1 : 1;
    if (r > rm) {
      rm = r;
      ru = k;
    }
    an = d;
  }
  const F = k => {
    const d = fk(k);
    return `${d.getDate()} ${MES[d.getMonth()]} ${d.getFullYear()}`;
  };
  if (!m.has(S.dia)) S.dia = null;
  el.innerHTML = `<div id="dd"></div><div class="g12" style="margin:44px 0">${dentro()}</div><h2 style="margin-bottom:10px">Todas tus jugadas, año por año</h2><p style="max-width:900px">Tu día más activo fue el ${F(mej)}, con ${tot(m.get(mej))} jugadas. Tu racha más larga fue de ${rm} días seguidos, hasta el ${F(ru)}.</p><p class="mut ch" style="margin:10px 0 24px">Incluye las jugadas de todos los ritmos. El día empieza a las 5 de la mañana. Seleccioná un día para ver sus partidas.</p>
 <div class="anos"><div class="ano" style="border:0;padding:0"><span></span><div class="meses">${MES.map((x, i) => `<span style="left:${((i * 30.44 + 1) / 371) * 100}%">${x}</span>`).join('')}</div><span></span></div>
 ${A1.map(a => {
   const p = new Date(a, 0, 1),
     o = (p.getDay() + 6) % 7,
     n = Math.round((new Date(a + 1, 0, 1) - p) / 864e5),
     k0 = K.filter(k => ((k / 1e4) | 0) === a);
   let h = '';
   for (let i = 0; i < n; i++) {
     const d = new Date(a, 0, 1 + i),
       k = clave(d),
       x = m.get(k),
       st = i ? '' : `grid-row:${o + 1};`;
     h += x
       ? `<button class="v" style="${st}--q:${Math.round(22 + 78 * Math.sqrt(tot(x) / mx))}%" data-k="dia" data-v="${k}" ${tipDia(d, x)} aria-label="${nombreDia(d)}, ${tot(x)} jugadas" aria-pressed="${S.dia === k}"></button>`
       : `<button tabindex="-1" aria-hidden="true" style="${st}"></button>`;
   }
   return `<div class="ano"><h3>${a}</h3><div class="dias">${h}</div><p class="num"><b>${miles(k0.reduce((q, k) => q + tot(m.get(k)), 0))}</b> jugadas<br><span class="mut">en ${k0.length} ${k0.length === 1 ? 'día' : 'días'}</span></p></div>`;
 }).join('')}</div>`;
  // En el celular el año no entra entero y se desliza: arranca en tu último día con jugadas.
  const an1 = $('.anos'),
    ult = [...an1.querySelectorAll('.dias')][0]?.querySelectorAll('.v');
  if (ult?.length) an1.scrollLeft = ult[ult.length - 1].offsetLeft - an1.clientWidth + 60;
  pintaDia();
}
ACC.dia = v => {
  S.dia = S.dia === +v ? null : +v;
  pintaDia();
  if (!$('#deldia')) return;
  document.querySelectorAll('.dias [aria-pressed]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === S.dia));
  if (S.dia) $('#deldia').scrollIntoView({ block: 'center' });
};
