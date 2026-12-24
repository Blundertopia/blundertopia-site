# Blundertopia

**[blundertopia.com](https://blundertopia.com/en/)** · free chess training built from your own mistakes, in English and Spanish.

[![Blundertopia's home page: a famous mistake by Carlsen to solve on the board](dev/imagenes/portada-en.png)](https://blundertopia.com/en/)

## What it does

- **Play Maia**, an engine trained to play like a human. It adapts to your level.
- **Import your games** from Lichess and Chess.com and analyze them with Stockfish.
- **Fix your moves**: the positions where you went wrong become exercises.
- **Practice** tactics, endgames, openings, board vision and defending worse positions.
- **See your stats** and track your progress.

There are no ads and no account is required. The engines run in your browser, and your games, analyses and progress stay there. Signing in with Google is optional and syncs your devices.

## Run it locally

You need Node 22 or later.

    npm install
    npx wrangler dev

Then open http://localhost:8787.

## Code

| Folder | Contents |
| --- | --- |
| `app/` | The web app, in Spanish. This is the source to edit. |
| `app-en/` | The English version. Generated, not edited by hand. |
| `dev/` | Tools, tests and a local server. |
| `dev/sitio/` | The build and the Cloudflare Worker that serves the site. |

The developer documentation is in Spanish: [LEEME.md](LEEME.md) covers testing, publishing and accounts, and [dev/README.md](dev/README.md) covers the tools and translations.

## Problems and ideas

Use the Report button in the app or [open an issue](https://github.com/Blundertopia/blundertopia-site/issues), in English or Spanish.

## License

[AGPL-3.0](LICENSE) or later. Blundertopia uses Maia, Stockfish, Lichess puzzles and other open source work, listed in [CREDITOS.md](CREDITOS.md). It is not affiliated with Lichess or Chess.com.
