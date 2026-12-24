/* ---------- Antes y ahora ---------- */
// Todo se compara dentro del mismo ritmo, y “mejor” o “peor” aparecen solo cuando la diferencia es difícil de explicar por azar.
const VERD = { better: ['bien', 'better'], worse: ['mal', 'worse'], same: ['mut', 'no clear difference'] };
function antes(_, el) {
  const T0 = G.filter(g => g.pool === S.pool && (S.color === '' || g.yo === +S.color)),
    filas = T0.map(g => ({
      p: g.pool,
      d: new Date(g.t).toISOString().slice(0, 10),
      e: nueva(g) ? 'NEW' : 'VIEJA',
      a: g.ev ? g.acc[g.yo] : null,
      g: g.ev ? g.gr : null,
      c: g.ev && g.n >= 40 ? g.lado[g.yo].lim : null,
    })),
    q = journeyEpocas.compare(filas, S.pool),
    f = (m, x) => (x ? num(x.m, m.digits) + (m.unit || '') : '—'),
    dia = d => (d ? d.split('-').reverse().map(Number).slice(0, 2).join('/') : '');
  el.innerHTML = `<div class="g12"><section class="c7"><h2>Progress since you started training</h2>
 <p style="margin-bottom:16px">${
   q.now >= journeyEpocas.MIN
     ? `Your ${q.now} new ${X(S.pool)} games against the ${q.before} from before.`
     : `Not enough data. ${plural(q.missing, 'new analyzed game', 'new analyzed games')} of ${X(S.pool)} to go${q.waiting ? `, and ${q.waiting === 1 ? 'there is one' : 'there are ' + q.waiting} not analyzed` : ''}.`
 }</p>
 <table><thead><tr><th></th><th>Before</th><th>Now</th><th></th></tr></thead><tbody>${q.rows
   .map(m => {
     const v = VERD[m.verdict];
     return `<tr ${tip(m.name, ['Before', `${f(m, m.before)}${m.before ? ` in ${plural(m.before.n, 'game', 'games')}` : ''}`, 'riv'], ['Now', `${f(m, m.now)}${m.now ? ` in ${plural(m.now.n, 'game', 'games')}` : ''}`, 'ac'], m.verdict === 'same' && 'The difference is within random variation.')}><td>${m.name}</td><td>${f(m, m.before)}</td><td><b>${f(m, m.now)}</b></td><td class="${v ? v[0] : 'mut'}">${v ? v[1] : ''}</td></tr>`;
   })
   .join('')}</tbody></table>
 <p class="mut ch" style="margin-top:12px">“Before” is your last ${q.before} analyzed games from before using the app${q.from ? ` (since ${dia(q.from)}/${q.from.slice(0, 4)})` : ''}. “Now” is the ones you've played since.</p></section>
 <section class="c5"><h2>Your latest games</h2>${seg('ult', S.ult || 30, [
   [10, 'Last 10'],
   [30, 'Last 30'],
   [100, 'Last 100'],
 ])}<div id="ult" style="margin-top:14px"></div></section>
 <section class="c12" id="c20stats"><h2 style="margin-bottom:14px">Clean 20</h2><div class="c20body"></div></section></div>`;
  ultimas(T0);
  showC20Stats();
}
const MED_ULT = ['puntos', 'acc', 'grave', 'limpia', 'seg'];
function ultimas(L) {
  const n = +(S.ult || 30),
    a = L.slice(0, n),
    b = L.slice(n, 2 * n);
  $('#ult').innerHTML =
    b.length < 5
      ? '<p class="mut">There are no earlier games to compare.</p>'
      : `<table><thead><tr><th></th><th>${b.length} before</th><th>Last ${a.length}</th><th></th></tr></thead><tbody>${MED_ULT.map(k => {
          const M = METRICAS[k],
            x = uno(a, k),
            y = uno(b, k);
          if (!x || !y) return '';
          const s = z(x.tu, y.tu),
            v = M.mas < 0 || x.tu.n < 10 || y.tu.n < 10 || Math.abs(s) < 2 ? null : s > 0 === M.mas > 0 ? 'better' : 'worse';
          return `<tr ${tipMedida(M.n + ', last ' + a.length, k, x, M.q)}><td>${M.n}</td><td>${val(M, y.tu.m)}</td><td><b>${val(M, x.tu.m)}</b></td><td class="${v ? VERD[v][0] : ''}">${v ? VERD[v][1] : ''}</td></tr>`;
        }).join('')}</tbody></table>`;
}
ACC.ult = v => {
  S.ult = +v;
  estadisticas();
};
