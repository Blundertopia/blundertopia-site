# Etiqueta los errores de Blunder replay con los temas del etiquetador de puzzles de Lichess.
# Uso: python3 dev/temas/etiquetar.py app/tools/blunder/positions.json
# Reescribe en el mismo archivo:
#   ta: temas de la línea con la que el rival castiga tu jugada (lo que permitiste)
#   tm: temas de la línea que te perdiste (desde la jugada anterior del rival)
# Como en Lichess, la línea se corta donde termina la táctica: en el mate, o en tu jugada a partir de la cual
# la ganancia de material ya no crece. Sin mate ni ganancia de 2 puntos o más no se etiqueta (jugada tranquila).
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lichess-tagger'))
import logging
import chess, chess.pgn
from model import Puzzle
import cook
logging.getLogger('cook').setLevel(logging.WARNING)
logging.disable(logging.INFO)

V = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9, chess.KING: 0}
# Etiquetas de largo, evaluación o tipo de final: no describen la táctica.
SKIP = {'advantage', 'crushing', 'equality', 'short', 'long', 'veryLong', 'oneMove', 'master', 'masterVsMaster',
        'superGM', 'opening', 'middlegame', 'endgame', 'pawnEndgame', 'rookEndgame', 'bishopEndgame', 'knightEndgame',
        'queenEndgame', 'queenRookEndgame'}

def mat(b, col):
    return sum(V[p.piece_type] * (1 if p.color == col else -1) for p in b.piece_map().values())

def san_line(fen, text):
    b, out = chess.Board(fen), []
    for t in text.split():
        if t[0].isdigit():
            continue
        try:
            m = b.parse_san(t)
        except ValueError:
            break
        out.append(m.uci()); b.push(m)
    return out

def tactic(fen, first, rest, maxply=12):
    """fen antes de la jugada `first` del que pierde; rest: la línea del que resuelve. Devuelve la línea cortada o None."""
    b = chess.Board(fen)
    line = [first] + rest[:maxply]
    try:
        b.push_uci(first)
    except ValueError:
        return None
    solver = b.turn
    m0 = mat(b, solver)
    gains = []  # (índice en line de la jugada del que resuelve, ganancia tras la respuesta)
    for i, u in enumerate(line[1:], 1):
        try:
            b.push_uci(u)
        except ValueError:
            line = line[:i]; break
        if b.is_checkmate():
            return line[:i + 1] if b.turn != solver else None
        if b.turn == solver and i >= 2:  # acaba de responder el rival: medir
            gains.append((i - 1, mat(b, solver) - m0))
    if b.turn != solver and len(line) % 2 == 0:  # la línea termina en jugada del que resuelve
        gains.append((len(line) - 1, mat(b, solver) - m0))
    if not gains:
        return None
    best = max(g for _, g in gains)
    if best < 2:
        return None
    end = next(i for i, g in gains if g == best)
    return line[:end + 1]

def themes(fen, line, cp):
    g = chess.pgn.Game.from_board(chess.Board(fen)); node = g
    for u in line:
        node = node.add_main_variation(chess.Move.from_uci(u))
    try:
        tags = cook.cook(Puzzle('x', g, cp))
    except Exception:
        return []
    return [t for t in tags if t not in SKIP]

def main(path):
    P = json.load(open(path))
    stats = {'ta': 0, 'tm': 0}
    for p in P:
        side = chess.WHITE if p['side'] == 'white' else chess.BLACK
        # Lo que permitiste: tu jugada y el castigo del rival. Solo si el castigo gana material o da mate (k == 'allowed').
        ta = []
        if p['k'] == 'allowed':
            allowed = san_line(p['fen'], p.get('rf', ''))
            t = allowed and tactic(p['fen'], allowed[0], allowed[1:])
            ta = (t and themes(p['fen'], t, -p['ea'])) or (['mate'] if p['ea'] <= -9000 else ['winsMaterial'])
        # Lo que te perdiste: la jugada anterior del rival y tu mejor línea (k == 'missed').
        tm = []
        if p['k'] == 'missed':
            best = san_line(p['fen'], p.get('bl', ''))
            t = best and p.get('pf') and p.get('lm') and tactic(p['pf'], p['lm'], best)
            tm = (t and themes(p['pf'], t, p['eb'])) or (['mate'] if p['eb'] >= 9000 else ['winsMaterial'])
        p['ta'], p['tm'] = ta, tm
        stats['ta'] += bool(ta); stats['tm'] += bool(tm)
    with open(path, 'w') as f:
        json.dump(P, f, ensure_ascii=False, separators=(',', ':'))
    print(len(P), 'posiciones;', stats['ta'], 'con temas permitidos,', stats['tm'], 'con temas perdidos', file=sys.stderr)

if __name__ == '__main__':
    main(sys.argv[1])
