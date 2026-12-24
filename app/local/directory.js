// Nombre y enlaces públicos de la app. El nombre se cambia con: node dev/nombre.cjs "Nuevo nombre"
// codigo: dirección del código fuente. La pide la licencia AGPL.
window.journeySitio = { nombre: 'Blundertopia', codigo: 'https://github.com/Blundertopia/blundertopia-site' };

// Todas las herramientas, por grupo: [nombre, dirección, para qué sirve, ícono].
window.journeyTools = [
  ['Jugar', [
    ['Jugar con Maia', '/tools/warmup/', 'Partida contra un rival de tu nivel', 'M4 20h16M6 17h12M7 14c1-3 7-3 6-7l-6 4-3-2 5-6 1-2 2 2c6 0 7 6 6 11H7Z M10 5h.2'],
    ['20 sin errores', '/tools/clean20/', 'Partida con corrección de errores', 'M4 20h16M7 17V9L5 7V3h3v3h3V3h2v3h3V3h3v4l-2 2v8H7Zm0-7h10'],
    ['Resistir', '/tools/defend/', 'Defensa de posiciones difíciles', 'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5ZM12 6v12M8 10h8'],
    ['Pausa mental', '/tools/tilt-guard/', 'Control previo a la partida', 'M3 9h10a3 3 0 1 0-3-3m-8 7h17a2.5 2.5 0 1 0-2.5-2.5M5 17h7a2.5 2.5 0 1 1-2.5 2.5'],
  ]],
  ['Aperturas', [
    ['Tus aperturas', '/secciones/#aperturas', 'Aprendizaje, práctica y examen', 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6Zm0 0v14M5 9h4m-4 4h3'],
    ['Partida desde tu repertorio', '/tools/openings/#sim', 'Contra Stockfish, hasta la jugada 20', 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6Zm0 0v14M5 9h4m-4 4h3'],
  ]],
  ['Entrenar', [
    ['Corregir jugadas', '/tools/blunder/', 'Posiciones de tus errores', 'M4 10a8 8 0 1 1 2 8M4 4v6h6m2-3v5l3 2'],
    ['Error repetido', '/tools/blunder/?modo=repetidos', 'Repaso espaciado de errores frecuentes', 'M17 3l4 4-4 4M3 11V9a2 2 0 0 1 2-2h16M7 21l-4-4 4-4M21 13v2a2 2 0 0 1-2 2H3'],
    ['Puzzles de táctica', '/tools/puzzles/', 'Combinaciones de Lichess por tema', 'M4 4h7v4a2 2 0 1 0 4 0V4h5v7h-4a2 2 0 1 0 0 4h4v5h-7v-4a2 2 0 1 0-4 0v4H4Z'],
    ['Detectar amenazas', '/tools/vision/', 'Ejercicios de visión del tablero', 'M2 12Q12-3 22 12 12 27 2 12ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0'],
    ['Mis finales', '/tools/endgames/', 'Finales de tus partidas', 'M12 2v7m-3-4h6M7 17 4 12C2 7 8 6 12 10c4-4 10-3 8 2l-3 5M7 17h10l1 4H6Z'],
    ['Práctica mixta', '/#sesion', 'Quince posiciones mezcladas', 'M3 7h4l10 10h4m-3-3 3 3-3 3M3 17h4l3-3m4-4 3-3h4m-3-3 3 3-3 3'],
  ]],
  ['Mirar', [
    ['Partidas', '/secciones/#partidas', 'Lista de partidas y análisis', 'M3 4h10M3 9h6m-6 5h3m-3 5h4m12-6a5 5 0 1 1-10 0 5 5 0 1 1 10 0Zm-1.5 3.5 4 4'],
    ['Tus errores explicados', '/tools/review/#log', 'Notas de cada análisis', 'M3 4h10M3 9h6m-6 5h3m-3 5h4m12-6a5 5 0 1 1-10 0 5 5 0 1 1 10 0Zm-1.5 3.5 4 4'],
    ['Estadísticas', '/secciones/#est-resumen', 'Rendimiento y evolución', 'M3 3v17h18M6 14l5-5 4 3 6-8m-5 0h5v5'],
    ['Perfil', '/profile/', 'Cuentas, datos y copias', 'M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0ZM4 6c0 4 16 4 16 0M4 12c0 4 16 4 16 0'],
  ]],
];
