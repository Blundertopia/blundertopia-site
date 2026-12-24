// Gráfico del puntaje de 20 sin errores: un punto por intento (de la misma meta), en orden, y la media de los
// últimos 5 como línea. Lo usan la página de 20 sin errores y Estadísticas.
window.c20Chart = function (svg, runs) {
  const W = svg.clientWidth || 600, H = 170, L = 30, R = 10, T = 10, B = 22;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
  const n = runs.length;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  if (!n) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" fill="#aaaa9e" font-size="13" text-anchor="middle">No hay intentos con puntaje para esta meta.</text>`; return; }
  const x = i => n === 1 ? L + (W - L - R) / 2 : L + i * (W - L - R) / (n - 1), y = v => T + (100 - v) * (H - T - B) / 100;
  let h = '';
  for (const v of [0, 50, 100]) h += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#39413a" stroke-width="1"/><text x="${L - 6}" y="${y(v) + 4}" fill="#aaaa9e" font-size="11" text-anchor="end">${v}</text>`;
  const avg = runs.map((r, i) => { const w = runs.slice(Math.max(0, i - 4), i + 1); return w.reduce((t, x) => t + x.score, 0) / w.length; });
  if (n > 1) h += `<polyline fill="none" stroke="#6eb4a4" stroke-width="2" stroke-linejoin="round" points="${avg.map((v, i) => x(i) + ',' + y(v)).join(' ')}"/>`;
  runs.forEach((r, i) => {
    const d = new Date(r.at).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
    const tip = `${d} · puntaje ${Math.round(r.score)} · techo ${Math.round(r.top)} · precisión ${Math.round(r.acc)} %` + (r.acpl != null ? ` · pérdida ${r.acpl} cp` : '') + (r.errMoves && r.errMoves.length ? ` · errores en ${r.errMoves.join(', ')}` : ' · sin errores');
    // Donde hay fichas (Estadísticas) el detalle va en una; si no, en el título del punto.
    const card = window.ficha ? `data-tip="${esc([d, 'Puntaje\t' + Math.round(r.score) + '\tcal', 'Techo\t' + Math.round(r.top), 'Precisión\t' + Math.round(r.acc) + ' %', r.acpl != null && 'Pérdida media\t' + r.acpl + ' cp', r.errMoves && r.errMoves.length ? 'Errores en\t' + r.errMoves.join(', ') + '\tmal' : 'Sin errores'].filter(Boolean).join('\n'))}"` : '';
    h += `<circle ${card} cx="${x(i)}" cy="${y(r.score)}" r="4" fill="${r.clean ? '#6eb4a4' : '#1d221d'}" stroke="#6eb4a4" stroke-width="1.5">${card ? '' : `<title>${esc(tip)}</title>`}</circle>`;
  });
  h += `<text x="${L}" y="${H - 5}" fill="#aaaa9e" font-size="11">más antiguo</text><text x="${W - R}" y="${H - 5}" fill="#aaaa9e" font-size="11" text-anchor="end">más reciente</text>`;
  svg.innerHTML = h;
};
