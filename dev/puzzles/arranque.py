# Arma las posiciones con las que empieza alguien que todavía no tiene errores propios, a partir de app/tools/puzzles/puzzles.json
# (base de puzzles de Lichess, CC0): Tu jugada, Un poco de todo, Detectar amenazas y Resistir.
# Uso: python3 dev/puzzles/arranque.py      (necesita `pip install chess` y node; tarda un par de minutos)
import json, os, random, subprocess, collections
from concurrent.futures import ThreadPoolExecutor
import chess
random.seed(20261223)
APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'app')
SF = os.path.join(APP, 'shared', 'sf19', 'stockfish-19-lite-single.js')
N = chess.square_name
V = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9, chess.KING: 100}
FASES = ['opening', 'middlegame', 'endgame']
data = json.load(open(os.path.join(APP, 'tools', 'puzzles', 'puzzles.json')))
T, O = data['themes'], [o.replace('_', ' ') for o in data['openings']]

# ---------- medidas de una posición ----------
def sueltas(b):
    piezas, peones = [], []
    for sq, p in b.piece_map().items():
        if p.piece_type != chess.KING and not b.attackers(p.color, sq):
            (peones if p.piece_type == chess.PAWN else piezas).append(N(sq))
    return sorted(piezas), sorted(peones)

def jaques_capturas(b):
    out = {}
    for m in b.legal_moves:
        if b.is_capture(m) or b.gives_check(m):
            out.setdefault(N(m.from_square) + N(m.to_square), b.san(m))
    return sorted(out.items())

def del_rival(b):
    if b.is_check(): return None
    c = b.copy(stack=False); c.push(chess.Move.null())
    return None if c.is_check() else jaques_capturas(c)

def atacadas(b, color):
    s = set()
    for sq, p in b.piece_map().items():
        if p.color == color: s |= set(b.attacks(sq))
    return s

def cambio_sigue(b, sq):
    caps = [m for m in b.legal_moves if m.to_square == sq and not b.is_en_passant(m) and m.promotion in (None, chess.QUEEN)]
    if not caps: return 0, []
    m = min(caps, key=lambda m: V[b.piece_type_at(m.from_square)])
    v, san = V[b.piece_type_at(sq)], b.san(m)
    b.push(m); g, l = cambio_sigue(b, sq); b.pop()
    return (v - g, [san] + l) if v - g > 0 else (0, [])

def cambio(b, sq):
    mejor, vistos = None, set()
    for m in b.legal_moves:
        t = b.piece_type_at(m.from_square)
        if m.to_square != sq or b.is_en_passant(m) or m.promotion not in (None, chess.QUEEN) or t in vistos: continue
        vistos.add(t)
        v, san = V[b.piece_type_at(sq)], b.san(m)
        b.push(m); g, l = cambio_sigue(b, sq); b.pop()
        if mejor is None or v - g > mejor[0]: mejor = (v - g, [san] + l)
    return mejor

def linea(b, moves):
    b, out = b.copy(stack=False), []
    for u in moves:
        m = chess.Move.from_uci(u); n = b.fullmove_number
        out.append((f'{n}. ' if b.turn else '' if out else f'{n}... ') + b.san(m)); b.push(m)
    return ' '.join(out)

