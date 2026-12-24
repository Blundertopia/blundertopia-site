/* ---------- Tres gráficos propios: camino, árbol y reloj ---------- */
const ESTRELLA = 'M0-9Q0 0 7 0 0 0 0 9 0 0-7 0 0 0 0-9Z';
// El rating como camino. Cada cuenta es un tramo aparte, porque los ratings de dos cuentas no se comparan.
// Las estrellas son marcas tuyas y abren su partida; en el resto, el mouse muestra la partida más cercana.
function camino(s, r) {
  const W = s.clientWidth,
    H = +s.getAttribute('height'),
    v = r.map(g => g.r),
    lo = Math.floor((Math.min(...v) - 20) / 100) * 100,
    hi = Math.ceil((Math.max(...v) + 20) / 100) * 100,
    x = i => 44 + (i / (v.length - 1)) * (W - 54),
    y = q => H - 24 - ((q - lo) / (hi - lo)) * (H - 36),
    ps = (hi - lo) / 100 > 4 ? 200 : 100;
  let t = '',
    u = null,
    ux = -99;
  for (let q = lo; q <= hi; q += ps) t += `<path d="M44 ${y(q)}H${W}" stroke="var(--ln)"/><text x="0" y="${y(q) + 4}">${q}</text>`;
  r.forEach((g, i) => {
    const a = LOC(g.t).getFullYear();
    if (a !== u) {
      if (x(i) < W - 40 && x(i) - ux > 44 && (ux = x(i))) t += `<text x="${x(i)}" y="${H - 4}">${a}</text>`;
      u = a;
    }
  });
  let d = '';
  r.forEach((g, i) => {
    const corte = !i || r[i - 1].cta !== g.cta;
    d += (corte ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(v[i]).toFixed(1);
    if (corte && i) t += `<path d="M${x(i)} 0V${H - 24}" stroke="var(--mut)" stroke-dasharray="3 4"/><text x="${Math.min(W - 90, x(i) + 6)}" y="12">Cuenta nueva</text>`;
  });
  const mx = v.indexOf(Math.max(...v)),
    marcas = calcLogros(r)
      .filter(l => l.g && r.includes(l.g))
      .map(l => [r.indexOf(l.g), l]);
  s.innerHTML =
    t +
    `<path d="${d}" fill="none" stroke="var(--ac)" stroke-width="2" stroke-linejoin="round"/><circle cx="${x(mx)}" cy="${y(v[mx])}" r="4" fill="var(--ac)"/><text x="${Math.min(W - 34, x(mx) + 8)}" y="${y(v[mx]) - 6}" style="fill:var(--ink)">${v[mx]}</text><g class="mira" style="display:none"><path d="M0 0V${H - 24}" stroke="var(--mut)"/><circle r="5" fill="var(--bg)" stroke="var(--ac)" stroke-width="2"/></g>` +
    marcas
      .sort((a, b) => a[0] - b[0])
      .map(
        ([i, l]) =>
          `<g class="hito" transform="translate(${x(i).toFixed(1)} ${y(v[i]).toFixed(1)})" data-k="abrirP" data-v="${l.g.i}" ${tip(l.h, plano(l.p), ['Rating', l.g.r, 'ac'])}><circle r="14" fill="transparent"/><path d="${ESTRELLA}"/></g>`,
      )
      .join('');
  const mira = s.querySelector('.mira');
  s.onpointermove = e => {
    const i = Math.max(0, Math.min(r.length - 1, Math.round(((e.clientX - s.getBoundingClientRect().left - 44) / (W - 54)) * (r.length - 1)))),
      g = r[i],
      dif = i && r[i - 1].cta === g.cta ? g.r - r[i - 1].r : 0;
    mira.style.display = '';
    mira.children[0].setAttribute('transform', `translate(${x(i)} 0)`);
    mira.children[1].setAttribute('transform', `translate(${x(i)} ${y(g.r)})`);
    s.dataset.tip = [fecha(g.t), `Rating\t${g.r}${dif ? ` (${dif > 0 ? '+' : '−'}${Math.abs(dif)})` : ''}\tac`, `${RT[g.res]}\tcontra ${g.opp} (${g.o})\t${['per', 'emp', 'gan'][g.res]}`, g.ev ? `Precisión\t${g.acc[g.yo]} %\tcal` : ''].filter(Boolean).join('\n');
  };
  s.onpointerleave = () => {
    mira.style.display = 'none';
    delete s.dataset.tip;
  };
}
// Los textos de los logros vienen con HTML; en la ficha van sin él.
const plano = h => {
  const d = document.createElement('div');
  d.innerHTML = h;
  return d.textContent;
};
// Árbol de aperturas: cada columna es media jugada y el alto son tus partidas. Tocar una jugada entra en esa rama.
const SANC = new Map();
function sanDe(p) {
  if (!SANC.has(p)) {
    const u = p.split(' '),
      z = sanes(INI, u);
    SANC.set(p, z.at(-1) || { san: '?', fen: INI });
  }
  return SANC.get(p);
}
function arbol(L) {
  const yo = S.color === '' ? S.arl : +S.color,
    Q = L.filter(g => g.yo === yo),
    raiz = S.arb || [],
    s = $('#arb');
  if (!s) return;
  const en = Q.filter(g => raiz.every((u, i) => jug(g, i) === u)),
    W = s.clientWidth,
    H = 360,
    n = 6,
    cw = W / n;
  let h = '';
  const rec = (gs, p, c, y, alto) => {
    if (c >= n) return;
    const m = new Map();
    for (const g of gs) {
      if (g.n <= p.length) continue;
      const u = jug(g, p.length);
      (m.get(u) || m.set(u, []).get(u)).push(g);
    }
    let yy = y;
    for (const [u, l] of [...m].sort((a, b) => b[1].length - a[1].length)) {
      const a = (alto * l.length) / gs.length;
      if (a < 3) break;
      const q = [...p, u],
        z = sanDe(q.join(' ')),
        pt = puntosDe(l),
        mia = (q.length - 1) % 2 === yo,
        f = l.length < 10 ? 16 : Math.max(18, Math.min(92, 18 + (pt - 35) * 2.4));
      h += `<g data-k="rama" data-v="${q.join(' ')}" ${tipWDL(q.map((_, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + sanDe(q.slice(0, i + 1).join(' ')).san).join(' '), l)}><rect x="${(c * cw + 1).toFixed(1)}" y="${(yy + 1).toFixed(1)}" width="${(cw - 2).toFixed(1)}" height="${Math.max(1, a - 2).toFixed(1)}" fill="color-mix(in srgb,var(--ape) ${f.toFixed(0)}%,var(--pan))"/>${a > 17 ? `<text x="${c * cw + 10}" y="${(yy + Math.min(a / 2 + 5, 24)).toFixed(1)}" class="${f > 55 ? 'osc' : ''} ${mia ? 'mia' : ''}">${X(z.san)}</text>${a > 17 && cw > 90 ? `<text x="${(c + 1) * cw - 10}" y="${(yy + Math.min(a / 2 + 5, 24)).toFixed(1)}" text-anchor="end" class="${f > 55 ? 'osc' : ''}">${l.length}</text>` : ''}` : ''}</g>`;
      rec(l, q, c + 1, yy, a);
      yy += a;
    }
  };
  rec(en, raiz, 0, 0, H);
  s.innerHTML = h;
  const r = raiz.length ? sanDe(raiz.join(' ')) : { fen: INI };
  $('#arbm').innerHTML = raiz.length
    ? `<button class="lk" data-k="rama" data-v="${raiz.slice(0, -1).join(' ')}">← Volver una jugada</button><span>${raiz.map((_, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + X(sanDe(raiz.slice(0, i + 1).join(' ')).san)).join(' ')}</span>`
    : '<span class="mut">Seleccioná una jugada para abrir esa rama.</span>';
  $('#arbn').innerHTML = en.length ? `<b>${en.length}</b> partidas, <b>${puntosDe(en)} %</b> de los puntos` : 'No hay partidas en esta posición.';
  TA = new Tablero($('#taba'), () => {});
  TA.ver({ fen: r.fen, gira: !!yo, ult: raiz.at(-1) || '' });
}
let TA = null;
ACC.rama = v => {
  S.arb = v ? v.split(' ') : [];
  arbol(base());
};
ACC.arl = v => {
  S.arl = +v;
  S.arb = [];
  estadisticas();
};
const arbolH = () =>
  `<section class="c8"><div class="fila" style="justify-content:space-between;margin-bottom:12px"><h2>Tu árbol de aperturas</h2>${
    S.color === ''
      ? seg('arl', S.arl, [
          [0, 'Con blancas'],
          [1, 'Con negras'],
        ])
      : ''
  }</div><svg id="arb" width="100%" height="360"></svg><div class="fila mut ch" style="justify-content:space-between;margin-top:8px"><span>Más alto, más partidas.</span><span class="fila" style="gap:8px">Menos puntos <i class="rampa"></i> Más puntos</span></div></section><section class="c4"><div id="taba"></div><p style="margin-top:12px" id="arbn"></p><div class="fila" id="arbm" style="margin-top:4px;min-height:40px"></div></section>`;
// Reloj de 24 horas: a qué hora jugás.
function dial(L) {
  const h = Array.from({ length: 24 }, () => []);
  L.forEach(g => h[new Date(g.t).getHours()].push(g));
  const mx = Math.max(1, ...h.map(x => x.length)),
    P = (r, a) => [(150 + r * Math.sin(a)).toFixed(1), (150 - r * Math.cos(a)).toFixed(1)].join(' '),
    A1 = i => (i / 24) * 2 * Math.PI;
  return `<svg viewBox="0 0 300 300" class="cg dial" role="img" aria-label="Partidas por hora del día"><circle cx="150" cy="150" r="118" fill="none" stroke="var(--ln)"/><circle cx="150" cy="150" r="46" fill="none" stroke="var(--ln)"/>${h
    .map((x, i) => {
      const r = 48 + (68 * x.length) / mx,
        a = A1(i + 0.06),
        b = A1(i + 0.94);
      return `<g ${x.length ? tipWDL(`${i} a ${(i + 1) % 24} h · ${plural(x.length, 'partida', 'partidas')}`, x) : tip(`${i} a ${(i + 1) % 24} h`, 'Sin partidas')}><path d="M${P(48, a)}L${P(118, a)}A118 118 0 0 1 ${P(118, b)}L${P(48, b)}A48 48 0 0 0 ${P(48, a)}Z" fill="transparent"/>${x.length ? `<path class="h" d="M${P(48, a)}L${P(r, a)}A${r} ${r} 0 0 1 ${P(r, b)}L${P(48, b)}A48 48 0 0 0 ${P(48, a)}Z"/>` : ''}</g>`;
    })
    .join('')}${[0, 6, 12, 18]
    .map(i => {
      const [x, y] = P(134, A1(i)).split(' ');
      return `<text x="${x}" y="${+y + 5}" text-anchor="middle">${i} h</text>`;
    })
    .join('')}<path d="M150 124v26l17 11" fill="none" stroke="var(--ac)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function franja(L) {
  const h = Array(24).fill(0);
  L.forEach(g => h[new Date(g.t).getHours()]++);
  let b = 0,
    k = 0;
  for (let i = 0; i < 24; i++) {
    const s = [0, 1, 2, 3, 4, 5].reduce((a, j) => a + h[(i + j) % 24], 0);
    if (s > b) {
      b = s;
      k = i;
    }
  }
  return [k, (k + 6) % 24, Math.round((b / (L.length || 1)) * 100)];
}

