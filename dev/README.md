# Carpeta de desarrollo

Nada de esta carpeta hace falta para usar Blundertopia. Es para mantenerlo. Cómo se publica en internet: `../LEEME.md`.

- `../app/` es la app web, la única fuente. Se edita ahí directamente.
- `servidor/` es el código Go de `Blundertopia.exe`. Para compilarlo para Windows:
  `GOOS=windows GOARCH=amd64 go build -ldflags "-s -w -H windowsgui" -o "../../Blundertopia.exe" .`
  (`-H windowsgui` evita la ventana de cmd; el ícono de la bandeja sale de `tray_windows.go` e `icono.ico`.)
- `archivo/` arma lo que usan Partidas, Estadísticas y Aperturas con un archivo grande de partidas (en esta copia va vacío):
  - `USUARIOS=usuario1,usuario2 node dev/archivo/armar.cjs lichess_all.pgn chesscom_all.pgn evals.jsonl` → `../app/secciones/archivo.json.gz` y `jugadas.bin.gz`.
  - `node dev/archivo/libro.cjs` (instrucciones en el archivo) → `../app/secciones/libro.json.gz`, el libro del examen de aperturas.
  - Las partidas contra Maia y las nuevas no van ahí: la página las mide cuando se abre.
- `../app/tools/warmup/maia3/maia3_23m.onnx` es opcional (90 MB, fuera de git): si está, Jugar con Maia usa ese modelo en vez del de 5M.
- `temas/etiquetar.py` pone los temas de Blunder replay (campos ta y tm de `../app/tools/blunder/positions.json`)
  con el etiquetador de puzzles de Lichess (`temas/lichess-tagger/`, AGPL-3.0). Necesita `pip install chess`.
  Se corre después de reconstruir positions.json: `python3 dev/temas/etiquetar.py app/tools/blunder/positions.json`
- `temas/motivos.cjs` pone el motivo de cada error (campo mo) con `../app/local/explain.js`; lo usa la práctica de
  errores repetidos. Se corre después de reconstruir positions.json: `node dev/temas/motivos.cjs`