# ---------- motor ----------
def evaluar(fens, nodos=150000):
    """Evaluación en centipeones para el que juega; None si hay mate."""
    def parte(lote):
        p = subprocess.Popen(['node', SF], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        out = []
        for f in lote:
            p.stdin.write(f'ucinewgame\nposition fen {f}\ngo nodes {nodos}\n'); p.stdin.flush()
            cp = None
            for l in p.stdout:
                w = l.split()
                if ' score ' in l and 'bound' not in l:
                    i = w.index('score'); cp = int(w[i + 2]) if w[i + 1] == 'cp' else None
                if l.startswith('bestmove'): break
            out.append(cp)
        p.kill(); return out
    k = 4; r = [None] * len(fens)
    with ThreadPoolExecutor(k) as x:
        for i, vals in enumerate(x.map(parte, [fens[i::k] for i in range(k)])): r[i::k] = vals
    return r

# ---------- los puzzles ----------
Q = []
for pid, fen, moves, rating, themes, op in data['p']:
    t = {T[i] for i in themes}; fase = next((i for i, f in enumerate(FASES) if f in t), None)
    if fase is None: continue
    mv = moves.split(); antes = chess.Board(fen); b = antes.copy(stack=False); b.push(chess.Move.from_uci(mv[0]))
    Q.append(dict(id=pid, antes=antes, b=b, mv=mv, r=rating, t=t, fase=fase, op=O[op] if op >= 0 else ''))
random.shuffle(Q)
url = lambda q: 'https://lichess.org/training/' + q['id']
ply = lambda b: 2 * (b.fullmove_number - 1) + (0 if b.turn else 1)
def guardar(f, o):
    p = os.path.join(APP, f); json.dump(o, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print(f, os.path.getsize(p) // 1024, 'KB')

# Tu jugada y Un poco de todo: 200 por fase. Mismo formato que usa inicio.js, sin jugada propia (null) y con el id en lugar de la fecha.
def buenas(q):
    b, out = q['b'], [q['mv'][1]]
    if 'mateIn1' in q['t']:
        for m in b.legal_moves:
            b.push(m)
            if b.is_checkmate() and m.uci() not in out: out.append(m.uci())
            b.pop()
    return out
rap = [[], [], []]
for q in Q:
    if q['r'] <= 1700 and len(rap[q['fase']]) < 200:
        rap[q['fase']].append([q['b'].fen(), buenas(q), None, q['id'], q['b'].fullmove_number, q['mv'][0], '', q['op'], 0 if q['b'].turn else 1, 0])
usados = {x[3] for l in rap for x in l}
guardar('inicio/posiciones.json', {'rapidas': rap, 'otras': [], 'graves': [[0, 1]] * 3})

# Detectar amenazas
games, pos, ex, blind, opn = [], [], [], [], []
def partida(q):
    games.append(['puzzle', url(q), q['id'], '', 'w' if q['b'].turn else 'b', '', '']); return len(games) - 1
resto = [q for q in Q if q['id'] not in usados]
for q in resto[:1500]:
    g, b, antes = partida(q), q['b'], q['antes']; yo, rival = b.turn, not b.turn
    lp, lw = sueltas(b); a, d = atacadas(antes, rival), atacadas(b, rival)
    na = sorted(N(s) for s, p in b.piece_map().items() if p.color == yo and s in d and s not in a)
    m = chess.Move.from_uci(q['mv'][0])
    pos.append(dict(g=g, p=ply(b), f=b.fen(), pf=antes.fen(), lm=q['mv'][0], ls=antes.san(m), lp=lp, lw=lw, mc=jaques_capturas(b), tc=del_rival(b), na=na))
    cand = []
    for sq, p in b.piece_map().items():
        if p.color == yo or p.piece_type == chess.KING: continue
        x, y = len(b.attackers(yo, sq)), len(b.attackers(rival, sq))
        r = cambio(b, sq) if y and x + y >= 3 else None
        if r: cand.append(dict(g=g, p=ply(b), f=b.fen(), sq=N(sq), v=r[0], line=r[1], na=x, nd=y))
    if cand: ex.append(random.choice(cand))
# A ciegas desde una posición: las jugadas son las del puzzle, así que hay hasta donde llegue la solución.
for q in sorted(resto, key=lambda q: -len(q['mv']))[:700]:
    b = q['antes'].copy(stack=False); f0, p0, ms, cp = b.fen(), ply(b), [], {}
    for i, u in enumerate(q['mv'][:10], 1):
        m = chess.Move.from_uci(u); ms.append(b.san(m)); b.push(m)
        if i % 2 == 0 and not b.is_game_over(): cp[i] = dict(f=b.fen(), lp=sueltas(b)[0], mc=jaques_capturas(b))
    if cp: blind.append(dict(g=partida(q), p=p0, f0=f0, ms=ms, cp=cp))
# A ciegas desde el principio: líneas del catálogo de aperturas de Lichess (CC0).
for letra in 'abcde':
    for l in open(os.path.join(APP, '..', 'dev', 'archivo', 'eco', letra + '.tsv'), encoding='utf-8').read().split('\n')[1:]:
        c = l.split('\t')
        if len(c) < 3: continue
        b, ms, cp = chess.Board(), [], {}
        for s in (x for x in c[2].split() if not x[0].isdigit()):
            ms.append(b.san(b.parse_san(s))); b.push_san(s)
            if len(ms) in (8, 12, 16, 20): cp[len(ms)] = dict(f=b.fen(), lp=sueltas(b)[0], mc=jaques_capturas(b))
            if len(ms) == 20: break
        if cp:
            games.append(['libro', '', c[1], '', 'w', '', '']); opn.append(dict(g=len(games) - 1, p=0, f0=chess.STARTING_FEN, ms=ms, cp=cp))
print('a ciegas', collections.Counter(k for x in blind for k in x['cp']), 'desde el inicio', collections.Counter(k for x in opn for k in x['cp']))

# ¿Es segura?: el error que abre el puzzle (comprobado con el motor) y la solución.
B = [q for q in resto[1500:3200] if 'mate' not in q['t']][:700]
e0, e1 = evaluar([q['antes'].fen() for q in B]), evaluar([q['b'].fen() for q in B])
bc = []
for q, x, y in zip(B, e0, e1):
    if x is None or y is None or x + y < 150: continue
    for kind, b, mv, eb, ea in (('bad', q['antes'], q['mv'], x, -y), ('ok', q['b'], q['mv'][1:], y, y)):
        m = chess.Move.from_uci(mv[0]); d = b.copy(stack=False); san = b.san(m); d.push(m)
        bc.append(dict(id=q['id'], url=url(q), side='w' if b.turn else 'b', mv=b.fullmove_number, f=b.fen(), m=mv[0], san=san, kind=kind, f2=d.fen(), oc=jaques_capturas(d), line=linea(b, mv), eb=eb, ea=ea, src='puzzle'))
for n, x in (('games', games), ('pos', pos), ('ex', ex), ('blind', blind), ('open', opn), ('bc', bc)): guardar(f'tools/vision/{n}.json', x)
print('pos', len(pos), 'cambios', len(ex), 'seguras', len(bc))

# Resistir: la posición que le queda al que se equivocó, después de la solución.
D = []
for q in resto[3200:]:
    if 'mate' in q['t']: continue
    b = q['b'].copy(stack=False)
    for u in q['mv'][1:]: b.push(chess.Move.from_uci(u))
    if not b.is_game_over() and b.fullmove_number >= 8: D.append((q, b))
    if len(D) == 1100: break
defensa = []
for (q, b), ev in zip(D, evaluar([b.fen() for _, b in D], 300000)):
    if ev is not None and -900 <= ev <= -250:
        defensa.append(dict(id=q['id'], p='z', url=url(q), s='w' if b.turn else 'b', fen=b.fen(), pre='', no=b.fullmove_number, ev2=ev, ph='endgame' if q['fase'] == 2 else 'middlegame', res='loss', o=q['op']))
guardar('tools/defend/positions.json', defensa)
print('resistir', len(defensa), collections.Counter(-1 if d['ev2'] > -400 else -2 if d['ev2'] > -600 else -3 for d in defensa), collections.Counter(d['ph'] for d in defensa))
