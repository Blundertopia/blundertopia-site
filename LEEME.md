# Blundertopia

Entrenador de ajedrez que aprende de tus errores: juega contra Maia, analiza tus partidas de Lichess y Chess.com y arma ejercicios con lo que te cuesta. En español e inglés.

Todo corre en tu navegador, y ahí quedan las partidas, los análisis y el progreso. Quien quiera puede entrar con Google para sincronizar sus dispositivos.

Licencia: AGPL-3.0 o posterior (`LICENSE`). Componentes de terceros: `CREDITOS.md` y `app/licencias/`.

## Carpetas

- `app/`: la app web, en español. Es lo único que se edita.
- `app-en/`: los archivos que cambian en inglés. Se generan, no se editan.
- `dev/`: herramientas, pruebas y un servidor local (ver `dev/README.md`).
- `dev/sitio/`: lo que hace falta para publicarla en internet.

## Probarla en tu compu

    npm install
    npx wrangler dev

y abrir http://localhost:8787. Hace falta Node 22 o más nuevo.

## Probar todo

    npm test               # todo, unos 10 minutos (necesita Playwright con Chromium)
    npm test -- rapido     # solo las pruebas de Node

- `dev/pruebas/sitio.cjs` abre cada página como visitante nuevo y como alguien con partidas, en español e inglés, en compu y celular, y toca todos los botones.
- `dev/pruebas/flujos.cjs` usa cada herramienta de principio a fin: una partida con Maia, puzzles, finales, análisis, examen, exportar e importar.
- Una herramienta nueva necesita su flujo en `flujos.cjs`; una página nueva, su dirección en `PAGINAS` de `sitio.cjs`.
- GitHub las corre en cada rama que se sube (`.github/workflows/pruebas.yml`): primero las rápidas y después el sitio entero en Chromium, Firefox y el motor de Safari. Si todo pasa, el commit queda marcado «ready-to-deploy».

## Publicarla

`main` es lo que ven las personas en blundertopia.com. Nada llega ahí sin pasar por estos pasos:

1. **Rama.** El cambio se hace en una rama aparte, `feature/<tema>`, nunca en `main`.
2. **Pruebas.** Al subir la rama, GitHub corre todas, repartidas entre varias máquinas a la vez.
3. **Vista previa.** Cloudflare publica la rama en `https://<rama>-blundertopia.<cuenta>.workers.dev` (con guiones en lugar de barras), con cuentas aparte y sin entrar con Google, para mirarla antes.
4. **Publicar.** En GitHub: Actions > Publicar > Run workflow, elegir la rama y confirmar. O a mano, `git push origin mi-rama:main` (es la única forma si el cambio toca `.github/workflows`). GitHub lo rechaza si ese commit no está «ready-to-deploy». Si `main` avanzó mientras tanto, primero `git rebase origin/main` y probar de nuevo.
5. **Revisión en vivo.** Cloudflare publica `main` solo. Después `.github/workflows/en-vivo.yml` espera a que blundertopia.com tenga ese commit y revisa que las páginas abran. También corre una vez por día.

**Si algo sale mal**, primero volver atrás y después arreglar. En Cloudflare: Workers & Pages > blundertopia > Deployments, elegir la versión anterior y Rollback. Vuelve en segundos, sin esperar las pruebas, y no toca los datos guardados. Después, `git revert` del cambio en una rama y publicarla como cualquier otra: si no, la próxima publicación trae el error de nuevo.

A mano, `npx wrangler deploy` arma `sitio/` y lo sube a Cloudflare Workers (`wrangler.jsonc`). El plan gratis alcanza.

- `dev/sitio/armar.cjs` junta `app/` y `app-en/` y agrega `app/local/navegador.js` a cada página. Ese archivo contesta en el navegador lo que en la versión local contesta `dev/servidor/`.
  También achica los js y css y junta en `sitio/juntos/` los que van seguidos en una página, para que cargue más rápido. `app/` se edita como siempre: cada archivo por separado y con sus comentarios.
- `dev/sitio/trabajador.js` corre en Cloudflare: elige el idioma de cada página y pasa lo de `/account/` a `dev/sitio/cuentas.js`.

## Instalarla en el celular

El navegador ofrece agregarla a la pantalla de inicio (`manifest.webmanifest`, que escribe `armar.cjs`; los íconos están en `app/local/iconos/`). Al abrirla desde el ícono se guarda una copia del sitio, unos 4,5 MB, para usarla sin conexión: lo hace `dev/sitio/sw.js`. Maia se guarda la primera vez que se usa. Con conexión todo se pide a internet, así que después de publicar se ve siempre lo último. En una pestaña común no se guarda nada. Prueba: `node dev/pruebas/instalada.cjs`.

## Compartir un puzzle

Cada error propio se puede compartir con un enlace, `/puzzle/<código>`. El código lleva adentro la posición y las jugadas (`app/local/enlace.js`): no se guarda nada en el servidor y no incluye usuarios ni la partida. La página es `app/puzzle/`. El título, el texto y la imagen que muestran los chats los arma `dev/sitio/vista.js` con las piezas y los textos de `vista.bin`, que se rehace con `node dev/sitio/vista.cjs` si cambia el diseño.

## Cuentas

Entrar con Google queda apagado hasta cargar en Cloudflare los secretos `GOOGLE_ID` y `GOOGLE_SECRETO` (en tu compu, en `.dev.vars`, fuera de git). La dirección de vuelta que pide Google es `https://blundertopia.com/account/google`. Cada persona tiene su propio Durable Object con SQLite. Lo que corre en el navegador es `app/local/nube.js` (sincroniza) y `app/local/cuenta.js` (la pantalla). Prueba completa, con un Google de mentira: `node dev/pruebas/cuentas.cjs`.

## Conteo de uso

Cuántos navegadores empiezan a usar el sitio, traen partidas, terminan un ejercicio y vuelven otro día. `app/local/navegador.js` avisa una sola vez por cada cosa, `dev/sitio/cuentas.js` guarda solo el total por día y `dev/sitio/numeros.js` los muestra en `/account/numeros`, con un enlace privado. Si cambia lo que se cuenta, hay que cambiar también Privacidad. Prueba: `dev/pruebas/cuentas.cjs`.

## Problemas e ideas

Con el botón Reportar de la app o en la sección Issues de este repositorio.
