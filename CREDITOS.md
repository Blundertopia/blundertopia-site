# Componentes de terceros

Revisado el 23/12/2026. Los textos completos están en `app/licencias/` y la app los muestra en `/creditos/` (`app/creditos/index.html`): si cambia algo acá, cambialo también ahí. No es asesoramiento legal.

| Qué | Dónde está | Licencia | Qué pide |
|---|---|---|---|
| Maia-3 5M (CSSLab, Universidad de Toronto) y su calibración (chessoracle-maia) | `app/tools/warmup/maia3/` | AGPL-3.0 | Ofrecer el código fuente a quien use la app, también por internet |
| Precisión y medidas del Tutor, reescritas a partir del código de Lichess (lila) | `app/local/accuracy.js`, `app/local/epocas.js` | AGPL-3.0 | Lo mismo |
| Etiquetador de temas de Lichess (lichess-puzzler) | `dev/temas/lichess-tagger/` (no lo carga la app) | AGPL-3.0 | Lo mismo, si se distribuye |
| Stockfish 19 lite y Stockfish.js 10 (Nathan Rugg y el equipo de Stockfish) | `app/shared/sf19/`, `app/shared/sf.js` | GPL-3.0 | Licencia, créditos y acceso a su código fuente |
| Piezas Merida, de Armando Hernandez Marroquin | `app/local/pieces.css` y copias dentro de las herramientas | GPL-2.0 o posterior, según la lista de Lichess | Crédito y licencia |
| Maia-2 (CSSLab), exportado por maia2-js | `app/shared/maia/` | MIT | Conservar el aviso |
| onnxruntime-web 1.31.1 (Microsoft) | `app/shared/maia/` | MIT | Conservar el aviso |
| maia3-js 0.2.0 (Cem Unuvar), exportación de Maia-3 | `app/tools/warmup/maia3/maia3_5m.onnx` | Código MIT, pesos AGPL-3.0 | Ver Maia-3 |
| scalachess y scalalib (Thibault Duplessis), división por fases | `app/local/accuracy.js` | MIT | Conservar el aviso |
| chess.js (Jeff Hlywa) | `app/shared/chess.js` y copias dentro de las herramientas | BSD-2-Clause | Conservar el aviso |
| Libro del examen de aperturas (eco.json, Ömür Yanıkoğlu) | `app/secciones/libro.json.gz` | MIT | Conservar el aviso |
| Nombres de aperturas de Lichess (chess-openings) | `app/local/aperturas.json`, `dev/archivo/eco/`, `app/tools/vision/open.json` | CC0 | Nada; se da crédito igual |
| Puzzles de Lichess | `app/tools/puzzles/puzzles.json`, y las posiciones de `app/inicio/`, `app/tools/vision/` y `app/tools/defend/` | CC0 | Nada; se da crédito igual |
| acorn 8 (Marijn Haverbeke y otros) | `dev/idiomas/acorn.cjs` (no lo carga la app) | MIT | Conservar el aviso (`dev/idiomas/acorn-LICENSE.txt`) |
| Letras IBM Plex, Archivo, Newsreader y DM Sans | `app/fonts/`, `app/local/fonts/` | OFL-1.1 | Incluir la licencia; no venderlas sueltas |

Ícono y dibujo de Maia (`app/local/icon.png`, `app/favicon.ico`, `app/local/maia.svg`): dibujos originales de Blundertopia.

Los sonidos se generan en el navegador (`app/sound.js`) y no copian los de otros sitios.

## Licencia de la app

AGPL-3.0 o posterior (`LICENSE`). La piden Maia-3 y las medidas basadas en Lichess.

## Pendiente

- Poner la dirección del código en `journeySitio.codigo` (`app/local/directory.js`) antes de abrir la app a otras personas.
