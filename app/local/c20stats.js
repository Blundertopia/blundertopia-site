// Estadísticas · 07 / 20 sin errores: el historial de puntajes guardado por la página (db clean20, runs/<fecha>).
(() => {
  let goal = 20, blind = false, runs = null, picked = false;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const avg = (a, k) => { const v = a.map(x => x[k]).filter(v => v != null); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null; };
  const f0 = v => v == null ? '–' : Math.round(v).toLocaleString('es-AR');
  function render() {
    const host = document.getElementById('c20stats'); if (!host) return;
    if (!runs) { host.querySelector('.c20body').textContent = 'Cargando…'; return; }
    const scored = runs.filter(r => r.score != null);
    if (!scored.length) { host.querySelector('.c20body').innerHTML = '<p class="c20note">La evolución del puntaje se muestra al terminar el primer intento. <a href="/tools/clean20/">Ir a 20 sin errores →</a></p>'; return; }
    const rows = [10, 15, 20].map(g => {
      const L = scored.filter(r => r.goal === g && !!r.blind === blind), last = L.slice(-10), prev = L.slice(-20, -10);
      return `<tr><th>Jugada ${g}</th><td>${L.length}</td><td><b>${f0(avg(last, 'score'))}</b></td><td>${f0(avg(prev, 'score'))}</td><td>${L.length ? f0(Math.max(...L.map(r => r.score))) : '–'}</td><td>${avg(last, 'acc') == null ? '–' : f0(avg(last, 'acc')) + ' %'}</td><td>${f0(avg(last, 'acpl'))}</td><td>${L.length ? Math.round(100 * L.filter(r => r.clean).length / L.length) + ' %' : '–'}</td></tr>`;
    }).join('');
    host.querySelector('.c20body').innerHTML = `<div class="c20seg"><span>Meta</span>${[10, 15, 20].map(g => `<button data-g="${g}" aria-pressed="${g === goal}">${g}</button>`).join('')}<span style="margin-left:18px">Modo</span><button data-b="0" aria-pressed="${!blind}">Guiado</button><button data-b="1" aria-pressed="${blind}">Blind</button></div>
      <svg id="c20chart" role="img" aria-label="Puntaje por intento" style="width:100%;display:block;margin:12px 0"></svg>
      <table class="c20tab"><thead><tr><th>Meta</th><th>Intentos</th><th>Puntaje · últimos 10</th><th>10 anteriores</th><th>Mejor</th><th>Precisión · últimos 10</th><th>Pérdida media (cp)</th><th>Sin errores</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="c20note">Puntaje = techo × precisión. El techo baja con cada error, más cuanto más temprano; la precisión es el promedio por jugada con la fórmula de Lichess. Solo se comparan intentos de la misma meta y el mismo modo. Los intentos anteriores a este puntaje no aparecen. <a href="/tools/clean20/">Ir a 20 sin errores →</a></p>`;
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
