# Arma app/tools/puzzles/puzzles.json con una selección de la base de puzzles de Lichess (CC0).
# Uso: python3 dev/puzzles/filtrar.py lichess_db_puzzle.csv.zst app/tools/blunder/positions.json app/tools/puzzles/puzzles.json
# Necesita `pip install zstandard`. La base se baja de https://database.lichess.org/#puzzles
# Criterio: rating 1300-2400, desviación <= 90, popularidad >= 85 y 300 jugadas o más. Hasta 500 por tema
# y 300 por apertura que jugás seguido, repartidos parejo por tramos de 100 puntos de rating.
import csv, io, json, sys, collections, random
import zstandard
src, posPath, out = sys.argv[1:4]
THEMES = ['mate', 'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'backRankMate', 'smotheredMate', 'anastasiaMate', 'arabianMate',
          'hookMate', 'bodenMate', 'doubleBishopMate', 'dovetailMate', 'hangingPiece', 'fork', 'pin', 'skewer', 'xRayAttack',
          'discoveredAttack', 'doubleCheck', 'deflection', 'attraction', 'overloading', 'interference', 'intermezzo', 'clearance',
          'capturingDefender', 'trappedPiece', 'quietMove', 'defensiveMove', 'sacrifice', 'exposedKing', 'kingsideAttack',
          'queensideAttack', 'attackingF2F7', 'advancedPawn', 'promotion', 'zugzwang']
OPENINGS = ['Italian_Game', 'Ruy_Lopez', 'Queens_Pawn_Game', 'Scandinavian_Defense', 'Sicilian_Defense', 'Kings_Pawn_Game',
            'Vienna_Game', 'Caro-Kann_Defense', 'Russian_Game', 'Philidor_Defense', 'Three_Knights_Opening', 'Indian_Defense',
            'French_Defense', 'Bishops_Opening', 'Scotch_Game', 'Four_Knights_Game', 'Ponziani_Opening', 'Slav_Defense']
PER_THEME, PER_OPENING, LO, HI = 500, 300, 1300, 2400
random.seed(20261218)
bins = collections.defaultdict(list)  # (key, ratingBin) -> reservoir
seen_bins = collections.Counter()
CAP = 40  # por tramo de 100 puntos en cada tema/apertura (11 tramos -> hasta 440)
def offer(key, b, row):
    k = (key, b); seen_bins[k] += 1; r = bins[k]
    if len(r) < CAP: r.append(row)
    else:
        j = random.randrange(seen_bins[k])
        if j < CAP: r[j] = row
with open(src, 'rb') as f:
    rd = csv.DictReader(io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(f), encoding='utf-8'))
    for row in rd:
        rt = int(row['Rating'])
        if rt < LO or rt >= HI or int(row['RatingDeviation']) > 90 or int(row['Popularity']) < 85 or int(row['NbPlays']) < 300:
            continue
        th = row['Themes'].split(); op = row['OpeningTags'].split()
        rec = (row['PuzzleId'], row['FEN'], row['Moves'], rt, th, op[0] if op else '')
        b = (rt - LO) // 100
        for t in th:
            if t in THEMES: offer('t:' + t, b, rec)
        if op and op[0] in OPENINGS: offer('o:' + op[0], b, rec)
pick = {}
for (key, b), r in bins.items():
    lim = PER_THEME if key.startswith('t:') else PER_OPENING
    for rec in r: pick[rec[0]] = rec
# recorte por clave al límite, quedándose con los de más tramos cubiertos
count = collections.Counter()
final = {}
for rec in sorted(pick.values(), key=lambda x: random.random()):
    keys = ['t:' + t for t in rec[4] if t in THEMES] + (['o:' + rec[5]] if rec[5] in OPENINGS else [])
    if any(count[k] < (PER_THEME if k[0] == 't' else PER_OPENING) for k in keys):
        for k in keys: count[k] += 1
        final[rec[0]] = rec
mine = collections.Counter(t for p in json.load(open(posPath)) for t in p['ta'] + p['tm'])
TH = sorted({t for r in final.values() for t in r[4]})
ix = {t: i for i, t in enumerate(TH)}
data = {'source': 'Base de puzzles de Lichess (CC0), database.lichess.org', 'themes': TH, 'mine': {t: mine[t] for t in TH if mine[t]},
        'openings': OPENINGS,
        'p': [[r[0], r[1], r[2], r[3], [ix[t] for t in r[4]], OPENINGS.index(r[5]) if r[5] in OPENINGS else -1]
              for r in sorted(final.values(), key=lambda x: x[3])]}
json.dump(data, open(out, 'w'), separators=(',', ':'))
print(len(data['p']), 'puzzles', file=sys.stderr)
print({k: v for k, v in sorted(count.items())}, file=sys.stderr)
