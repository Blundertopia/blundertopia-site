// Identificadores estables de Lichess. Los índices dependen de cada archivo de puzzles.
window.journeyThemes = (() => {
const TN={mate:"Mate",mateIn1:"Mate in 1",mateIn2:"Mate in 2",mateIn3:"Mate in 3",mateIn4:"Mate in 4",mateIn5:"Mate in 5 or more",
backRankMate:"Back-rank mate",smotheredMate:"Smothered mate",anastasiaMate:"Anastasia's mate",arabianMate:"Arabian mate",hookMate:"Hook mate",
bodenMate:"Boden's mate",doubleBishopMate:"Double bishop mate",dovetailMate:"Dovetail mate",
hangingPiece:"Hanging piece",fork:"Fork",pin:"Pin",skewer:"Skewer",xRayAttack:"X-ray attack",discoveredAttack:"Discovered attack",
doubleCheck:"Double check",deflection:"Deflection",attraction:"Attraction",overloading:"Overloading",interference:"Interference",
intermezzo:"Intermezzo",clearance:"Clearance",capturingDefender:"Capture the defender",trappedPiece:"Trapped piece",
quietMove:"Quiet move",defensiveMove:"Defensive move",sacrifice:"Sacrifice",exposedKing:"Exposed king",
kingsideAttack:"Kingside attack",queensideAttack:"Queenside attack",attackingF2F7:"Attack on f2/f7",
advancedPawn:"Advanced pawn",promotion:"Promotion",underPromotion:"Underpromotion",enPassant:"En passant",castling:"Castling",
zugzwang:"Zugzwang",crushing:"Decisive advantage",advantage:"Advantage",equality:"Equality",opening:"Opening",middlegame:"Middlegame",endgame:"Endgame",
short:"Short",long:"Long",veryLong:"Very long",oneMove:"One move",rookEndgame:"Rook endgame",pawnEndgame:"Pawn endgame",
bishopEndgame:"Bishop endgame",knightEndgame:"Knight endgame",queenEndgame:"Queen endgame",queenRookEndgame:"Queen and rook endgame",
master:"Master game",masterVsMaster:"Master vs master",superGM:"Super GM",mix:"Mix",playerGames:"Player games",healthyMix:"Mix",collinearMove:"Collinear move",winsMaterial:"Wins material"};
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
