/* ---------- Entrenar ---------- */
// Qué practica cada motivo: tus propios errores de ese tipo y, si hay, puzzles de Lichess con el mismo tema.
const MOT_ID = journeyMedidas.MOTIVES,
  TEMA_LI = { mate: 'mate', mate_perdido: 'mate', colgada: 'hangingPiece', cambio: 'capturingDefender', doble: 'fork', oportunidad: 'pin', carrera: 'advancedPawn', amenaza: 'defensiveMove' };
const practicar = m => '/tools/blunder/?motivo=' + MOT_ID[m],
  puzzlesDe = m => journeyThemes.link(TEMA_LI[MOT_ID[m]]);
function entrenar() {
  const hay = POOLS().length;
  const L = base(),
    M = causas(gravesDe(L)),
    top = Math.max(1, ...M.map(m => m[1]));
  app.innerHTML = `<div class="pag g12"><section class="c7"><h1 style="margin-bottom:22px">Tu <em>entrenamiento</em></h1><div class="lst">${HERR.map(([k, n, u, q]) => `<a class="r" style="grid-template-columns:22px 240px minmax(0,1fr);min-height:68px" href="${u}">${ic(k)}<b style="font:500 21px News">${n}</b><span class="mut" id="q-${k}">${q}</span></a>`).join('')}</div></section>
 <section class="c5"><h2 style="margin:10px 0 24px">Practicar un tipo de error</h2><div class="lst">${hay ? `<div class="fila mut ch" style="justify-content:space-between;padding:0 8px 8px"><span>Causa</span><span>Errores graves en ${X(S.pool)}</span></div>` : ''}${M.map(([m, n]) => `<div class="r causa" ${tip(MOTIVO[m], ['Errores graves', n, 'mal'], ['De cada 10 partidas', num((n / L.length) * 10, 1)], REGLA[m])}><a href="${practicar(m)}">${MOTIVO[m]}</a><span class="p"><i style="width:${(n / top) * 100}%"></i></span><span class="mut num">${n}</span>${puzzlesDe(m) ? `<a class="lk ch" href="${puzzlesDe(m)}">Puzzles</a>` : '<span></span>'}</div>`).join('') || `<p class="mut">${hay ? 'No hay errores graves en este ritmo.' : 'Los tipos de error se muestran después de analizar tu primera partida.'}</p>`}</div>
 <h2 style="margin:38px 0 8px">Aperturas</h2><p class="mut">Aprender, practicar y rendir examen están en <a class="lk" href="#aperturas">su propia sección</a>.</p></section></div>`;
  repetido();
}
// Error repetido: qué motivo toca hoy, según el calendario de esa herramienta.
async function repetido() {
  try {
    const d = await fetch('/api/db/blunder', { cache: 'no-store' }).then(r => r.json()),
      rep = d['progress/main']?.d?.rep;
    if (!rep) return;
    const L = journeyErrores.pending(rep, {}, Date.now()).map(m => journeyErrores.NAMES[m].toLowerCase()),
      e = $('#q-errores');
    if (e) e.textContent = L.length ? 'Para hoy: ' + L.slice(0, 2).join(' y ') + '.' : 'Sin repasos pendientes. El próximo aún no corresponde.';
  } catch {}
}
