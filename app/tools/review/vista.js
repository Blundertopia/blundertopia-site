// Dibuja la partida abierta: gráfico de chances con el tiempo de cada jugada, comparación con el rival y ficha al pasar el mouse.
// Solo recibe datos ya calculados (g = partida, st = study(g)); no guarda estado.
window.reviewView = (() => {
  const H = 112, BARS = 44, LABEL = 20;
  const DOT = { blun: 'var(--mal)', mist: 'var(--err)', inacc: 'var(--med)' };
  const hasTimes = st => st.mv.some(m => m.spent != null);

  // Chances de ganar (0 a 100) desde tu lado en cada posición.
  const chances = (g, WP) => g.pos.map(p => { const w = WP(p.e ?? 0); return g.me === 'w' ? w : 100 - w; });

  function geometry(svg, g) {
    const W = svg.clientWidth || 600, n = g.pos.length - 1;
    return { W, n, x: i => i / n * W, at: clientX => {
      const box = svg.getBoundingClientRect();
      return Math.max(0, Math.min(n, Math.round((clientX - box.left) / box.width * n)));
    } };
  }

  function phases(g, fens) {
    const d = window.LichessAccuracy.divide(fens), n = g.s.length;
    return [['Apertura', 0, d.middle ?? d.end ?? n], ['Medio juego', d.middle, d.end ?? n], ['Final', d.end, n]]
      .filter(([, from, to]) => from != null && to > from);
  }

  // marks: jugadas para marcar con su ícono (la clase elegida en la tabla). Si no hay, se marcan tus errores.
  function chart(svg, { g, st, ply, hover, fens, WP, marks, icon }) {
    const { W, n, x } = geometry(svg, g);
    if (!n) return;
    const times = hasTimes(st), top = H + LABEL + 8, total = times ? top + BARS + 2 : H + LABEL;
    const y = w => H - w / 100 * H, win = chances(g, WP);
    const line = win.map((w, i) => x(i).toFixed(1) + ' ' + y(w).toFixed(1)).join('L');
    const area = `M0 ${H / 2}L${line}L${W} ${H / 2}Z`;
    let h = `<clipPath id="gUp"><rect width="${W}" height="${H / 2}"/></clipPath><clipPath id="gDown"><rect y="${H / 2}" width="${W}" height="${H / 2}"/></clipPath>
      <path d="${area}" fill="var(--gan)" fill-opacity=".26" clip-path="url(#gUp)"/><path d="${area}" fill="var(--per)" fill-opacity=".5" clip-path="url(#gDown)"/>
      <path d="M0 ${H / 2}H${W}" stroke="var(--mut)" stroke-opacity=".55" stroke-dasharray="3 4"/>`;
    for (const [name, from, to] of phases(g, fens)) {
      if (from) h += `<path d="M${x(from)} 0V${H}" stroke="var(--ln)"/>`;
      if (x(to) - x(from) > 80 && !(times && x(from) > W - 230)) h += `<text x="${x(from) + (from ? 5 : 0)}" y="${H + 16}">${name}</text>`;
    }
    h += `<path d="M${line}" fill="none" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="round"/>`;
    if (times) {
      // Raíz cuadrada: una pensada de dos minutos no aplasta a las de cinco segundos.
      const max = Math.max(...st.mv.map(m => m.spent || 0), 100), w = Math.max(1.5, Math.min(12, W / n * .72));
      h += `<text class="tpo" x="${W}" y="${H + 16}" text-anchor="end">Tiempo por jugada</text><path d="M0 ${top + BARS}H${W}" stroke="var(--ln)"/>`;
      for (const m of st.mv) {
        if (m.spent == null) continue;
        const height = Math.max(1.5, Math.sqrt(m.spent / max) * BARS);
        h += `<rect class="${m.mine ? 'tpo' : 'riv'}${m.i + 1 === hover ? ' on' : ''}" x="${Math.max(0, Math.min(W - w, x(m.i + 1) - w / 2)).toFixed(1)}" y="${(top + BARS - height).toFixed(1)}" width="${w.toFixed(1)}" height="${height.toFixed(1)}"/>`;
      }
    }
    for (const m of st.mv) {
      const cx = x(m.i + 1), cy = y(win[m.i + 1]);
      if (marks) { if (marks(m)) h += `<g transform="translate(${Math.max(0, Math.min(W - 20, cx - 10))} ${Math.max(0, Math.min(H - 20, cy - 10))})">${icon(m.cls, 20)}</g>`; }
      else if (m.mine && DOT[m.kind]) h += `<circle cx="${cx}" cy="${cy}" r="${m.kind === 'inacc' ? 3.5 : 5}" fill="${DOT[m.kind]}" stroke="var(--bg)" stroke-width="1.5"/>`;
    }
    const cursor = (i, color, width) => `<path d="M${x(i)} 0V${H}${times ? `M${x(i)} ${top}V${top + BARS}` : ''}" stroke="${color}" stroke-width="${width}"/><circle cx="${x(i)}" cy="${y(win[i])}" r="4.5" fill="${color}" stroke="var(--bg)" stroke-width="1.5"/>`;
    if (hover != null && hover !== ply) h += cursor(hover, 'var(--mut)', 1);
    h += cursor(ply, 'var(--ac)', 1.6);
    svg.setAttribute('viewBox', `0 0 ${W} ${total}`);
    svg.style.height = total + 'px';
    svg.innerHTML = h;
  }

  // Ubica la ficha sobre el gráfico sin que se salga por los costados.
  function place(tip, svg, g, i) {
    const { x, W } = geometry(svg, g), w = tip.offsetWidth, left = x(i) > W / 2 ? x(i) - w - 16 : x(i) + 16;
    tip.style.left = Math.max(0, Math.min(W - w, left)) + 'px';
    tip.style.top = svg.clientHeight + 6 + 'px';
  }

  const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
  // Tus números al lado de los del rival. jump(lista de medias jugadas) arma el botón que las recorre.
  function compare({ g, st, esc, fmtT, jump }) {
    const rival = esc(g.opp || 'Rival'), side = mine => st.mv.filter(m => m.mine === mine);
    const table = rows => rows.length ? `<div class="cmp"><b>Vos</b><span></span><b>${rival}</b>${rows.map(([name, a, b]) => `<span>${a}</span><span>${name}</span><span>${b}</span>`).join('')}</div>` : '';
    const pct = v => v == null ? '–' : Math.round(v) + ' %', a = st.acc;
    const precision = a && a.me != null ? [['Precisión', `<b>${pct(a.me)}</b>`, `<b>${pct(a.op)}</b>`],
      ...[['Apertura', 'opening'], ['Medio juego', 'middlegame'], ['Final', 'endgame']].filter(([, k]) => a.phases[k] != null || a.rival?.[k] != null).map(([n, k]) => [n, pct(a.phases[k]), pct(a.rival?.[k])])] : [];
    const errors = [['Graves', 'blun'], ['Errores', 'mist'], ['Imprecisiones', 'inacc']]
      .map(([name, kind]) => [name, ...[true, false].map(mine => { const l = side(mine).filter(m => m.kind === kind); return l.length ? jump(l.map(m => m.i), String(l.length), 'k-' + kind) : '0'; })]);
    const time = [];
    if (hasTimes(st)) {
      const T = [true, false].map(mine => side(mine).filter(m => m.spent != null)), of = f => T.map(l => l.length ? f(l) : '–');
      time.push(['Por jugada', ...of(l => fmtT(mean(l.map(m => m.spent))))], ['En total', ...of(l => fmtT(l.reduce((s, m) => s + m.spent, 0)))],
        ['La más larga', ...of(l => { const m = l.reduce((p, q) => q.spent > p.spent ? q : p); return jump([m.i], fmtT(m.spent), 't'); })]);
    }
    // Las partidas viejas contra Maia no guardaron los tiempos: se dice, para que no parezca un error.
    const none = !time.length && /^maia/.test(g.id) ? '<p class="small">Esta partida es anterior a que se guardara el tiempo de cada jugada.</p>' : '';
    return table(precision) + table(errors) + table(time) + none;
  }
  return { chart, compare, geometry, place, hasTimes, chances };
})();
