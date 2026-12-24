// Estadísticas · 07 / 20 sin errores: el historial de puntajes guardado por la página (db clean20, runs/<fecha>).
(() => {
  let goal = 20, blind = false, runs = null, picked = false;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const avg = (a, k) => { const v = a.map(x => x[k]).filter(v => v != null); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null; };
  const f0 = v => v == null ? '–' : Math.round(v).toLocaleString('en-GB');
  function render() {
    const host = document.getElementById('c20stats'); if (!host) return;
    if (!runs) { host.querySelector('.c20body').textContent = 'Loading…'; return; }
    const scored = runs.filter(r => r.score != null);
    if (!scored.length) { host.querySelector('.c20body').innerHTML = '<p class="c20note">Your score history is shown after your first attempt. <a href="/tools/clean20/">Go to Clean 20 →</a></p>'; return; }
    const rows = [10, 15, 20].map(g => {
      const L = scored.filter(r => r.goal === g && !!r.blind === blind), last = L.slice(-10), prev = L.slice(-20, -10);
      return `<tr><th>Move ${g}</th><td>${L.length}</td><td><b>${f0(avg(last, 'score'))}</b></td><td>${f0(avg(prev, 'score'))}</td><td>${L.length ? f0(Math.max(...L.map(r => r.score))) : '–'}</td><td>${avg(last, 'acc') == null ? '–' : f0(avg(last, 'acc')) + '%'}</td><td>${f0(avg(last, 'acpl'))}</td><td>${L.length ? Math.round(100 * L.filter(r => r.clean).length / L.length) + '%' : '–'}</td></tr>`;
    }).join('');
    host.querySelector('.c20body').innerHTML = `<div class="c20seg"><span>Goal</span>${[10, 15, 20].map(g => `<button data-g="${g}" aria-pressed="${g === goal}">${g}</button>`).join('')}<span style="margin-left:18px">Mode</span><button data-b="0" aria-pressed="${!blind}">Guided</button><button data-b="1" aria-pressed="${blind}">Blind</button></div>
      <svg id="c20chart" role="img" aria-label="Score per attempt" style="width:100%;display:block;margin:12px 0"></svg>
      <table class="c20tab"><thead><tr><th>Goal</th><th>Attempts</th><th>Score · last 10</th><th>10 before</th><th>Best</th><th>Accuracy · last 10</th><th>Average loss (cp)</th><th>No mistakes</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="c20note">Score = ceiling × accuracy. The ceiling drops with each mistake, more the earlier it is; accuracy is the per-move average with Lichess's formula. Only attempts with the same goal and mode are compared. Attempts from before this score don't appear. <a href="/tools/clean20/">Go to Clean 20 →</a></p>`;
    c20Chart(document.getElementById('c20chart'), scored.filter(r => r.goal === goal && !!r.blind === blind));
  }
  window.showC20Stats = async function () {
    const host = document.getElementById('c20stats'); if (!host) return;
    render();
    try {
      const db = await (await fetch('/api/db/clean20', { cache: 'no-store' })).json();
      runs = Object.entries(db).filter(([k]) => k.startsWith('runs/')).map(([, v]) => v.d || v).filter(r => r && r.at).sort((a, b) => a.at - b.at);
    } catch { runs = []; }
    const lastRun = runs.filter(r => r.score != null).pop(); if (lastRun && !picked) { goal = lastRun.goal; blind = !!lastRun.blind; }
    render();
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('#c20stats .c20seg button'); if (!b) return;
    picked = true;
    if (b.dataset.g) goal = +b.dataset.g; else blind = b.dataset.b === '1';
    render();
  });
})();