- `puzzles/filtrar.py` arma `../app/tools/puzzles/puzzles.json` (Puzzles de táctica) desde la base de puzzles
  de Lichess (CC0, https://database.lichess.org/#puzzles, archivo `lichess_db_puzzle.csv.zst`). Necesita
  `pip install zstandard`. Tarda menos de un minuto:
  `python3 dev/puzzles/filtrar.py lichess_db_puzzle.csv.zst app/tools/blunder/positions.json app/tools/puzzles/puzzles.json`
- `puzzles/arranque.py` arma las posiciones de quien todavía no tiene errores propios (Tu jugada, Detectar amenazas, Resistir), con `puzzles.json`.
- `versiones.cjs`: se corre después de tocar cualquier js o css de `../app/`: `node dev/versiones.cjs`.
  Reescribe el `?v=` de cada página con el hash del archivo, para que el navegador no use una versión vieja, y rehace la versión en inglés.
- `nombre.cjs`: cambia el nombre visible de la app en todos lados: `node dev/nombre.cjs "Nuevo nombre"`.
- `pruebas/`: pruebas de Node (ver abajo). `cd dev/servidor && go test ./...` prueba el servidor.

## Los dos idiomas

- `../app/` está en español y es lo único que se edita. `../app-en/` se genera: tiene solo los archivos que cambian en inglés.
- Las traducciones están en `idiomas/en.json`: `textos` vale para todas las páginas, `archivos` para una sola
  (`texto@2` es la segunda vez que aparece) e `igual` lista lo que no cambia. En los textos con datos, `{0}`, `{1}`... marcan dónde va cada dato.
- Al agregar o cambiar un texto: `node dev/idiomas/armar.cjs --faltan` muestra lo que no tiene traducción, se suma a `en.json`
  y después se corre `node dev/versiones.cjs`. `--sobran` muestra traducciones que ya no se usan. `pruebas/syntax.test.cjs` avisa si falta algo.
  Las palabras sueltas sin tilde no se detectan solas: conviene mirar la página en inglés.
- `node dev/idiomas/aperturas.cjs` traduce los nombres de aperturas. Solo hace falta si cambian los de `../app/`.
- En un script, el idioma actual es `ChessJourney.idioma` (`es` o `en`).

## Qué no va en git

`data/` (tu progreso, tus partidas, tu configuración) y `respaldos/` quedan fuera del control de
versiones (ver `.gitignore`).

## Comandos útiles de git

    git status              qué cambió desde la última versión guardada
    git log --oneline       historial
    git diff                ver los cambios
    git restore <archivo>   descartar cambios de un archivo

## Módulos compartidos (`../app/local/`)

- `viaje.js`: el paso entre Inicio, Secciones y Perfil. El tablero y las piezas viajan de una vista a la otra; cada página avisa que ya dibujó con `journeyViaje.llegar()`.
- `guia.js`: la guía de cada página (el «?» de la barra). Los textos y a qué elemento señala cada uno están en `PASOS`.
- `shim.js`: guarda en `/api/db/<herramienta>` el progreso de cada herramienta.
- `navegador.js`: en internet, contesta los pedidos a `/api/` desde el navegador (IndexedDB) en vez de `dev/servidor/`. `cuentas.js`: tus cuentas de Lichess y Chess.com (Inicio la primera vez, después Perfil, en `/profile/`; `/datos/` lleva ahí). Importar en Perfil junta lo del archivo con lo que ya hay. La colección `archivo` guarda datos propios que reemplazan a los `.json` y `.gz` de inicio, secciones y tools solo en ese navegador (o cuenta), como las partidas viejas ya analizadas o los finales y las aperturas de tus partidas (`mios.json` en tools/endgames y tools/openings, vacíos en el repo): `ruta#0`, `ruta#1`… con `{n, de, z}` (gzip en base64).
- `v2.js`, `directory.js`: la barra de arriba, Ajustes y «Todas las herramientas» (K), iguales en todas las páginas.
- `medidas.js`: mide una partida (precisión, errores, tiempos, motivos). `repertorio.js`: tus líneas de apertura.
- `mirepertorio.js`: arma tu repertorio con la jugada que más hacés en cada posición de tus últimas 1.000 partidas online, y la
  cambia solo si cuesta. `notas-aperturas.js`: el porqué de cada jugada. La pantalla es `secciones/miaper.js`; lo que elegís y el
  repaso por posición se guardan en la colección `aperturas` (`elige`, `ramas`, `pos`, `rec`). El propuesto sigue en `repertorio.js`.
- `sync.js`: baja las partidas nuevas de Lichess y Chess.com (colección `inbox`) al abrir Inicio o Partidas.
- `history.js`: junta en una sola lista las partidas de Maia, las bajadas y las analizadas.
- `hoy.js`: «Ideas para hoy, si querés» del Inicio.
- `nivel.js`: nivel automático de Maia. Empieza según tu rating de Lichess o Chess.com, si hay 10 partidas o más de un ritmo; si no, en 1360. Después sigue tus resultados. No es un rating de Lichess.
- `explain.js` y `tutor.js`: explicación de cada error. `accuracy.js`: precisión con la fórmula de Lichess.
- `openings-es.js`: nombres de aperturas en español. `aperturas.js` y `aperturas.json`: qué apertura se jugó, según el
  catálogo de Lichess (CC0, en `../dev/archivo/eco/`). Se rearma con `node dev/archivo/nombres.cjs`.
- `tokens.css`: la paleta «Oro y humo» y los colores del tablero. Un color por tema en toda la app.

## Las páginas nuevas

- `../app/index.html` + `../app/inicio/`: Inicio (Tu jugada, Un poco de todo y el panel de la derecha).
- `../app/portada/`: lo que ve en internet quien todavía no tiene nada guardado, en la misma dirección que Inicio (`/#portada` la muestra siempre). `famosos.js` tiene los errores famosos.
- `../app/guias/`: las guías que se encuentran desde Google. Cada una abre con un error famoso de la portada (`data-k`). Sus direcciones en los dos idiomas, el título y la descripción están en `sitio/buscadores.json`; de ahí salen también `sitemap.xml` y las etiquetas que leen los buscadores. La portada en inglés tiene su dirección, `/en/`. Una guía nueva va en ese archivo y en `GUIAS` de `portada.js`.
- `../app/puzzle/`: un puzzle compartido. `../app/local/compartir.js` es la ventana con el enlace; `enlace.js` lo arma y lo lee.
- `../app/profile/`: Perfil. `perfil.js` arma los números y `copias.js`, exportar, importar y el uso.
- `../app/secciones/`: Jugar, Partidas, Aperturas, Entrenar y Estadísticas en una sola página, por hash (`rutas.js`). Los logros y papelones están en `logros.js`.
- Botón Reportar (`../app/local/v2.js`): guarda en la sección `reportes` de la base. Al resolver uno, anotarlo en `../app/local/arreglados.json` como `{"<t>": "nota corta"}`.
  `datos.js` junta el archivo viejo con las partidas nuevas, `medir.js` mide las que faltan, `progreso.js` lee y guarda
  el repaso de aperturas y los exámenes, y cada sección tiene su archivo.
- `../app/tools/`: cada herramienta. `tools/review/archivo.js` abre en el análisis cualquier partida del archivo
  (`/tools/review/?partida=<id>&jugada=<n>`).
- `ChessJourney.ajustes` (en `shim.js`): tablero, coordenadas, sonido y piezas que se deslizan. Vale en toda la app.

## Puerto

La app usa el 38641 (`servidor/arranque.go`). Si está ocupado por otro programa prueba hasta el 38645, y la próxima
vez vuelve a empezar por el primero. Un segundo doble clic solo abre el navegador. La primera vez abre un momento
el 8765, el puerto anterior, para traer los ajustes que guardaba el navegador; después lo suelta.

## Copias automáticas

El servidor guarda una copia de `data/db.json` por día en `data/copias/` y conserva las últimas 14
(`servidor/copias.go`). Se restauran desde Perfil. Si `db.json` está dañado al abrir, usa la
copia más nueva. Si no lo puede leer, no arranca, para no pisarlo con una base vacía.

## Análisis y práctica local

Partidas guarda los análisis terminados de PGN y Maia en la colección
analysis/games de la base local. Estadísticas combina esos resultados
con las partidas de Maia. Corregir jugadas permite filtrarlos por
«Mis análisis». Descargar el historial en PGN desde Datos no recalcula
el archivo histórico de Estadísticas.

Para verificar los cambios desde la raíz en PowerShell con Node instalado,
ejecutá lo siguiente.

    Get-ChildItem dev/pruebas/*.test.cjs | ForEach-Object {
        node $_.FullName
        if ($LASTEXITCODE -ne 0) { throw $_.Name }
    }

La prueba de respaldo crea una instancia
temporal con datos de prueba y verifica la exportación y la restauración.
La base de uso diario y los respaldos se guardan fuera de Git.
