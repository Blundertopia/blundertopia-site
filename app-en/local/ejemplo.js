// El ejemplo que se muestra a quien todavía no tiene partidas: en la portada, en Estadísticas y en Partidas.
// Son datos fijos y aparte: nunca se mezclan con los de la persona.
window.journeyEjemplo = (() => {
  const coma = n => String(n),
    barra = (nombre, ancho, valor, color, mitad = '') => `<div class="ebar ${mitad}"><span>${nombre}</span><div><i style="width:${ancho}%;background:var(--${color})"></i></div><b class="num">${valor}</b></div>`,
    GRAVES = [['1-10', 6.1], ['11-20', 10.9], ['21-30', 8.8], ['31-40', 6.5], ['41-50', 6.8]],
    PUNTOS = [['Italian, White', 65], ['Sicilian, White', 61], ['Ruy Lopez, White', 54], ['Italian, Black', 42], ['Ruy Lopez, Black', 37]],
    MEJORA = [3.04, 2.7, 2.76, 2.5, 2.16, 2.22, 2.48, 2.06, 2.38, 1.88, 2.16, 2.12, 1.77]; // errores graves por partida, cada 50 partidas
  function mejora(c) {
    const w = c.clientWidth,
      h = c.clientHeight,
      X = i => 6 + (i / 12) * (w - 12),
      Y = v => h - 34 - (v / 3.3) * (h - 60),
      P = MEJORA.map((v, i) => X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('L');
    c.innerHTML = `<svg viewBox="0 0 ${w} ${h}"><path d="M0 ${Y(0)}H${w}" stroke="var(--ln)"/><path d="M${P}V${Y(0)}H6Z" fill="var(--mal)" opacity=".13"/><path d="M${P}" fill="none" stroke="var(--mal)" stroke-width="3" stroke-linejoin="round"/><circle cx="${X(12)}" cy="${Y(1.77)}" r="6" fill="var(--mal)"/><g class="cifra"><text x="0" y="${Y(3.04) - 14}">${coma('3.0')}</text><text x="${w}" y="${Y(1.77) - 34}" text-anchor="end">${coma(1.8)}</text></g><text x="0" y="${h - 8}">First 50 games</text><text x="${w}" y="${h - 8}" text-anchor="end">Last 35</text></svg>`;
  }
  // Deep Fritz contra Kramnik (portada/famosos.js): título, texto, posición (-1: la que convenía), jugada y tablero.
  const ERROR = '5N1k/6p1/7p/4P3/pp2Q3/4q3/1P4PP/2b4K w - - 1 35';
  const PASOS = [
    ['What happened', '<b>34…Qe3</b> offers a queen trade but allows mate. The game was level.', 68, 'a7e3', ERROR],
    ['Why', 'The f8 knight covers h7. The queen lands there and the king can’t take it.', 69, 'e4h7', '5N1k/6pQ/7p/4P3/pp6/4q3/1P4PP/2b4K b - - 2 35'],
    ['What was better', '<b>34…Kg8</b>. If the queen goes to h7, the king takes the knight. Still level.', -1, 'h8g8', '5Nk1/q5p1/7p/4P3/pp2Q3/8/1P4PP/2b4K w - - 1 35'],
    ['The rule', 'Before you offer a trade, check every check your opponent has.', 68, 'e4h7', ERROR],
  ];
  // En Estadísticas y Partidas (secciones/), debajo de “No hay partidas registradas”.
  const estadisticas = () => `<section class="ej"><h2>Example statistics</h2><p class="mut">Example: 635 rapid games from Lichess, 2021 to 2025. These are not your games.</p><div class="g12"><div class="c6"><h3>Blunders per 100 moves</h3>${GRAVES.map(([n, v]) => barra(n, (v / 10.9) * 100, coma(v), v > 10 ? 'mal' : 'per')).join('')}<p class="mut ch">By move number</p></div><div class="c6"><h3>Score by opening</h3>${PUNTOS.map(([n, v]) => barra(n, v, `${v}%`, v >= 50 ? 'ac' : 'per', 'mitad')).join('')}<p class="mut ch">The line marks 50%</p></div><div class="c12"><h3>Blunders per game</h3><div class="mejora"></div></div></div></section>`;
  const partida = () => `<section class="ej"><h2>Example analysis</h2><p class="mut">Example: Deep Fritz vs Kramnik, Bonn, 2006. This is not one of your games.</p><div class="ejt"><div><div id="tab"></div></div><div><div class="seg">${PASOS.map((x, i) => `<button data-k="ejPaso" data-v="${i}">${x[0]}</button>`).join('')}</div><p id="ejIdea" role="status"></p></div></div></section>`;
  return { estadisticas, partida, GRAVES, PUNTOS, PASOS, barra, coma, mejora };
})();
