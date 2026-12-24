// Identificadores estables de Lichess. Los índices dependen de cada archivo de puzzles.
window.journeyThemes = (() => {
const TN={mate:"Mate",mateIn1:"Mate en 1",mateIn2:"Mate en 2",mateIn3:"Mate en 3",mateIn4:"Mate en 4",mateIn5:"Mate en 5 o más",
backRankMate:"Mate del pasillo",smotheredMate:"Mate de la coz",anastasiaMate:"Mate de Anastasia",arabianMate:"Mate árabe",hookMate:"Mate del gancho",
bodenMate:"Mate de Boden",doubleBishopMate:"Mate de dos alfiles",dovetailMate:"Mate de la cola de golondrina",
hangingPiece:"Pieza colgada",fork:"Doble ataque",pin:"Clavada",skewer:"Enfilada",xRayAttack:"Rayos X",discoveredAttack:"Ataque descubierto",
doubleCheck:"Jaque doble",deflection:"Desviación",attraction:"Atracción",overloading:"Sobrecarga",interference:"Interferencia",
intermezzo:"Jugada intermedia",clearance:"Despeje",capturingDefender:"Captura del defensor",trappedPiece:"Pieza atrapada",
quietMove:"Jugada tranquila",defensiveMove:"Jugada defensiva",sacrifice:"Sacrificio",exposedKing:"Rey expuesto",
kingsideAttack:"Ataque en el flanco de rey",queensideAttack:"Ataque en el flanco de dama",attackingF2F7:"Ataque a f2/f7",
advancedPawn:"Peón avanzado",promotion:"Coronación",underPromotion:"Subcoronación",enPassant:"Captura al paso",castling:"Enroque",
zugzwang:"Zugzwang",crushing:"Ventaja decisiva",advantage:"Ventaja",equality:"Igualar",opening:"Apertura",middlegame:"Medio juego",endgame:"Final",
short:"Corto",long:"Largo",veryLong:"Muy largo",oneMove:"Una jugada",rookEndgame:"Final de torres",pawnEndgame:"Final de peones",
bishopEndgame:"Final de alfiles",knightEndgame:"Final de caballos",queenEndgame:"Final de damas",queenRookEndgame:"Final de dama y torre",
master:"Partida de maestros",masterVsMaster:"Maestro contra maestro",superGM:"Súper GM",mix:"Mezcla",playerGames:"Partida de jugadores",healthyMix:"Mezcla",collinearMove:"Jugada en línea",winsMaterial:"Gana material"};
 const tactical=['mate','mateIn1','mateIn2','mateIn3','mateIn4','backRankMate','smotheredMate','anastasiaMate','arabianMate','hookMate','bodenMate','doubleBishopMate','dovetailMate','hangingPiece','fork','pin','skewer','xRayAttack','discoveredAttack','doubleCheck','deflection','attraction','overloading','interference','intermezzo','clearance','capturingDefender','trappedPiece','quietMove','defensiveMove','sacrifice','exposedKing','kingsideAttack','queensideAttack','attackingF2F7','advancedPawn','promotion','zugzwang'];
 const playable = new Set([...tactical,'castling','collinearMove','enPassant','underPromotion']);
 function link(id) {
   return playable.has(id) ? '/tools/puzzles/?tema=' + encodeURIComponent(id) : null;
 }
 function requested(search, data) {
   const id = new URLSearchParams(search).get('tema');
   if (!link(id)) return null;
   const index = data.themes.indexOf(id);
   return index >= 0 && data.p.some(p => p[4].includes(index)) ? 't:' + index : null;
 }
 return {names:TN, tactical, link, requested};
})();
