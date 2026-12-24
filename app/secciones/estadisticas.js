/* ---------- Estadísticas ---------- */
function base() {
  let L = G.filter(g => g.pool === S.pool);
  if (S.color !== '') L = L.filter(g => g.yo === +S.color);
  if (S.per === '100') L = L.slice(0, 100);
  else if (S.per === 'vieja' || S.per === 'nueva') L = L.filter(g => nueva(g) === (S.per === 'nueva'));
  else if (S.per !== '1000' && L[0]) L = L.filter(g => g.t > L[0].t - S.per * 864e5);
  return L;
}
// «Antes» son las partidas previas al día en que empezaste a usar la app.
const nueva = g => new Date(g.t).toISOString().slice(0, 10) >= journeyEpocas.CUT;
const PERIODOS = [
  ['1000', 'Todas tus partidas'],
  ['365', 'Último año'],
  ['90', 'Últimos 90 días'],
  ['100', 'Últimas 100'],
  ['nueva', 'Desde que usás la app'],
  ['vieja', 'De antes'],
];
const SUB = [
  ['resumen', 'Resumen'],
  ['explorador', 'Explorador'],
  ['aperturas', 'Aperturas'],
  ['errores', 'Errores'],
  ['tiempo', 'Tiempo'],
  ['actividad', 'Día a día'],
  ['antes', 'Antes y ahora'],
  ['logros', 'Logros'],
];
function estadisticas() {
  if (!POOLS().length && !(S.sub === 'actividad' && DIAS_MOV.size)) {
    app.innerHTML = `<div class="pag"><h1>Tus <em>estadísticas</em></h1>${sinPartidas('Las estadísticas se calculan con tus partidas.')}${journeyEjemplo.estadisticas()}</div>`;
    return journeyEjemplo.mejora($('.mejora'));
  }
  const L = base(),
    ps = POOLS().filter(p => cuantas(p) >= (p === 'Maia' ? 5 : 20) || p === S.pool);
  app.innerHTML = `<div class="pag"><div class="filt" style="margin:0"><h1 style="margin-right:auto">Tus <em>estadísticas</em></h1>${
    S.sub === 'actividad'
      ? sel('dpool', S.dpool, [['', 'Todos los ritmos'], ...POOLS().map(p => [p, p])]) +
        sel('dn', S.dn, [
          ['14', '14 días jugados'],
          ['30', '30 días jugados'],
          ['60', '60 días jugados'],
        ]) +
        sel('color', S.color, [
          ['', 'Los dos colores'],
          ['0', 'Con blancas'],
          ['1', 'Con negras'],
        ])
      : sel(
          'pool',
          S.pool,
          ps.map(p => [p, p]),
        ) +
        (S.sub === 'antes' ? '' : sel('per', S.per, PERIODOS)) +
        sel('color', S.color, [
          ['', 'Los dos colores'],
          ['0', 'Con blancas'],
          ['1', 'Con negras'],
        ])
  }</div><nav class="sub">${SUB.map(([k, n]) => `<a href="#est-${k}" ${k === S.sub ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav><div id="est"></div></div>`;
  ({ resumen, explorador, aperturas, errores, tiempo, actividad, antes, logros })[S.sub](L, $('#est'));
}
ACC.pool = v => {
  S.pool = v;
  S.arb = [];
  S.f = {};
  S.ap = null;
  guardar();
  estadisticas();
};
ACC.per = v => {
  S.per = v;
  guardar();
  estadisticas();
};
ACC.color = v => {
  S.color = v;
  S.arb = [];
  guardar();
  estadisticas();
};
const AREAS = [
  ['Apertura', 'acc', 'fase', 0],
  ['Medio juego', 'acc', 'fase', 1],
  ['Final', 'acc', 'fase', 2],
  ['Aprovechar errores del rival', 'aten'],
  ['Rematar partidas ganadas', 'conv'],
  ['Salvar partidas perdidas', 'ing'],
  ['Errores graves', 'grave'],
  ['Sin errores hasta la 20', 'limpia'],
  ['Tiempo por jugada', 'seg'],
];
// Fichas de los gráficos. El margen es el error típico por dos: fuera de él, la diferencia es difícil de explicar por azar.
const margen = m => (m.n > 1 ? 2 * m.se : null);
const tipMedida = (titulo, met, x, extra) => {
  const M = METRICAS[met],
    c = TEMA[met] || 'ac',
    q = M.j ? ['jugada', 'jugadas'] : ['partida', 'partidas'],
    fila = (n, m, k) => [n, val(M, m.m) + (m.n >= 5 && margen(m) >= 0.05 ? ` ± ${num(margen(m), M.d)}` : ''), k];
  return tip(
    titulo,
    fila('Vos', x.tu, c),
    x.ri && fila('Tus rivales', x.ri, 'riv'),
    ['Tus datos', plural(x.tu.n, ...q)],
    M.j && x.gs && ['En', plural(x.gs.size, 'partida', 'partidas')],
    x.tu.n < 30 && 'Con menos de 30 datos, este número puede cambiar mucho.',
    extra,
  );
};
const tipWDL = (titulo, L) => {
  const n = [2, 1, 0].map(r => L.filter(g => g.res === r).length),
    p = x => `${miles(x)} (${Math.round((x / (L.length || 1)) * 100)} %)`,
    s = L.filter(g => g.ev),
    a = s.length ? s.reduce((q, g) => q + g.acc[g.yo], 0) / s.length : null;
  return tip(
    titulo,
    ['Ganadas', p(n[0]), 'gan'],
    ['Tablas', p(n[1]), 'emp'],
    ['Perdidas', p(n[2]), 'per'],
    ['Puntos', L.length ? puntosDe(L) + ' %' : '—'],
    a != null && ['Precisión media', num(a) + ' %', 'cal'],
  );
};
const z = (a, b) => (a && b ? (a.m - b.m) / Math.hypot(a.se, b.se) : 0);
function dum([n, met, dim, v], L) {
  const M = METRICAS[met],
    x = uno(L, met, dim ? { [dim]: v } : {});
  if (!x || !x.ri) return '';
  const a = x.tu.m,
    b = x.ri.m,
    R = met === 'acc' ? [75, 100] : met === 'grave' ? [0, 16] : met === 'seg' ? [0, Math.max(a, b) * 1.5] : [0, 100],
    p = q => Math.max(0, Math.min(100, ((q - R[0]) / (R[1] - R[0])) * 100)),
    s = z(x.tu, x.ri),
    mej = M.mas < 0 || Math.abs(s) < 2 ? '' : s > 0 === M.mas > 0 ? 'bien' : 'mal';
  return `<button class="dum" style="${tema(met)}" data-k="preg" data-v="${met}|${dim ? 'fase' : met === 'grave' ? 'pieza' : 'fecha'}|" ${tipMedida(n, met, x, M.q)}><span>${n}</span><span class="eje"><i style="left:${Math.min(p(a), p(b))}%;width:${Math.abs(p(a) - p(b))}%;background:var(--t);opacity:.6"></i><s style="left:${p(b)}%"></s><b style="left:${p(a)}%"></b></span><span class="v">${val(M, a)}</span><span class="v mut">${val(M, b)}</span><span class="q">${mej === 'bien' ? 'mejor' : mej ? 'peor' : ''}</span></button>`;
}
// Consejos: solo diferencias grandes frente a lo esperable por azar (z > 2) y con muestra suficiente.
function consejos(L) {
  const o = [],
    a = (w, h, p, v, b) => o.push({ w, h, p, v, b }),
    s = uno(L, 'seg'),
    r = uno(L, 'reloj');
  if (s && s.ri && s.tu.n > 500 && z(s.tu, s.ri) < -3)
    a(
      9,
      'Margen de reloj sin usar.',
      `Tu promedio es de ${val(METRICAS.seg, s.tu.m)} por jugada y el de tus rivales, ${val(METRICAS.seg, s.ri.m)}. Conviene usar ese margen en posiciones con capturas o amenazas.`,
      'seg|fase|',
      'Ver el tiempo por fase',
    );
  const f = medir(L, 'grave', 'fase');
  if (f.length === 3) {
    const m = [...f].sort((x, y) => y.tu.m - x.tu.m),
      q = m[0].tu.m / m[2].tu.m;
    if (q > 1.25 && z(m[0].tu, m[2].tu) > 2)
      a(
        7,
        `${m[0].n === 'Medio juego' ? 'El medio juego' : m[0].n === 'Final' ? 'El final' : 'La apertura'} concentra tus errores.`,
        `Ahí cometés un error grave en ${val(METRICAS.grave, m[0].tu.m)} de las jugadas, contra ${val(METRICAS.grave, m[2].tu.m)} en ${m[2].n === 'Medio juego' ? 'el medio juego' : m[2].n === 'Final' ? 'el final' : 'la apertura'}.`,
        'grave|numero|',
        'Ver en qué jugadas',
      );
  }
  const st = medir(L, 'grave', 'situ'),
    mj = st.find(x => x.n === 'Mejor'),
    pa = st.find(x => x.n === 'Parejo');
  if (mj && pa && mj.tu.n > 200 && z(mj.tu, pa.tu) > 2)
    a(
      8,
      'Errores con ventaja.',
      `Con ventaja cometés un error grave en ${val(METRICAS.grave, mj.tu.m)} de las jugadas. En posiciones parejas, en ${val(METRICAS.grave, pa.tu.m)}.${mj.ri ? ` En tus rivales, ${val(METRICAS.grave, mj.ri.m)}.` : ''}`,
      'grave|situ|',
      'Ver según la posición',
    );
  const ap = medir(L, 'puntos', 'aper'),
    tot = uno(L, 'puntos');
  if (tot)
    for (const x of ap) {
      if (x.tu.n >= 12 && x.k !== 'Sin nombre' && (tot.tu.m - x.tu.m) / x.tu.se > 1.6) {
        a(
          6,
          `Repasá la ${x.n}.`,
          `Sacás ${val(METRICAS.puntos, x.tu.m)} de los puntos en ${x.tu.n} partidas. Tu promedio es ${val(METRICAS.puntos, tot.tu.m)}.`,
          'aper:' + x.k,
          'Ver la apertura',
        );
        break;
      }
    }
  for (const [n, met, dim, v] of AREAS.slice(0, 6)) {
    const x = uno(L, met, dim ? { [dim]: v } : {});
    if (x && x.ri && x.tu.n > 60 && z(x.tu, x.ri) < -2)
      a(
        8.5,
        `${n}: por debajo de tus rivales.`,
        `Tu valor: ${val(METRICAS[met], x.tu.m)}. Rivales: ${val(METRICAS[met], x.ri.m)}.`,
        met + '|' + (dim || 'fecha') + '|',
        'Ver el detalle',
      );
  }
  return o.sort((x, y) => y.w - x.w);
}
ACC.preg = v => {
  if (v.startsWith('aper:')) {
    S.ap = v.slice(5);
    S.sub = 'aperturas';
  } else {
    const [m, d, f] = v.split('|');
    S.met = m;
    S.dim = d;
    S.f = f ? JSON.parse(f) : {};
    S.sub = 'explorador';
  }
  S.barra = null;
  guardar();
  ir('est-' + S.sub);
};
// Los puntos se leen contra el 50 %: la barra sale de esa línea hacia el lado que corresponde.
const desv = l => Math.max(10, Math.ceil(Math.max(0, ...l.map(m => Math.abs(m - 50))) / 5) * 5),
  medio = (m, e) => {
    const d = (Math.min(e, Math.abs(m - 50)) / e) * 50;
    return `<span class="medio"><i style="width:${d}%;${m < 50 ? 'right' : 'left'}:50%"></i></span>`;
  };
const barraWDL = (L, t) => wdl(L, 0, t);
const wdl = (L, mini, titulo) => {
  const n = [2, 1, 0].map(r => L.filter(g => g.res === r).length),
    t = L.length || 1;
  return `<div class="wdl ${mini ? 'mini' : ''}" ${tipWDL(titulo || plural(L.length, 'partida', 'partidas'), L)} role="img" aria-label="${n[0]} ganadas, ${n[1]} tablas, ${n[2]} perdidas">${n.map((x, i) => (x ? `<span style="width:${(x / t) * 100}%;background:var(--${['gan', 'emp', 'per'][i]})" class="${i === 2 ? 'p' : ''}">${!mini && x / t > 0.07 ? x : ''}</span>` : '')).join('')}</div>`;
};
function resumen(L, el) {
  const r = L.filter(g => g.r && g.rated).sort((a, b) => a.t - b.t),
    c = consejos(L),
    lg = calcLogros(L),
    es = [
      ['largo', 'Tus partidas duran', x => num(x.tu.m) + ' jugadas'],
      ['capt', 'Capturás en', x => val(METRICAS.capt, x.tu.m) + ' de tus jugadas'],
      ['jaque', 'Das jaque en', x => val(METRICAS.jaque, x.tu.m)],
    ];
  const en = [1, 2, 0].map(k => L.filter(g => g.en[g.yo] === k)),
    da = L.filter(g => g.qt >= 0 && g.qt < 40),
    pc = (a, b) => Math.round((a.length / b.length) * 100) + ' %',
    pt = l => (l.length ? Math.round(l.reduce((s, g) => s + g.res * 50, 0) / l.length) + ' %' : '—');
  el.innerHTML = !L.length
    ? '<p>No hay partidas con esos filtros.</p>'
    : `<div class="g12"><section class="c8"><h2>${
        r.length > 1
          ? ((v, a, b) =>
              v.indexOf(a) < v.lastIndexOf(b)
                ? `Tu <em>rating</em>: mínimo ${a}, máximo ${b}`
                : `Tu <em>rating</em>: actual ${v.at(-1)}, máximo ${b}`)(
              r.map(g => g.r),
              Math.min(...r.map(g => g.r)),
              Math.max(...r.map(g => g.r)),
            )
          : 'Rating'
      }</h2><svg id="rat" class="cg" height="270" width="100%" role="img" aria-label="Evolución del rating"></svg><p class="mut ch" style="margin-top:6px">Las estrellas indican logros. Seleccioná una para abrir la partida.</p></section>
 <section class="c4"><h2>Resultados</h2><div style="display:grid;gap:14px">${[
   ['Total', L],
   ['Blancas', L.filter(g => !g.yo)],
   ['Negras', L.filter(g => g.yo)],
   ['Contra más fuertes', L.filter(g => g.o - g.r >= 50 && g.r)],
   ['Contra más débiles', L.filter(g => g.o && g.r - g.o >= 50)],
 ]
   .filter(x => x[1].length)
   .map(
     ([n, l]) =>
       `<div><div class="fila" style="justify-content:space-between"><span>${n} <span class="mut">${l.length}</span></span><b>${pt(l)}</b></div>${wdl(l, 0, n)}</div>`,
   )
   .join('')}</div></section>
 <section class="c7"><h2>Vos y tus rivales</h2><div class="dum" style="min-height:30px;border:0;color:var(--mut);font-size:14px"><span></span><span>Se comparan las mismas partidas</span><span style="text-align:right">Vos</span><span style="text-align:right">Ellos</span><span></span></div>${AREAS.map(a => dum(a, L)).join('')}<p class="mut ch" style="margin-top:12px">«Mejor» y «peor» aparecen solo cuando la diferencia es difícil de explicar por azar.</p></section>
 <section class="c5"><h2>Consejos</h2>${
   c
     .slice(0, 4)
     .map(x => `<div class="cons"><h3>${x.h}</h3><p>${x.p}</p><button class="lk" data-k="preg" data-v="${X(x.v)}">${x.b}</button></div>`)
     .join('') || '<p class="mut">No hay diferencias claras con esta cantidad de partidas.</p>'
 }</section>
 <section class="c6"><h2>Cómo jugás</h2><table><tbody>${[
   ...es
     .map(([m, n, f]) => {
       const x = uno(L, m);
       return x ? [n, f(x), x.ri ? 'rivales ' + val(METRICAS[m], x.ri.m) : ''] : null;
     })
     .filter(Boolean),
   ['Enrocás corto', pc(en[0], L), pt(en[0]) + ' de los puntos'],
   ['Enrocás largo', pc(en[1], L), pt(en[1]) + ' de los puntos'],
   ['No enrocás', pc(en[2], L), pt(en[2]) + ' de los puntos'],
   ['Cambiás damas antes de la 20', pc(da, L), pt(da) + ' de los puntos'],
 ]
   .map(f => `<tr><td>${f[0]}</td><td><b>${f[1]}</b></td><td class="mut">${f[2]}</td></tr>`)
   .join('')}</tbody></table></section>
 <section class="c6"><div class="fila" style="justify-content:space-between"><h2>Logros</h2><a class="lk" href="#est-logros">Ver todos</a></div>${lg.slice(0, 4).map(logroH).join('')}</section></div>`;
  if (r.length > 1) camino($('#rat'), r);
}
const PREG = [
  ['Errores según el tiempo de reflexión', 'grave|pensar|'],
  ['Errores según la pieza', 'grave|pieza|'],
  ['Precisión con ventaja', 'grave|situ|'],
  ['Rendimiento por apertura', 'puntos|aper|'],
  ['Rendimiento según el enroque', 'puntos|enroque|'],
  ['Rendimiento según el cambio de damas', 'puntos|damas|'],
  ['Precisión con poco reloj', 'grave|apuro|'],
  ['Rendimiento por hora', 'puntos|hora|'],
  ['Evolución en el tiempo', 'acc|fecha|'],
  ['Antes y después del entrenamiento', 'grave|etapa|'],
];
function explorador(L, el) {
  const M = METRICAS[S.met];
  if (M.g && DIMS[S.dim].j) S.dim = 'color';
  const ds = Object.entries(DIMS).filter(([, d]) => !M.g || d.g),
    R = medir(L, S.met, S.dim, S.f),
    mx = Math.max(1e-9, ...R.flatMap(x => [x.tu.m, x.ri ? x.ri.m : 0])),
    mn = S.met === 'acc' ? 60 : S.met === 'rival' && R.length ? Math.min(...R.map(x => x.tu.m)) * 0.9 : 0,
    w = v => Math.max(0, ((v - mn) / (mx - mn)) * 100);
  const opsF = ['fase', 'pieza', 'color', 'result', 'fuerza', 'situ', 'pensar'].filter(k => k !== S.dim && (!M.g || DIMS[k].g)),
    de = desv(R.filter(x => x.tu.n >= 30).map(x => x.tu.m)),
    b = S.barra != null && R.find(x => String(x.k) === S.barra);
  el.innerHTML = `<div class="exp" style="${tema(S.met)}"><aside><label for="met">Qué medir${sel(
    'met',
    S.met,
    Object.entries(METRICAS).map(([k, m]) => [k, m.n]),
  )}</label><label for="dim">Según${sel(
    'dim',
    S.dim,
    ds.map(([k, d]) => [k, d.n]),
  )}</label>${opsF.map(k => `<label for="f-${k}">${DIMS[k].n}<select id="f-${k}" data-k="filtro" data-f="${k}"><option value="">Cualquiera</option>${DIMS[k].e.map((e, i) => `<option value="${i}" ${String(S.f[k]) === String(i) ? 'selected' : ''}>${e}</option>`).join('')}</select></label>`).join('')}${Object.keys(S.f).length ? '<button class="lk" data-k="limpiar">Quitar filtros</button>' : ''}</aside>
 <div><h2>${M.n} según ${DIMS[S.dim].n.toLowerCase()}</h2><p class="mut" style="margin:6px 0 16px">${M.q}</p><div class="bar cab"><span></span><span class="fila" style="gap:18px"><span><i style="display:inline-block;width:12px;height:10px;background:var(--t);margin-right:6px"></i>Vos</span>${M.solo ? '' : '<span><i style="display:inline-block;width:12px;height:6px;background:var(--riv);margin:0 6px 2px 0"></i>Tus rivales</span>'}${mn ? `<span>Las barras empiezan en ${num(mn)}</span>` : S.met === 'puntos' ? '<span>La línea del medio es el 50 %</span>' : ''}</span><span>Vos</span><span>${M.solo ? '' : 'Rivales'}</span><span>${M.j ? 'Jugadas' : 'Partidas'}</span></div>
 ${R.map(x => `<button class="bar ${x.tu.n < 30 ? 'poco' : ''}" data-k="barra" data-v="${X(x.k)}" aria-pressed="${String(x.k) === S.barra}" ${tipMedida(x.n, S.met, x, 'Seleccioná para ver las partidas.')}><span>${X(x.n)}</span>${S.met === 'puntos' ? medio(x.tu.m, de) : `<span class="p"><i style="width:${w(x.tu.m)}%"></i>${x.ri ? `<i class="o" style="width:${w(x.ri.m)}%"></i>` : ''}</span>`}<b>${val(M, x.tu.m)}</b><span class="mut">${x.ri ? val(M, x.ri.m) : ''}</span><span class="mut">${x.tu.n}</span></button>`).join('') || '<p>No hay jugadas con esos filtros.</p>'}
 ${R.some(x => x.tu.n < 30) ? '<p class="mut ch" style="margin-top:10px">Las filas atenuadas tienen menos de 30 datos.</p>' : ''}
 <div id="ejs" style="margin-top:24px">${
   b
     ? `<h3 style="margin-bottom:10px">Partidas: ${X(b.n)}</h3><div class="lst">${[...b.gs]
         .slice(0, 8)
         .map(i => filaP(G[i], 1))
         .join('')}</div>`
     : ''
 }</div>
 <div class="sec" style="margin-top:28px"><h3 style="margin-bottom:8px">Consultas sugeridas</h3><div class="herr">${PREG.map(([n, v]) => `<button data-k="preg" data-v="${X(v)}"><b>${n}</b></button>`).join('')}</div></div></div></div>`;
}
ACC.met = v => {
  S.met = v;
  S.barra = null;
  if (METRICAS[v].g) S.f = Object.fromEntries(Object.entries(S.f).filter(([k]) => DIMS[k].g));
  estadisticas();
};
ACC.dim = v => {
  S.dim = v;
  delete S.f[v];
  S.barra = null;
  estadisticas();
};
ACC.filtro = (v, b) => {
  if (v === '') delete S.f[b.dataset.f];
  else S.f[b.dataset.f] = v;
  S.barra = null;
  estadisticas();
};
ACC.limpiar = () => {
  S.f = {};
  estadisticas();
};
ACC.barra = v => {
  S.barra = S.barra === v ? null : v;
  estadisticas();
};
function aperturas(L, el) {
  const m = new Map();
  L.forEach(g => {
    if (g.fam !== 'Sin nombre') (m.get(g.fam) || m.set(g.fam, []).get(g.fam)).push(g);
  });
  const F = [...m].sort((a, b) => b[1].length - a[1].length);
  if (!F.length) return (el.innerHTML = '<p>No hay partidas con esos filtros.</p>');
  if (!m.has(S.ap)) S.ap = F[0][0];
  const X1 = m.get(S.ap),
    v = new Map();
  X1.forEach(g => {
    const n = g.ap.includes(':') ? g.ap.split(':').slice(1).join(':').trim() : 'Línea principal';
    const N = n[0].toUpperCase() + n.slice(1);
    (v.get(N) || v.set(N, []).get(N)).push(g);
  });
  const pt = l => Math.round(l.reduce((s, g) => s + g.res * 50, 0) / l.length),
    me = (l, f) => {
      const a = l.map(f).filter(x => x != null && x >= 0);
      return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
    },
    e10 = g => (g.ev && g.n >= 20 ? gan((g.yo ? -1 : 1) * cp(g, 20)) : null);
  // línea más jugada: en cada paso, la jugada más frecuente entre esas partidas
  let Q = X1,
    ln = [];
  for (let k = 0; k < 12 && Q.length >= Math.max(2, X1.length * 0.12); k++) {
    const c = {};
    Q.forEach(g => {
      if (g.n > k) {
        const u = jug(g, k);
        c[u] = (c[u] || 0) + 1;
      }
    });
    const u = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
    if (!u) break;
    ln.push(u);
    Q = Q.filter(g => jug(g, k) === u);
  }
  const s = sanes(INI, ln),
    f = s.at(-1);
  el.innerHTML = `<div class="g12">${arbolH()}<section class="c7"><table><thead><tr><th>Apertura</th><th>Partidas</th><th>Puntos</th><th>Resultados</th><th>Precisión en la apertura</th><th>Chances en la 10</th></tr></thead><tbody>${F.slice(
    0,
    16,
  )
    .map(([n, l]) => {
      const a = uno(l, 'acc', { fase: 0 })?.tu.m,
        b = me(l, e10);
      return `<tr data-a data-k="apert" data-v="${X(n)}" tabindex="0" ${tipWDL(n, l)} class="${n === S.ap ? 'on' : ''}"><td>${X(n)}</td><td>${l.length}</td><td class="${l.length < 20 ? 'mut' : ''}"><b>${pt(l)} %</b></td><td>${wdl(l, 1)}</td><td>${a == null ? '—' : num(a) + ' %'}</td><td>${b == null ? '—' : num(b) + ' %'}</td></tr>`;
    })
    .join('')}</tbody></table></section>
 <section class="c5"><h2>${X(S.ap)}</h2><div style="display:grid;grid-template-columns:minmax(0,250px) minmax(0,1fr);gap:22px"><div><div id="tab"></div></div><div><p class="mut">Tu línea más jugada</p><p style="margin:4px 0 16px">${s.map((x, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + x.san).join(' ')}</p>${wdl(X1, 0, S.ap)}<p class="mut" style="margin-top:14px">${X1.filter(g => !g.yo).length} con blancas, ${X1.filter(g => g.yo).length} con negras</p></div></div>
 <table style="margin-top:22px"><thead><tr><th>Variante</th><th>Partidas</th><th>Puntos</th></tr></thead><tbody>${[...v]
   .sort((a, b) => b[1].length - a[1].length)
   .slice(0, 6)
   .map(([n, l]) => `<tr ${tipWDL(n, l)}><td>${X(n)}</td><td>${l.length}</td><td>${pt(l)} %</td></tr>`)
   .join(
     '',
   )}</tbody></table><div class="fila" style="margin-top:14px"><button class="b2" data-k="verAp">Ver estas partidas</button><a class="lk" href="#aperturas">Practicar aperturas</a></div></section></div>`;
  T = new Tablero($('#tab'), () => {});
  T.ver({ fen: f ? f.fen : INI, gira: X1.filter(g => g.yo).length > X1.length / 2, ult: f ? f.u : '' });
  arbol(L);
}
ACC.apert = v => {
  S.ap = v;
  estadisticas();
};
ACC.verAp = () => {
  S.pq = S.ap;
  S.ptipo = S.pool;
  S.pres = '';
  S.pn = 40;
  ir('partidas');
};
function errores(L, el) {
  const graves = [],
    por = {};
  let n = 0;
  for (const g of L)
    if (g.ev) {
      n++;
      for (let k = g.yo; k < g.n; k += 2)
        if (drop(g, k) >= 15) {
          graves.push([g, k]);
          const s = cas(C[7][g.a + k]);
          por[s] = (por[s] || 0) + 1;
        }
    }
  const M = causas(graves),
    mx = M[0]?.[1] || 1,
    ff = S.mot != null ? graves.filter(([g, k]) => (texto(g, k) || [])[1] === S.mot) : S.cas ? graves.filter(([g, k]) => cas(C[7][g.a + k]) === S.cas) : graves,
    con = M.reduce((a, m) => a + m[1], 0);
  const mit = L.filter(g => g.ev),
    h = mit.length >> 1,
    ta = l => {
      const o = {};
      for (const g of l)
        for (let k = g.yo; k < g.n; k += 2)
          if (drop(g, k) >= 15) {
            const t = texto(g, k);
            if (t) o[t[1]] = (o[t[1]] || 0) + 1;
          }
      return o;
    },
    nu = ta(mit.slice(0, h)),
    vi = ta(mit.slice(h)),
    d10 = (o, m, q) => num(((o[m] || 0) / q) * 10, 1);
  el.innerHTML = `<div class="g12"><section class="c5"><h2>Ubicación de los errores graves</h2><div id="tab"></div><p class="mut" style="margin-top:12px">El número indica cuántos errores graves terminaron en esa casilla. Seleccioná una para ver los casos.</p></section>
 <section class="c7"><h2>Causas</h2><div class="bar cab" style="grid-template-columns:250px minmax(0,1fr) 62px 62px 56px"><span style="grid-column:span 2">Causa comprobada en el tablero: ${con} de ${graves.length}</span><span>1.ª mitad</span><span>2.ª mitad</span><span>Casos</span></div>${M.map(([m, c]) => `<button class="bar" style="grid-template-columns:250px minmax(0,1fr) 62px 62px 56px" data-k="causaE" data-v="${m}" aria-pressed="${m === S.mot}" ${tip(MOTIVO[m], ['Errores graves', c, 'mal'], ['Primera mitad', d10(vi, m, mit.length - h) + ' cada 10 partidas'], ['Segunda mitad', d10(nu, m, h) + ' cada 10 partidas'], REGLA[m])}><span>${MOTIVO[m]}</span><span class="p"><i style="width:${(c / mx) * 100}%;background:var(--mal)"></i></span><span class="mut">${d10(vi, m, mit.length - h)}</span><b>${d10(nu, m, h)}</b><span class="mut">${c}</span></button>`).join('')}<p class="mut ch" style="margin:12px 0 22px">Las mitades son errores cada 10 partidas, en la primera y la segunda parte del período elegido.</p>
 ${S.mot != null ? `<p style="margin-bottom:16px">${REGLA[S.mot]}</p><div class="fila" style="margin-bottom:18px"><a class="bt" href="${practicar(S.mot)}">Practicar esta causa</a>${puzzlesDe(S.mot) ? `<a class="lk" href="${puzzlesDe(S.mot)}">Puzzles de este tema</a>` : ''}</div>` : ''}<h3 style="margin-bottom:8px">${S.mot != null ? 'Últimos casos' : S.cas ? 'Casos en ' + S.cas : 'Los más recientes'}</h3><div class="lst">${ff
   .slice(0, 6)
   .map(([g, k]) => {
     const t = texto(g, k);
     return `<a class="r" href="${partidaURL(g, k)}" ${tipJugada(g, k)} style="grid-template-columns:96px minmax(0,1fr) 96px;padding-block:8px"><b>${(k >> 1) + 1}${k % 2 ? '…' : '.'} ${X(sanes(fenEn(g, k), [jug(g, k)])[0]?.san)}</b><span>${t ? X(t[2]) : 'Sin causa clara.'}</span><span class="mut ch" style="text-align:right">${fecha(g.t)}</span></a>`;
   })
   .join('')}</div></section></div>`;
  T = new Tablero($('#tab'), () => {});
  T.ver({ fen: VACIO, gira: S.color === '1', calor: por, tips: tipCasillas(graves) });
  $('#tab').classList.add('calor');
  $('#tab').onclick = e => {
    const s = T.en(e);
    if (por[s]) {
      S.cas = s;
      S.mot = null;
      estadisticas();
    }
  };
  $('#tab').style.cursor = 'pointer';
}
// Lo que se ve al pasar por una casilla del mapa: qué piezas y por qué.
function tipCasillas(graves) {
  const q = {};
  for (const [g, k] of graves) (q[cas(C[7][g.a + k])] ||= []).push([g, k]);
  return Object.fromEntries(
    Object.entries(q).map(([s, l]) => {
      const pz = {},
        mt = causas(l)[0];
      for (const [g, k] of l) {
        const n = DIMS.pieza.e[DIMS.pieza.j(g.a + k)];
        pz[n] = (pz[n] || 0) + 1;
      }
      const [p, n] = Object.entries(pz).sort((a, b) => b[1] - a[1])[0];
      return [s, [s, `Errores graves\t${l.length}\tmal`, `Pieza más frecuente\t${p} (${n})`, mt && `Causa más frecuente\t${MOTIVO[mt[0]]} (${mt[1]})`].filter(Boolean).join('\n')];
    }),
  );
}
const tipJugada = (g, k) => {
  const p = g.a + k,
    sg = C[2][p];
  return tip(
    `Jugada ${(k >> 1) + 1} contra ${g.opp}`,
    ['Chances', `${C[6][p]} % → ${Math.max(0, C[6][p] - C[1][p])} %`, 'mal'],
    ['Evaluación', `${evs(cp(g, k))} → ${evs(cp(g, k + 1))}`],
    sg !== 255 && ['Pensaste', sg + ' s', 'tpo'],
    ['Fase', DIMS.fase.e[DIMS.fase.j(p)]],
  );
};
ACC.causaE = v => {
  S.mot = S.mot === +v ? null : +v;
  S.cas = null;
  estadisticas();
};
function mini(L, met, dim, t) {
  const M = METRICAS[met],
    R = medir(L, met, dim),
    mx = Math.max(1e-9, ...R.filter(x => x.tu.n >= 30).flatMap(x => [x.tu.m, x.ri ? x.ri.m : 0])),
    de = desv(R.filter(x => x.tu.n >= 30).map(x => x.tu.m));
  return `<section class="c6" style="${tema(met)}"><h2>${t}</h2>${R.map(x => `<div class="bar ${x.tu.n < 30 ? 'poco' : ''}" style="grid-template-columns:140px minmax(0,1fr) 64px 64px;min-height:40px" ${tipMedida(x.n, met, x)}><span>${x.n}</span>${met === 'puntos' ? medio(x.tu.m, de) : `<span class="p"><i style="width:${Math.min(100, (x.tu.m / mx) * 100)}%"></i>${x.ri ? `<i class="o" style="width:${Math.min(100, (x.ri.m / mx) * 100)}%"></i>` : ''}</span>`}<b>${val(M, x.tu.m)}</b><span class="mut">${x.ri ? val(M, x.ri.m) : x.tu.n}</span></div>`).join('') || '<p class="mut">Sin datos de reloj en estas partidas.</p>'}<button class="lk" data-k="preg" data-v="${met}|${dim}|">Abrir en el explorador</button></section>`;
}
function tiempo(L, el) {
  const s = uno(L, 'seg'),
    t = L.filter(g => g.fin === 2),
    p = t.filter(g => g.res === 0).length;
  el.innerHTML = `<p style="font:500 25px/1.25 News;max-width:900px;margin-bottom:30px">${s ? `Pensás ${val(METRICAS.seg, s.tu.m)} por jugada y tus rivales ${val(METRICAS.seg, s.ri.m)}. ` : ''}Perdiste ${p} ${p === 1 ? 'partida' : 'partidas'} por tiempo y ganaste ${t.filter(g => g.res === 2).length}.</p><div class="g12"><section class="c5">${dial(L)}</section><section class="c7" style="align-self:center">${(f => `<h2>El ${f[2]} % de tus partidas empieza entre las ${f[0]} y las ${f[1]} h</h2>`)(franja(L))}<p class="mut">Cada barra representa una hora del día y su longitud, la cantidad de partidas. Seleccionala para ver los puntos obtenidos.</p></section>${mini(L, 'grave', 'pensar', 'Errores graves según cuánto pensaste')}${mini(L, 'grave', 'apuro', 'Errores graves según el reloj que te queda')}${mini(L, 'seg', 'fase', 'Cuánto pensás en cada fase')}${mini(L, 'puntos', 'hora', 'Puntos según la hora')}</div><p class="mut ch" style="margin-top:22px">La barra fina son tus rivales. En los puntos, la línea del medio es el 50 %. Las posiciones difíciles también llevan más tiempo, así que pensar no es la causa del error.</p>`;
}
