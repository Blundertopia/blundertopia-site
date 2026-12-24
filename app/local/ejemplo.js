// El ejemplo que se muestra a quien todavía no tiene partidas: en la portada, en Estadísticas y en Partidas.
// Son datos fijos y aparte: nunca se mezclan con los de la persona.
window.journeyEjemplo = (() => {
  const coma = n => String(n).replace('.', ','),
    barra = (nombre, ancho, valor, color, mitad = '') => `<div class="ebar ${mitad}"><span>${nombre}</span><div><i style="width:${ancho}%;background:var(--${color})"></i></div><b class="num">${valor}</b></div>`,
    GRAVES = [['1-10', 6.1], ['11-20', 10.9], ['21-30', 8.8], ['31-40', 6.5], ['41-50', 6.8]],
    PUNTOS = [['Italiana, blancas', 65], ['Siciliana, blancas', 61], ['Española, blancas', 54], ['Italiana, negras', 42], ['Española, negras', 37]],
    MEJORA = [3.04, 2.7, 2.76, 2.5, 2.16, 2.22, 2.48, 2.06, 2.38, 1.88, 2.16, 2.12, 1.77]; // errores graves por partida, cada 50 partidas
  function mejora(c) {
    const w = c.clientWidth,
      h = c.clientHeight,
      X = i => 6 + (i / 12) * (w - 12),
      Y = v => h - 34 - (v / 3.3) * (h - 60),
      P = MEJORA.map((v, i) => X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('L');
    c.innerHTML = `<svg viewBox="0 0 ${w} ${h}"><path d="M0 ${Y(0)}H${w}" stroke="var(--ln)"/><path d="M${P}V${Y(0)}H6Z" fill="var(--mal)" opacity=".13"/><path d="M${P}" fill="none" stroke="var(--mal)" stroke-width="3" stroke-linejoin="round"/><circle cx="${X(12)}" cy="${Y(1.77)}" r="6" fill="var(--mal)"/><g class="cifra"><text x="0" y="${Y(3.04) - 14}">${coma('3.0')}</text><text x="${w}" y="${Y(1.77) - 34}" text-anchor="end">${coma(1.8)}</text></g><text x="0" y="${h - 8}">Primeras 50 partidas</text><text x="${w}" y="${h - 8}" text-anchor="end">Últimas 35</text></svg>`;
  }
  // Deep Fritz contra Kramnik (portada/famosos.js): título, texto, posición (-1: la que convenía), jugada y tablero.
  const ERROR = '5N1k/6p1/7p/4P3/pp2Q3/4q3/1P4PP/2b4K w - - 1 35';
  const PASOS = [
    ['Qué ocurrió', '<b>34…Qe3</b> ofrece cambiar damas, pero deja dar mate. La partida estaba igualada.', 68, 'a7e3', ERROR],
    ['Por qué', 'El caballo de f8 cuida h7. La dama entra ahí y el rey no puede capturarla.', 69, 'e4h7', '5N1k/6pQ/7p/4P3/pp6/4q3/1P4PP/2b4K b - - 2 35'],
    ['Qué convenía', '<b>34…Kg8</b>. Si la dama entra en h7, el rey captura el caballo. Seguía igualada.', -1, 'h8g8', '5Nk1/q5p1/7p/4P3/pp2Q3/8/1P4PP/2b4K w - - 1 35'],
    ['La regla', 'Antes de ofrecer un cambio, mirá todos los jaques del rival.', 68, 'e4h7', ERROR],
  ];
  // En Estadísticas y Partidas (secciones/), debajo de «No hay partidas registradas».
  const estadisticas = () => `<section class="ej"><h2>Ejemplo de estadísticas</h2><p class="mut">Ejemplo: 635 partidas rápidas de Lichess, de 2021 a 2025. No son tus partidas.</p><div class="g12"><div class="c6"><h3>Errores graves cada 100 jugadas</h3>${GRAVES.map(([n, v]) => barra(n, (v / 10.9) * 100, coma(v), v > 10 ? 'mal' : 'per')).join('')}<p class="mut ch">Por número de jugada</p></div><div class="c6"><h3>Puntos por apertura</h3>${PUNTOS.map(([n, v]) => barra(n, v, `${v} %`, v >= 50 ? 'ac' : 'per', 'mitad')).join('')}<p class="mut ch">La línea marca el 50 %</p></div><div class="c12"><h3>Errores graves por partida</h3><div class="mejora"></div></div></div></section>`;
  const partida = () => `<section class="ej"><h2>Ejemplo de análisis</h2><p class="mut">Ejemplo: Deep Fritz contra Kramnik, Bonn, 2006. No es una partida tuya.</p><div class="ejt"><div><div id="tab"></div></div><div><div class="seg">${PASOS.map((x, i) => `<button data-k="ejPaso" data-v="${i}">${x[0]}</button>`).join('')}</div><p id="ejIdea" role="status"></p></div></div></section>`;
  return { estadisticas, partida, GRAVES, PUNTOS, PASOS, barra, coma, mejora };
})();
