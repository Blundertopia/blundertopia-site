// Partidas inventadas para las pruebas del sitio: jugadas legales al azar (siempre las mismas), con relojes, colores, ritmos y finales variados.
const { Chess } = require('../../app/shared/chess.js');
const dos = n => String(n).padStart(2, '0');
function azar(s) {
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const APERTURAS = ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'e4 c5 Nf3 d6 d4 cxd4', 'd4 d5 c4 e6 Nc3 Nf6', 'e4 e6 d4 d5 Nc3 Bb4', 'd4 Nf6 c4 g6 Nc3 Bg7', 'e4 c6 d4 d5 e5 Bf5'];
const RITMOS = ['600+0', '180+2', '60+0', '900+10', '300+3'];
const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9 };
function partida(yo, i, sitio = 'Lichess') {
  const r = azar(i * 7919 + 17), c = new Chess(), blancas = i % 2 === 0, tc = RITMOS[i % RITMOS.length], [base, inc] = tc.split('+').map(Number);
  for (const m of APERTURAS[i % APERTURAS.length].split(' ')) c.move(m);
  const largo = 24 + Math.floor(r() * 70);
  while (!c.game_over() && c.history().length < largo) {
    const L = c.moves({ verbose: true });
    // Casi siempre captura lo que más vale; así las partidas llegan a finales y tienen errores de verdad.
    const cap = L.filter(m => m.captured).sort((a, b) => VALOR[b.captured] - VALOR[a.captured]);
    c.move(cap.length && r() < 0.5 ? cap[0] : L[Math.floor(r() * L.length)]);
  }
  const gana = c.in_checkmate() ? (c.turn() === 'w' ? '0-1' : '1-0') : c.in_draw() ? '1/2-1/2' : ['1-0', '0-1', '1-0', '1/2-1/2', '0-1'][i % 5];
  const reloj = [base, base];
  const jugadas = c.history().map((m, k) => {
    reloj[k % 2] = Math.max(1, reloj[k % 2] + inc - Math.floor(r() * (base / 40)));
    const s = reloj[k % 2];
    return `${k % 2 ? '' : k / 2 + 1 + '. '}${m} { [%clk ${Math.floor(s / 3600)}:${dos(Math.floor(s / 60) % 60)}:${dos(s % 60)}] }`;
  }).join(' ');
  const d = new Date(Date.now() - (i * 31 + 5) * 3600e3), cc = sitio !== 'Lichess', id = 'Prb' + String(10000 + i);
  const t = { Event: 'Rated game', Site: cc ? 'Chess.com' : 'https://lichess.org/' + id, White: blancas ? yo : 'Rival_' + (i % 9), Black: blancas ? 'Rival_' + (i % 9) : yo, Result: gana, UTCDate: `${d.getUTCFullYear()}.${dos(d.getUTCMonth() + 1)}.${dos(d.getUTCDate())}`, UTCTime: d.toISOString().slice(11, 19), WhiteElo: 1400 + (i % 13) * 10, BlackElo: 1400 + (i % 7) * 20, Variant: 'Standard', TimeControl: tc, ...(cc ? { Link: 'https://www.chess.com/game/live/' + (1000000 + i) } : {}) };
  return Object.entries(t).map(([k, v]) => `[${k} "${v}"]`).join('\n') + `\n\n${jugadas} ${gana}`;
}
module.exports = { partida, partidas: (yo, n, sitio) => Array.from({ length: n }, (_, i) => partida(yo, i, sitio)) };
if (require.main === module) console.log(partida('Ana_uno', +process.argv[2] || 3));
