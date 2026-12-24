// Nombres de aperturas en español. Los datos guardan el nombre original (Lichess o Chess.com); acá solo se traduce lo que se ve.
window.openingEs = (() => {
  const WHOLE = {
    "Italian": 'Italiana', "Giuoco Piano": 'Giuoco Piano', "Ruy Lopez": 'Española (Ruy López)', "Scandinavian": 'Escandinava', "Sicilian": 'Siciliana',
    "French": 'Francesa', "Caro-Kann": 'Caro-Kann', "Petrov": 'Petrov',"Russian": 'Petrov', "Philidor": 'Philidor', "Scotch": 'Escocesa', "Vienna": 'Vienesa', "Ponziani": 'Ponziani',
    "Three Knights": 'Tres caballos', "Four Knights": 'Cuatro caballos', "Two Knights": 'Dos caballos', "Center": 'Apertura del centro', "Bishop": 'Apertura del alfil',
    "English": 'Inglesa', "Slav": 'Eslava', "Semi-Slav": 'Semieslava', "Pirc": 'Pirc', "Modern": 'Moderna', "Alekhine": 'Alekhine', "Dutch": 'Holandesa', "Indian": 'India', "King's Indian": 'India de rey', "Queen's Indian": 'India de dama', "Nimzo-Indian": 'Nimzoindia', "Queen's Pawn Mengarini": 'Peón de dama: ataque Mengarini', "Catalan": 'Catalana', "Old Indian": 'India antigua', "Three Knights Opening": 'Tres caballos',
    "Queen's Pawn": 'Peón de dama', "King's Pawn": 'Peón de rey', "King's Knight": 'Caballo de rey', "Queen's Gambit": 'Gambito de dama', "King's Gambit": 'Gambito de rey',
    "Danish": 'Gambito danés', "Elephant": 'Gambito elefante', "Hungarian": 'Húngara', "Polish": 'Polaca', "Portuguese": 'Portuguesa', "Czech": 'Checa', "Bird": 'Bird', "Mexican": 'Mexicana',
    "Horwitz": 'Horwitz', "Slav Indian": 'India eslava', "Closed Sicilian": 'Siciliana cerrada', "Alapin Sicilian": 'Siciliana Alapin', "Nimzo-Larsen": 'Nimzo-Larsen', "Van't Kruijs": "Van't Kruijs"
  };
  const WORDS = { "Main Line": 'línea principal', "Classical": 'clásica', "Exchange": 'del cambio', "Advance": 'del avance', "Normal": 'normal', "Modern": 'moderna', "Old": 'antigua', "Accelerated": 'acelerada',
    "Berlin": 'berlinesa', "Vienna": 'vienesa', "Italian": 'italiana', "French": 'francesa', "Spanish": 'española', "Scotch": 'escocesa', "Accelerated London System": 'sistema Londres acelerado', "Knight": 'del caballo', "King's Knight": 'del caballo de rey', "Queen's Knight": 'del caballo de dama', "Two Knights": 'de los dos caballos',
    "Three Knights": 'de los tres caballos', "Four Knights": 'de los cuatro caballos', "Paris": 'París', "Scandinavian": 'escandinava', "Symmetrical": 'simétrica', "King's English": 'inglesa de rey',
    "Wayward Queen": 'de la dama errante', "Anti-Fried Liver": 'antihígado frito', "Bishop's": 'del alfil', "Declined": 'rehusado', "Open": 'abierta', "Closed": 'cerrada', "Traditional Line": 'línea tradicional', "Rare Defenses": 'defensas poco usadas', "Bishop Sacrifice": 'sacrificio de alfil', "Kingside": 'flanco de rey', "Quiet": 'tranquila',
    "Old Sicilian": 'siciliana antigua', "Modern Bishop": 'moderna del alfil', "Neo-Arkhangelsk": 'neo-Arcángel', "Arkhangelsk": 'Arcángel', "Black Mustang": 'Mustang negro', "Paulsen Attack": 'ataque Paulsen', "Delayed Alapin": 'Alapin demorada', "Short": 'Short', "Double Spanish": 'doble española', "Pseudo-Catalan": 'pseudocatalana', "Fried Liver": 'hígado frito', "Bishop Check": 'del jaque de alfil', "Hyperaccelerated Dragon": 'Dragón hiperacelerado', "Accelerated Dragon": 'Dragón acelerado', "Dragon": 'Dragón', "Knights": 'de los caballos', "Reversed Sicilian": 'siciliana invertida', "Reversed Closed Sicilian": 'siciliana cerrada invertida', "Dutch": 'holandesa', "Central": 'central', "Panov Transfer": 'paso al ataque Panov', "Reversed Rat": 'Rata invertida', "Anti-Berlin": 'antiberlinesa', "Endgame Offer": 'oferta de final', "Scotch Invitation Declined": 'invitación escocesa rehusada', "Delayed Exchange": 'del cambio demorado', "Improved Steinitz": 'Steinitz mejorada', "Modern Steinitz": 'Steinitz moderna', "Old Steinitz": 'Steinitz antigua', "Franco-Sicilian": 'francosiciliana', "Old Indian": 'indio antiguo', "King's Head": 'cabeza de rey', "Traditional Colle": 'Colle tradicional', "Hungarian": 'húngara', "Czech Benoni": 'Benoni checa', "Pawn Push": 'del avance de peón', "Indian": 'india', "Orthodox": 'ortodoxa', "Anglo-Indian": 'angloindia', "Reversed Nimzowitsch": 'Nimzowitsch invertida', "Anti-Nimzo-Indian": 'antinimzoindia', "King March": 'de la marcha del rey', "Sicilian": 'siciliana', "Czech": 'checa', "Endgame": 'del final', "Small Center": 'centro chico', "Reversed Spanish": 'española invertida', "Reversed French": 'francesa invertida', "Lion's Jaw": 'mandíbula del león', "Gr\u00fcnfeld Formation": 'formación Grünfeld', "Four Pawns": 'de los cuatro peones', "Double Fianchetto": 'doble fianchetto', "English": 'inglesa', "Austrian": 'austríaco', "Yugoslav": 'yugoslavo', "Russian": 'rusa', "Polish": 'polaca', "Norwegian": 'noruega', "Swiss": 'suiza', "Long": 'larga', "Noah's Ark Trap": 'trampa del arca de Noé', "Poisoned Pawn": 'del peón envenenado', "Queen Retreat": 'retirada de la dama', "Two Pawns": 'de los dos peones', "Three Pawns": 'de los tres peones', "Leningrad": 'Leningrado', "Fishing Pole": 'caña de pescar', "Traditional": 'tradicional', "Hedgehog": 'erizo', "Hedgehog Defense": 'defensa del erizo', "Anti-Sveshnikov": 'antisveshnikov', "Semi-Classical": 'semiclásica', "Neo-Orthodox": 'neoortodoxa', "Sicilian Invitation": 'invitación siciliana' };
  const FIX = [[/\bKings\b/g, "King's"], [/\bQueens\b/g, "Queen's"], [/\bPetrovs\b/g, "Petrov's"], [/\bBishops\b/g, "Bishop's"], [/\bBirds\b/g, "Bird's"], [/\bAlekhines\b/g, "Alekhine's"], [/Caro Kann/g, 'Caro-Kann'], [/Semi Slav/g, 'Semi-Slav'], [/Nimzo Larsen/g, 'Nimzo-Larsen'], [/Van ?t Kruijs|Vant Kruijs/g, "Van't Kruijs"], [/Blackmar Diemer/g, 'Blackmar-Diemer'], [/Mieses Kotrc/g, 'Mieses-Kotrč'], [/\bReti\b/g, 'Réti']];
  const FORMS = [[/^(.*) Gambit Accepted$/, x => 'Gambito ' + x + ' aceptado'], [/^(.*) Gambit Declined$/, x => 'Gambito ' + x + ' rehusado'], [/^(.*) Gambit$/, x => 'Gambito ' + x], [/^(.*) Countergambit$/, x => 'Contragambito ' + x],
    [/^(.*) Variations?$/, x => 'variante ' + x], [/^(.*) Defense$/, x => 'defensa ' + x], [/^(.*) (?:Counterattack)$/, x => 'contraataque ' + x], [/^(.*) Attack$/, x => 'ataque ' + x], [/^(.*) System$/, x => 'sistema ' + x], [/^(.*) Opening$/, x => 'apertura ' + x], [/^(.*) Game$/, x => 'partida ' + x], [/^with (.*)$/, x => 'con ' + x], [/^(.*) Line$/, x => 'línea ' + x], [/^(.*) Deferred$/, x => part(x) + ' diferida'], [/^(.*) Hybrid$/, x => 'híbrido ' + x]];
  const memo = { "King's Indian Attack": 'Ataque indio de rey', "Polish Opening": 'Polaca', "Pterodactyl Defense": 'Pterodáctilo', "English Defense": 'Defensa inglesa', "Vienna Game Falkbeer Vienna Gambit": 'Vienesa: gambito vienés Falkbeer', "Vienna Game: Vienna Gambit": 'Vienesa: gambito vienés', "Queen's Pawn Game: Accelerated London System": 'Peón de dama: sistema Londres acelerado', "Giuoco Piano Game Main Line": 'Giuoco Piano: línea principal' };
  function family(raw) {
    let s = raw.trim(), tail = '';
    const cut = s.match(/^(.*?)(\.{3}.*|,? with .*)$/); if (cut) { s = cut[1]; tail = cut[2].startsWith(',') ? cut[2].replace(/^, with/, ', con') : ' ' + cut[2].replace(/^\.{3}/, '…').replace(/^ with/, 'con') }
    let end = '';
    if (/ Accepted$/.test(s)) { end = ' aceptado'; s = s.slice(0, -9) } else if (/ Declined$/.test(s)) { end = ' rehusado'; s = s.slice(0, -9) }
    if (WHOLE[s] && !/Defense|Gambit$/.test(s) || /^(King|Queen)'s Gambit$/.test(s)) return WHOLE[s] + end + tail;
    const base = s.replace(/ (Game|Opening|Defense|Gambit)$/, '').replace(/'s$/, '');
    if (WHOLE[base] && !(/ Gambit$/.test(s) && !/gambito/i.test(WHOLE[base]))) return WHOLE[base] + end + tail;
    if (/ Gambit$/.test(s)) return 'Gambito ' + base + end + tail;
    const f = s.match(/^(.*) (Attack|System)$/); if (f) return (f[2] === 'Attack' ? 'Ataque ' : 'Sistema ') + (f[1] === "King's Indian" ? 'indio de rey' : f[1].replace('London', 'Londres')) + end + tail;
    return base + end + tail;
  }
  function part(raw) {
    const s = raw.trim(); if (WORDS[s]) return WORDS[s];
    for (const [re, f] of FORMS) { const m = s.match(re); if (m) return f(WORDS[m[1]] || m[1].replace(/'s$/, '').replace('London', 'Londres')) }
    return s;
  }
  return name => {
    if (!name) return '';
    if (memo[name]) return memo[name];
    let s = name; for (const [a, b] of FIX) s = s.replace(a, b);
    // Chess.com escribe la apertura sin dos puntos: "Vienna Game Falkbeer Variation".
    if (!s.includes(':')) {
      const m = s.match(/^(.*? (?:Game|Opening|Defense|Gambit(?: Accepted| Declined)?|System))(?: (?!Accepted|Declined)(.+?))( Main Line)?$/);
      if (m) s = m[1] + ': ' + (m[2] === 'Main Line' ? m[2] : m[2] + (m[3] ? ', Main Line' : ''));
    }
    const i = s.indexOf(':'), head = family(i < 0 ? s : s.slice(0, i));
    return memo[name] = i < 0 ? head : head + ': ' + s.slice(i + 1).split(',').map(part).join(', ');
  };
})();
